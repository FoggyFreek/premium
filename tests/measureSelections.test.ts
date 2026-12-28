import assert from "node:assert/strict";
import test, { after, afterEach } from "node:test";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { create, standard, world } from "../src/engine/model";
import { filterDims } from "../src/engine/cohorts";
import { act } from "../src/engine/actions";
import {
  M,
  blank,
  newMonth,
  studyMetrics,
  type Focus,
} from "../src/engine/analytics";
import { measures, covers, perils, segments } from "../src/engine/risk";
import {
  advanceStudies,
  researchOptions,
  researchOrder,
} from "../src/engine/studies";
import { develop } from "../src/engine/systems";
import { ictTeam } from "../src/engine/systemStatus";

const window = createChartWindow();
const { render, cleanup, fireEvent } = await import("@testing-library/react");
const { DataRoom } = await import("../src/features/dataRoom/DataRoom");
const { game } = await import("../src/stores/game");
afterEach(cleanup);
after(() => window.close());

// Equal excess in every cell makes every metric significant without a
// single dominant cell. This exercises broad terms as well as targeted ones.
function company() {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  game.teams[3].count = 3;
  game.teams[ictTeam].count = 1;
  game.cash = 100000000;
  game.day = 130;
  game.month = newMonth(4);
  game.months = Array.from({ length: 4 }, (_, i) => newMonth(i));
  for (const [line] of world.lines.entries()) {
    game.products[line] = standard(game.p, line);
    for (const month of game.months) {
      const l = month.l[line]!,
        k = month.k[line]!;
      for (const [segment] of segments[line].entries()) {
        for (const col of [segment, 11 + segment]) {
          l[M.exposure][col] = 100;
          l[M.earned][col] = 10000;
          l[M.claims][col] = 30;
          l[M.claimed][col] = 90000;
          l[M.expClaims][col] = 3;
          l[M.expCost][col] = 3000;
        }
        for (const [peril] of perils[line].entries()) {
          const index = segment * perils[line].length + peril;
          [10, 30000, 1, 1000].forEach((value, row) => (k[row][index] = value));
        }
      }
    }
  }
}

test("the matrix only offers studies with remaining measures and exposes every discovery in terms", () => {
  company();
  game.rd.done.mart = 0;
  const ui = render(createElement(DataRoom));
  const click = (selector: string) => {
    const button = ui.container.querySelector<HTMLButtonElement>(selector);
    assert.ok(button && !button.disabled, selector);
    fireEvent.click(button);
  };
  click(".questionTabs button:nth-child(3)");
  click(".previews button:nth-child(3)");
  const product = ui.getByLabelText("Report product");
  const found = new Set<string>();
  const study = (focus: Focus) => {
    const { line, segment, peril } = focus;
    const expectedFor = (metric: (typeof studyMetrics)[number]["id"]) =>
      measures
        .filter((m) => {
          if (m.line !== line || m.project) return false;
          if (m.exclude)
            return (
              segment >= 0 && covers(m, line, segment) && metric !== "severity"
            );
          if (m.peril) {
            if (
              m.peril !== perils[line][peril] ||
              (segment >= 0 && !covers(m, line, segment))
            )
              return false;
          } else if (segment >= 0 || peril >= 0) return false;
          return (
            (metric !== "severity" && m.freq < 1) ||
            (metric !== "frequency" && m.sev < 1)
          );
        })
        .map((m) => m.id);
    const pending = [];
    for (const [i, { id, question }] of studyMetrics.entries()) {
      const button = ui.container
        .querySelectorAll(".scanMetric")
        [i].querySelector(".deskAction");
      const useful =
        segment < 0 ||
        peril < 0 ||
        expectedFor(id).some((key) => !game.unlocked.includes(key));
      assert.equal(!!button, useful, JSON.stringify({ focus, id }));
      if (!button) continue;
      assert.ok(button.getAttribute("aria-label")?.startsWith(question));
      fireEvent.click(button);
      const current = game.studies.at(-1)!;
      assert.deepEqual(current.focus, focus);
      assert.deepEqual([current.from, current.to, current.metric], [0, 4, id]);
      pending.push(current);
    }
    if (!pending.length) return;
    game.day = pending[0].due;
    advanceStudies(game);
    game.day = 130;
    for (const report of pending) {
      const { metric, result } = report;
      assert.ok(result);
      const expected = expectedFor(metric);
      assert.ok(result.measures.length <= 1);
      for (const id of result.measures) {
        assert.ok(expected.includes(id));
        assert.ok(game.unlocked.includes(id));
        assert.ok(!found.has(id));
        found.add(id);
      }
      const remaining = researchOptions(game, report);
      assert.deepEqual(
        new Set(remaining.map((m) => m.id)),
        new Set(expected.filter((id) => !game.unlocked.includes(id))),
        JSON.stringify({ focus, metric }),
      );
      for (const { id } of remaining) {
        const order = researchOrder(report, id);
        assert.ok(act(game, order));
        const follow = game.studies.at(-1)!;
        game.day = follow.due;
        advanceStudies(game);
        game.day = 130;
        assert.deepEqual(follow.result?.measures, [id]);
        assert.ok(!act(game, order));
        found.add(id);
      }
    }
    ui.rerender(createElement(DataRoom));
  };
  for (const [line] of world.lines.entries()) {
    fireEvent.change(product, { target: { value: String(line) } });
    study(blank(line));
    for (const [peril] of perils[line].entries()) {
      click(".matrix thead th:nth-child(" + (peril + 3) + ") button");
      study({ ...blank(line), peril });
    }
    for (const [segment] of segments[line].entries()) {
      const row = ".matrix tbody tr:nth-child(" + (segment + 1) + ") ";
      click(row + ".rowPick");
      study({ ...blank(line), segment });
      for (const [peril] of perils[line].entries()) {
        click(row + "td:nth-child(" + (peril + 3) + ") button");
        study({ ...blank(line), segment, peril });
      }
    }
  }
  assert.deepEqual(
    found,
    new Set(measures.filter((m) => !m.project).map((m) => m.id)),
  );
  // Provider services unlock via the project, never a statistical study.
  game.rd.active = { id: "providers", effort: 1, work: 1, delay: 1 };
  develop(game);
  assert.deepEqual(new Set(game.unlocked), new Set(measures.map((m) => m.id)));
  click(".questionTabs button:nth-child(4)");
  click(".previews button:nth-child(5)");
  for (const [line] of world.lines.entries()) {
    fireEvent.change(ui.getByLabelText("Report product"), {
      target: { value: String(line) },
    });
    const expected = measures.filter((m) => m.line === line);
    const cards = ui.container.querySelectorAll(
      ".measureGrid article:not(.undiscovered)",
    );
    assert.equal(cards.length, expected.length);
    for (const [i, m] of expected.entries()) {
      const card = cards[i];
      assert.equal(card.querySelector(".measureName b")?.textContent, m.name);
      fireEvent.click(card.querySelector("button.primary")!);
      assert.ok(game.products[line]!.measures?.includes(m.id), m.id);
      fireEvent.click(card.querySelector("button.secondary")!);
      assert.ok(!game.products[line]!.measures?.includes(m.id), m.id);
    }
  }
});

test("before the claims data mart, every product can follow a lead and study all perils without unlocking targeted terms", () => {
  company();
  const ui = render(createElement(DataRoom));
  const click = (selector: string) => {
    const button = ui.container.querySelector<HTMLButtonElement>(selector);
    assert.ok(button && !button.disabled, selector);
    fireEvent.click(button);
  };
  const study = (focus: Focus) => {
    for (const [index, { id }] of studyMetrics.entries()) {
      fireEvent.click(
        ui.container
          .querySelectorAll(".scanMetric")
          [index].querySelector(".deskAction")!,
      );
      assert.deepEqual(game.studies.at(-1)?.focus, focus);
      assert.equal(game.studies.at(-1)?.metric, id);
    }
    const batch = game.studies.slice(-studyMetrics.length);
    game.day = batch[0].due;
    advanceStudies(game);
    game.day = 130;
    ui.rerender(createElement(DataRoom));
    return batch;
  };
  for (const [line] of world.lines.entries()) {
    click(".questionTabs button:nth-child(3)");
    click(".previews button:nth-child(3)");
    assert.ok(ui.container.querySelector(".mainReport .locked"));
    assert.equal(ui.container.querySelector(".matrix"), null);
    click(".previews button:nth-child(2)");
    fireEvent.change(ui.getByLabelText("Report product"), {
      target: { value: String(line) },
    });
    for (const { result } of study(blank(line))) {
      assert.equal(result?.kind, "deeper");
      assert.equal(result?.next?.line, line);
      assert.equal(result?.dim, "peril");
    }
    for (const [peril] of perils[line].entries()) {
      click(".mainReport .chips button:nth-child(" + (peril + 1) + ")");
      for (const report of study({ ...blank(line), peril })) {
        const { metric, result } = report;
        const allowed = measures.filter(
          (m) =>
            m.line === line &&
            m.peril === perils[line][peril] &&
            !m.project &&
            m.kind !== "Device" &&
            !m.segments.length &&
            ((metric !== "severity" && m.freq < 1) ||
              (metric !== "frequency" && m.sev < 1)),
        );
        assert.ok(result && result.measures.length <= 1);
        assert.ok(
          result.measures.every((id) => allowed.some((m) => m.id === id)),
        );
        assert.ok(
          allowed.every(
            (m) =>
              game.unlocked.includes(m.id) ||
              researchOptions(game, report).some(
                (option) => option.id === m.id,
              ),
          ),
        );
      }
    }
  }
  click(".paneTabs button:nth-child(2)");
  fireEvent.click(ui.getByRole("button", { name: /Older studies/ }));
  const lead = ui.getAllByRole("button", { name: /Lead investigated/ })[0];
  fireEvent.click(lead);
  fireEvent.click(ui.getByRole("button", { name: "View follow-up report" }));
  assert.equal(lead.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement?.getAttribute("aria-expanded"), "true");
  assert.ok(
    game.unlocked.every((id) =>
      measures.some(
        (m) => m.id === id && !m.segments.length && m.kind !== "Device",
      ),
    ),
  );
});

// A picker can be unrestricted, single-select or multi-select. Exercise the
// Cartesian product of these states while keeping the same known risk in scope.
test("every filter combination keeps the product-wide SUV theft study available", () => {
  company();
  Object.assign(game.rd.done, { segments: 0, mart: 0, archive: 0 });
  const ui = render(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  fireEvent.click(ui.getByRole("button", { name: "Object type × peril" }));
  const pickers = Array.from(
    ui.container.querySelectorAll<HTMLButtonElement>(".pickerValue"),
  );
  const current = filterDims.map(() => 0);
  for (
    let combination = 0;
    combination < 3 ** filterDims.length;
    combination++
  ) {
    let code = combination;
    for (const [index, picker] of pickers.entries()) {
      const count = code % 3;
      code = Math.floor(code / 3);
      if (count === current[index]) continue;
      fireEvent.click(picker);
      const options =
        picker.parentElement!.querySelectorAll<HTMLInputElement>("input");
      for (let i = 0; i < 2; i++) {
        const shouldSelect = i < count;
        if (options[i].checked !== shouldSelect) fireEvent.click(options[i]);
      }
      fireEvent.click(picker);
      current[index] = count;
    }
    const context = JSON.stringify(current);
    assert.deepEqual(
      pickers.map((p) => p.dataset.active === "true"),
      current.map((n) => n > 0),
      context,
    );
    assert.equal(
      !!ui.container.querySelector(".mainReport [role=status]"),
      current.slice(1).some(Boolean),
      context,
    );
    fireEvent.click(
      ui.container.querySelector(
        ".matrix tbody tr:nth-child(3) td:nth-child(5) button",
      )!,
    );
    const actions = ui.container.querySelectorAll<HTMLButtonElement>(
      ".scanMetric .deskAction",
    );
    assert.equal(actions.length, 3, context);
    assert.ok(
      [...actions].every((button) => !button.disabled),
      context,
    );
    // The matrix follows whole-product history regardless of demographic filters.
    const previous = game.studies.at(-1);
    fireEvent.click(actions[1]);
    const study = game.studies.at(-1)!;
    assert.notEqual(study, previous, context);
    assert.deepEqual(
      study.focus,
      { ...blank(0), segment: 2, peril: 2 },
      context,
    );
    game.day = study.due;
    advanceStudies(game);
    game.day = 130;
    assert.deepEqual(study.result?.measures, ["car-tracker"], context);
    // Each filter combination starts before the first discovery.
    game.studies = [];
    game.unlocked = [];
  }
});
