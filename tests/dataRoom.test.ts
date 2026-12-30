import { deserializeGame, monthsKey, saveKey } from "../src/stores/save";
import LZ from "lz-string";
import test, { after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { create, standard } from "../src/engine/model";

import { act } from "../src/engine/actions";
import { groupKey, packGroups } from "../src/engine/cohorts";
import {
  M,
  blank,
  newMonth,
  cellsOf,
  settledKey,
} from "../src/engine/analytics";
import { tick } from "../src/engine/tick";
import { advanceStudies } from "../src/engine/studies";

const window = createChartWindow();
const { render, fireEvent, cleanup } = await import("@testing-library/react");
const { DataRoom } = await import("../src/features/dataRoom/DataRoom");
const { game } = await import("../src/stores/game");
afterEach(cleanup);
after(() => window.close());

test("Data Room multi-select, split, analyst focus and clear stay in sync", () => {
  Object.assign(game, create(211));
  game.p.rdIncident = -1;
  game.p.turnover = 0;
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 0, delta: 1 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  for (let i = 0; i < 60; i++) tick(game);
  const ui = render(createElement(DataRoom));
  const data = ui.getByRole("region", { name: "Charts and tables" });
  const desk = ui.getByRole("region", { name: "Analyst desk" });
  assert.equal(data.tabIndex, 0);
  assert.equal(ui.getByRole("tabpanel").tabIndex, 0);
  assert.equal(data.parentElement, desk.parentElement);
  fireEvent.click(ui.getByRole("button", { name: "Where do we stand out?" }));
  assert.ok(data.querySelector(".scorecard"));
  const buttons = () =>
    ui.container.querySelectorAll<HTMLButtonElement>(".pickerValue");
  assert.ok(buttons()[2].disabled);
  game.rd.done.segments = 0;
  ui.rerender(createElement(DataRoom));
  function pick(i: number, ...names: string[]) {
    const trigger = buttons()[i];
    fireEvent.click(trigger);
    for (const name of names)
      fireEvent.click(ui.getByRole("checkbox", { name }));
    fireEvent.click(trigger);
  }
  pick(0, "Car");
  pick(1, "Aurel", "Brennick");
  pick(2, "Direct");
  pick(3, "25–39", "40–59");
  pick(4, "Own book");
  const count = game.book.reduce((n, id) => {
    const a = game.agents[id];
    return (
      n +
      (a.area < 2 && a.channel === 0 && a.age >= 25 && a.age < 60 ? a.count : 0)
    );
  }, 0);
  assert.ok(count > 0);
  assert.equal(
    ui
      .getByText("Policies in force", { selector: ".kpi small" })
      .parentElement?.querySelector("strong")?.textContent,
    count.toLocaleString(),
  );
  assert.match(
    desk.querySelector(".focusLabel")!.textContent!,
    /Car.*Aurel.*Brennick.*Direct.*25–39.*40–59.*Own book/,
  );
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  assert.ok(ui.getByText(/cover the whole product/));
  fireEvent.click(ui.getByRole("button", { name: "Are we growing?" }));
  assert.match(
    desk.querySelector(".focusLabel")!.textContent!,
    /Car.*Aurel.*Brennick.*Direct.*25–39.*40–59.*Own book/,
  );
  fireEvent.change(ui.getByLabelText("Split by"), {
    target: { value: "province" },
  });
  const bar = data.querySelector(".recharts-bar-rectangle path");
  assert.ok(bar);
  fireEvent.click(bar);
  const study = desk.querySelector(".focusLabel b")!.textContent!;
  assert.match(study, /Car.*Direct.*25–39.*40–59.*Own book/);
  assert.ok(study.includes("Aurel") !== study.includes("Brennick"));
  fireEvent.click(ui.getByRole("button", { name: "Table" }));
  const headers = () =>
    Array.from(data.querySelectorAll(".vizTable th"), (n) => n.textContent);
  assert.deepEqual(headers(), ["Month", "Aurel", "Brennick"]);
  fireEvent.click(ui.getByRole("button", { name: "Clear filters" }));
  assert.equal(headers().length, 5);
  assert.equal(
    desk.querySelector(".focusLabel b")?.textContent,
    "All products",
  );
});

test("quota fallback saves a readable game including the monthly groups", () => {
  const storage = window.localStorage;
  const setItem = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = function (key, value) {
    if (key.startsWith("premium:save") && !value.startsWith("lz:"))
      throw new window.DOMException("Quota", "QuotaExceededError");
    setItem.call(this, key, value);
  };
  try {
    window.dispatchEvent(new window.Event("pagehide"));
    const raw = storage.getItem(saveKey)!;
    assert.ok(raw.startsWith("lz:"));
    const restored = JSON.parse(LZ.decompressFromUTF16(raw.slice(3)));
    assert.equal(restored.day, game.day);
    assert.deepEqual(restored.months, []);
    assert.deepEqual(
      deserializeGame(raw, storage.getItem(monthsKey)).months,
      game.months,
    );
    assert.deepEqual(restored.cube.groups, game.cube.groups);
  } finally {
    window.Storage.prototype.setItem = setItem;
  }
});

test("partner-only reports keep showing lapses after the agreement ends", () => {
  Object.assign(game, create(211));
  game.p.rdIncident = -1;
  act(game, { kind: "office", city: 0 });
  game.offers[0].arrives = 1;
  tick(game);
  const ui = render(createElement(DataRoom));
  assert.ok(ui.getByText(/Launch a product and advance time/));
  assert.ok(
    act(game, {
      kind: "accept",
      id: 0,
      services: { accept: true, claims: true },
    }),
  );
  const initial = game.policies;
  tick(game);
  assert.ok(act(game, { kind: "terminate", id: 0 }));
  for (let i = 2; i < 60; i++) tick(game);
  assert.ok(game.policies > 0 && game.policies < initial);
  assert.ok(!game.products.some(Boolean));
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: /Lapsed policies/ }));
  const lapsed = (initial - game.policies).toLocaleString("en-GB");
  assert.ok(
    ui.container.querySelector(".reportGraphic .recharts-bar-rectangle path"),
  );
  assert.equal(
    ui.getByRole("button", { name: /^Liability/ }).querySelector("b")
      ?.textContent,
    lapsed,
  );

  for (let i = 60; i < 400; i++) tick(game);
  assert.equal(game.policies, 0);
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: "Table" }));
  assert.ok(ui.getByRole("columnheader", { name: "Liability" }));
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  assert.equal(
    (ui.getByLabelText("Report product") as HTMLSelectElement).value,
    String(game.offers[0].line),
  );
});

test("the analyst desk keeps the period visible and puts guidance behind its info button", () => {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  const ui = render(createElement(DataRoom));
  const help = ui.getByRole("button", { name: "About Analyst desk" });
  assert.ok(help.closest("h3"));
  const area = ui.getByRole("region", { name: "Selected area" });
  assert.match(area.textContent!, /Jan 25/);
  assert.equal(ui.queryByText(/Select a bar, a line/), null);
  fireEvent.click(help);
  const tip = ui.getByRole("tooltip");
  assert.match(tip.textContent!, /Select a bar, a line or a matrix cell/);
  assert.match(tip.textContent!, /Catastrophes and emerging risks/);
  fireEvent.keyDown(help, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
});

test("the first analyst review leads to usable terms without a statistical alert", () => {
  Object.assign(game, create(211));
  game.p.rdIncident = -1;
  game.p.turnover = 0;
  act(game, { kind: "office", city: 1 });
  act(game, { kind: "staff", team: 0, delta: 1 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  for (let i = 0; i < 42; i++) tick(game);
  const ui = render(createElement(DataRoom));
  const cash = game.cash;
  const research = ui.getByRole("tab", { name: "Scan", selected: true });
  fireEvent.keyDown(research, { key: "ArrowRight" });
  const reports = ui.getByRole("tab", { name: "Studies", selected: true });
  assert.ok(ui.getByText("No reports yet"));
  fireEvent.keyDown(reports, { key: "Home" });
  fireEvent.click(ui.getByRole("button", { name: /Start review/ }));
  assert.equal(game.cash, cash - game.p.studyFee);
  assert.equal(game.studies.length, 1);
  const due = game.studies[0].due;
  fireEvent.click(reports);
  assert.ok(ui.getByRole("progressbar", { name: "Car" }));
  assert.ok(ui.getByText("In progress"));
  act(game, { kind: "staff", team: 3, delta: -1 });
  for (let i = 0; i < 7; i++) tick(game);
  assert.equal(game.studies[0].due, due + 7);
  ui.rerender(createElement(DataRoom));
  assert.ok(ui.getByText("Paused"));
  act(game, { kind: "staff", team: 3, delta: 1 });
  while (game.day < due + 7 && !game.ending) tick(game);
  ui.rerender(createElement(DataRoom));
  assert.equal(ui.queryByRole("progressbar"), null);
  assert.ok(ui.getByRole("tab", { name: "Studies 1", selected: true }));
  fireEvent.click(research);
  assert.equal(ui.queryByText("First review complete"), null);
  fireEvent.click(reports);
  assert.ok(ui.getByText("First review complete"));
  fireEvent.click(ui.getByRole("button", { name: /Review measures/ }));
  assert.ok(ui.getByText("Projected product COR"));
  assert.ok(ui.getByText("Est. net / yr"));
  fireEvent.click(research);
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  fireEvent.click(ui.getByRole("button", { name: "Claims by peril" }));
  const theft = ui.getByRole("button", { name: /^Theft ·/ });
  fireEvent.click(theft);
  assert.equal(theft.getAttribute("aria-pressed"), "true");
  assert.match(
    ui.container.querySelector(".focusLabel b")!.textContent!,
    /Car › Theft/,
  );
  fireEvent.click(ui.getByRole("button", { name: "What do we insure?" }));
  fireEvent.click(ui.getByRole("button", { name: "Risk measures" }));
  fireEvent.click(ui.getByRole("button", { name: "Add to terms" }));
  assert.equal(game.products[0]?.proof, true);
  assert.equal(ui.queryByRole("button", { name: /Start review/ }), null);
  for (let i = 0; i < 95; i++) tick(game);
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: /Proof of purchase/ }));
  assert.ok(ui.getByText("Observed product loss ratio"));
});

test("reports show the retained history by completion date and a lead opens Scan", () => {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  game.rd.done.mart = 0;
  game.studies = Array.from({ length: 6 }, (_, id) => ({
    id,
    day: 0,
    due: 10 - id,
    done: true,
    from: 0,
    to: 0,
    focus: blank(0),
    metric: "loss",
    result:
      id === 0
        ? {
            kind: "deeper",
            ratio: 1.8,
            next: { ...blank(0), segment: 2 },
            dim: "peril",
            text: "Check this segment.",
            measures: [],
          }
        : {
            kind: "noise",
            ratio: null,
            text: "No further action.",
            measures: [],
          },
  }));
  const ui = render(createElement(DataRoom));
  fireEvent.click(ui.getByRole("tab", { name: "Studies 6" }));
  const reports = ui.getAllByRole("listitem");
  assert.equal(reports.length, 3);
  const history = ui.getByRole("button", {
    name: "Older studies 3",
    expanded: false,
  });
  fireEvent.click(history);
  const all = ui.getAllByRole("listitem");
  assert.deepEqual(
    all.map((item) => item.id),
    game.studies.map((s) => "study-" + s.id),
  );
  fireEvent.click(all[5].querySelector("button")!);
  assert.ok(ui.getByText("No change needed."));
  assert.equal(ui.queryByText("No further action."), null);
  const info = ui.getByRole("button", { name: "About Study details for Car" });
  fireEvent.click(info);
  assert.match(ui.getByRole("tooltip").textContent!, /No further action/);
  fireEvent.keyDown(info, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
  assert.equal(ui.queryByText("Follow the lead"), null);
  fireEvent.click(history);
  assert.equal(ui.getAllByRole("listitem").length, 3);
  fireEvent.click(reports[0].querySelector("button")!);
  assert.match(
    reports[0].textContent!,
    /Dig deeper.*Loss ratio.*1\.80× expected/,
  );
  assert.equal(game.studies[0].id, 0);
  fireEvent.click(ui.getByRole("button", { name: "Follow the lead" }));
  assert.ok(ui.getByRole("tab", { name: "Scan", selected: true }));
  assert.match(
    ui.container.querySelector(".focusLabel")!.textContent!,
    /Car › SUV/,
  );

  // Both entry points must reveal a result outside the three most recent.
  const archived = game.studies[5];
  archived.focus = game.studies[0].result!.next!;
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByText("View findings and next steps"));
  const assertArchived = () => {
    assert.ok(
      ui.getByRole("button", { name: "Older studies 3", expanded: true }),
    );
    assert.ok(
      ui.getByRole("button", {
        name: /Car › SUV.*Normal variation/,
        expanded: true,
      }),
    );
    assert.equal(document.activeElement?.closest("li")?.id, "study-5");
  };
  assertArchived();
  fireEvent.click(ui.getByRole("button", { name: "Older studies 3" }));
  fireEvent.click(ui.getByRole("button", { name: /Lead investigated/ }));
  fireEvent.click(ui.getByText("View follow-up report"));
  assertArchived();
});

test("a loss lead recommends frequency, resolves once and offers individual follow-up questions", () => {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  game.teams[3].count = 1;
  game.products[2] = standard(game.p, 2);
  game.rd.done.mart = 0;
  game.day = 370;
  game.month = newMonth(12);
  game.months = Array.from({ length: 12 }, (_, i) => {
    const m = newMonth(i),
      l = m.l[2]!,
      k = m.k[2]!;
    for (let a = 0; a < 4; a++) {
      const n = a === 1 ? 10 : 2;
      for (const cell of [a, 11 + a]) {
        l[M.exposure][cell] = 50;
        l[M.earned][cell] = 10000;
        l[M.claims][cell] = n;
        l[M.claimed][cell] = n * 1500;
        l[M.expClaims][cell] = 2;
        l[M.expCost][cell] = 3000;
      }
      [n, n * 1500, 2, 3000].forEach((v, j) => (k[j][a * 3] = v));
    }
    return m;
  });
  act(game, {
    kind: "study",
    focus: { ...blank(2), peril: 0 },
    metric: "loss",
    from: 0,
    to: 11,
  });
  const ui = render(createElement(DataRoom));
  const finish = () => {
    game.day = game.studies.at(-1)!.due;
    advanceStudies(game);
    ui.rerender(createElement(DataRoom));
  };
  finish();
  fireEvent.click(ui.getByRole("tab", { name: "Studies 1" }));
  assert.ok(
    ui.getByText("E-bike accounts for 100% of claim costs above expectations."),
  );
  assert.deepEqual(game.unlocked, ["bike-frame"]);
  const cash = game.cash;
  fireEvent.click(ui.getByText("Follow the lead"));
  assert.equal(game.cash, cash);
  assert.ok(ui.getByText(/Claims occur 5.00× as often/));
  assert.equal(ui.getAllByRole("button", { name: /^Find out why/ }).length, 1);
  fireEvent.click(
    ui.getByRole("button", { name: /Find out why claim frequency/ }),
  );
  finish();
  assert.ok(ui.getByText("Unlocked · Require an approved lock"));
  fireEvent.click(ui.getByText("View findings and next steps"));
  assert.deepEqual(game.unlocked, ["bike-frame", "bike-lock"]);
  fireEvent.click(ui.getByRole("button", { name: /Lead investigated/ }));
  fireEvent.click(ui.getByRole("button", { name: "View follow-up report" }));
  assert.equal(ui.queryByText("Follow the lead"), null);
  fireEvent.click(ui.getByRole("button", { name: /secure overnight storage/ }));
  assert.equal(game.cash, cash - 2 * game.p.studyFee);
  assert.equal(game.studies.at(-1)?.topic, "bike-unlocked");
  finish();
  assert.deepEqual(game.unlocked, ["bike-frame", "bike-lock", "bike-unlocked"]);
  assert.ok(ui.getByRole("button", { name: /GPS recovery/ }));
  assert.equal(
    ui.queryByRole("button", { name: /secure overnight storage/ }),
    null,
  );
  assert.deepEqual(game.products[2]?.measures, []);
  // A lead for the same object and peril can cover different months. The
  // existing report still offers GPS, so do not sell another diagnosis.
  const first = game.studies[0];
  game.studies.push({
    ...first,
    id: ++game.serial,
    from: 1,
    due: game.day + 1,
  });
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: /Dig deeper/ }));
  fireEvent.click(ui.getByText("Follow the lead"));
  assert.ok(ui.getByText(/This risk is confirmed/));
  assert.equal(ui.queryByRole("button", { name: /^Find out why/ }), null);
  fireEvent.click(ui.getByText("View findings and next steps"));
  fireEvent.click(ui.getByRole("button", { name: /GPS recovery/ }));
  finish();
  fireEvent.click(ui.getByRole("button", { name: /stop covering fatbikes/ }));
  assert.equal(game.studies.at(-1)?.topic, "bike-fatbike");
  finish();
  assert.equal(ui.queryByText("Follow the lead"), null);
  fireEvent.click(ui.getByRole("tab", { name: "Scan" }));
  assert.ok(ui.getByText("All measures discovered"));
  assert.ok(ui.getByText("Unlocked · Exclude fatbikes"));
  assert.ok(ui.getByText("0 of 5 in your policy terms."));
  game.products[2]!.measures = [...game.unlocked];
  game.studies = [];
  ui.rerender(createElement(DataRoom));
  assert.ok(ui.getByText("5 of 5 in your policy terms."));
  assert.ok(ui.getByText(/Check adoption at renewal/));
  assert.equal(ui.queryByRole("button", { name: /^Find out why/ }), null);
  const after = game.cash;
  fireEvent.click(ui.getByRole("button", { name: "Review measures" }));
  assert.equal(game.cash, after);
  assert.ok(ui.getByRole("button", { name: /Require an approved lock/ }));
});

test("Risk measures separate values and expand without changing terms", async () => {
  const { Measures } = await import("../src/features/dataRoom/Measures");
  Object.assign(game, create(211));
  game.unlocked = ["proof-0"];
  game.products[0] = standard(game.p, 0);
  const ui = render(createElement(Measures, { g: game, line: 0, all: [] }));
  const toggle = ui.getByRole("button", { name: /Proof of purchase/ });
  assert.equal(
    ui.getByText("Est. saved / yr").nextElementSibling?.textContent,
    "—",
  );
  fireEvent.click(toggle);
  assert.equal(
    ui.getByText("Fraud share").nextElementSibling?.textContent,
    "−30%",
  );
  assert.deepEqual(game.products[0].measures, []);
  fireEvent.click(toggle);
  assert.ok(ui.getByText("Fraud share"));
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
});

test("regional advice opens the right pricing draft without repricing a policy", async () => {
  const store = await import("../src/stores/game");
  const { Products } = await import("../src/features/products/Products");
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  act(game, { kind: "product", line: 2, value: standard(game.p, 2) });
  const cells = cellsOf({ line: 2, age: 30, area: 0, channel: 0, segment: 1 });
  game.months = Array.from({ length: 12 }, (_, i) => {
    const m = newMonth(i);
    m.groups = packGroups({
      [groupKey(2, cells)]: [10000, 100, 100, 0, 0, 20, 12750, 8, 5000, 0, 0],
    });
    return m;
  });
  game.month = newMonth(12);
  game.day = 365;
  const ui = render(createElement(DataRoom));
  fireEvent.click(ui.getByRole("tab", { name: /Advice/ }));
  assert.equal(ui.queryByRole("button", { name: "Review +15%" }), null);
  game.unlocked.push("regional-pricing");
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: "Review +15%" }));
  assert.deepEqual(store.productFocus, { line: 2, area: 0 });
  ui.rerender(createElement(Products));
  const preview = ui.getByRole("button", { name: "Preview +15% in Aurel" });
  fireEvent.click(preview);
  assert.ok(preview.hasAttribute("disabled"));
  assert.equal(game.products[2]?.regions, undefined);
  const before = structuredClone(game.products[2]);
  fireEvent.click(ui.getByRole("button", { name: "Save pricing" }));
  assert.deepEqual(game.products[2], { ...before, regions: [1.15, 1, 1, 1] });
});

test("claim sizes show both shares and cumulative thresholds by product", () => {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  const old = newMonth(0);
  delete old.sizes;
  game.months = [old];
  game.month = newMonth(1);
  game.month.sizes![0] = { 0: [1, 0], 1: [1, 150], 3: [1, 450] };
  const ui = render(createElement(DataRoom));
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  fireEvent.click(ui.getByRole("button", { name: "Claim size distribution" }));
  assert.ok(ui.getByText("Claim sizes recorded since Feb 2025."));
  const table = ui.getByRole("table", { name: "Claim size distribution" });
  assert.deepEqual(
    Array.from(
      table.querySelectorAll("tbody tr:nth-child(2) > *"),
      (n) => n.textContent,
    ),
    ["€101–250", "1", "33.3%", "€150", "25.0%", "66.7%"],
  );
  assert.match(table.querySelector("tfoot")!.textContent!, /€600/);
  fireEvent.change(ui.getByLabelText("Report product"), {
    target: { value: "2" },
  });
  assert.ok(ui.getByText("No covered direct claims closed in this period."));
});

test("the claim triangle unlocks with the archive and sends selected fields to the analysts", () => {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  act(game, { kind: "product", line: 2, value: standard(game.p, 2) });
  game.rd.done.mart = 0;
  game.p.rdIncident = -1;
  game.p.turnover = 0;
  game.months = Array.from({ length: 12 }, (_, i) => {
    const m = newMonth(i),
      l = m.l[2]!,
      k = m.k[2]!;
    l[M.exposure][0] = l[M.exposure][11] = 100;
    l[M.earned][0] = l[M.earned][11] = 20000;
    l[M.claims][0] = 4;
    l[M.claimed][0] = 8000;
    l[M.expCost][0] = 2000;
    k[0][0] = 4;
    k[1][0] = 8000;
    // Only the selected span has a significant frequency excess.
    k[2][0] = i >= 4 && i <= 7 ? 1 : 7;
    k[3][0] = 2000;
    m.settled![settledKey(2, 0, 0)] = [8000, 8000];
    return m;
  });
  game.month = newMonth(12);
  game.day = 370;
  const ui = render(createElement(DataRoom));
  fireEvent.click(ui.container.querySelectorAll(".pickerValue")[0]);
  fireEvent.click(ui.getByRole("checkbox", { name: "Bike / e-bike" }));
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  assert.ok(ui.getByText(/Unlock Historical archive to follow claims/));
  assert.equal(ui.container.querySelector(".triangle"), null);
  game.rd.done.archive = 0;
  ui.rerender(createElement(DataRoom));
  assert.equal(ui.queryByText(/Unlock Historical archive to follow/), null);
  const field = ui.getByRole("button", { name: "May 25 +0 · 8K" });
  fireEvent.click(field);
  assert.equal(field.getAttribute("aria-pressed"), "true");
  fireEvent.click(ui.getByRole("button", { name: "Cumulative paid" }));
  fireEvent.click(ui.getByRole("button", { name: "Object type × peril" }));
  assert.ok(ui.container.querySelector(".matrix"));
  fireEvent.click(ui.getByRole("button", { name: "Claim triangle" }));
  assert.ok(ui.getByRole("button", { name: "Cumulative paid", pressed: true }));
  assert.ok(ui.getByRole("button", { name: "May 25 +0 · 8K", pressed: true }));
  const risks = ui.getByRole("region", {
    name: "Risks in the selected fields",
  });
  assert.match(risks.textContent!, /€8,000 paid in 1 field/);
  assert.match(risks.textContent!, /Need 8 claims/);
  for (const name of ["Jun 25", "Jul 25", "Aug 25"])
    fireEvent.click(ui.getByRole("button", { name }));
  assert.match(risks.textContent!, /Theft.*4\.00×.*No known measures/);
  // The handover also brings the desk back from another tab.
  fireEvent.click(ui.getByRole("tab", { name: "Studies" }));
  fireEvent.click(ui.getByRole("button", { name: "Investigate · Theft" }));
  assert.ok(ui.getByRole("tab", { name: "Scan", selected: true }));
  const area = ui.getByRole("region", { name: "Selected area" });
  assert.match(area.textContent!, /Bike \/ e-bike › Theft.*May 25 – Aug 25/);
  fireEvent.click(
    ui.getByRole("button", { name: /Find out why claim frequency/ }),
  );
  const [study] = game.studies;
  assert.deepEqual(
    [study.focus.line, study.focus.peril, study.from, study.to],
    [2, 0, 4, 7],
  );
  fireEvent.click(ui.getByRole("button", { name: "Clear selection" }));
  assert.equal(
    ui.queryByRole("region", { name: "Risks in the selected fields" }),
    null,
  );
  // Another period returns the desk to the room's own window.
  fireEvent.change(ui.getByLabelText("Period"), { target: { value: "24" } });
  assert.match(area.textContent!, /Jan 25 – Jan 26/);

  // The report must restore its own dates even after the room range changes.
  for (let days = study.due - game.day; days > 0; days--) tick(game);
  assert.equal(study.result?.kind, "deeper");
  ui.rerender(createElement(DataRoom));
  fireEvent.click(ui.getByRole("tab", { name: "Studies 1" }));
  fireEvent.click(ui.getByRole("button", { name: "Follow the lead" }));
  const followUp = ui.getByRole("region", { name: "Selected area" });
  assert.match(followUp.textContent!, /City bike › Theft.*May 25 – Aug 25/);
  fireEvent.click(
    ui.getByRole("button", { name: /Find out why claim frequency/ }),
  );
  const next = game.studies[1];
  assert.deepEqual(next.focus, study.result?.next);
  assert.deepEqual([next.from, next.to], [4, 7]);
});

test("triangle separates payments by period and keeps the latest diagonal, selection and filters across views", () => {
  Object.assign(game, create(211));
  act(game, { kind: "office", city: 0 });
  game.products[0] = standard(game.p, 0);
  game.rd.done.archive = 0;
  game.months = Array.from({ length: 3 }, (_, i) => {
    const m = newMonth(i),
      l = m.l[0]!;
    l[M.claims][0] = 4;
    l[M.claimed][0] = 10000;
    l[M.expCost][0] = i === 0 ? 6000 : 16000;
    l[M.earned][0] = 20000;
    m.settled![settledKey(0, 0, 0)] = [4000, 4000];
    if (i) m.settled![settledKey(0, 0, 1)] = [4000, 6000];
    return m;
  });
  game.month = newMonth(3);
  game.day = 95;
  const ui = render(createElement(DataRoom));
  fireEvent.click(ui.container.querySelectorAll(".pickerValue")[1]);
  fireEvent.click(ui.getByRole("checkbox", { name: "Aurel" }));
  fireEvent.click(ui.getByRole("button", { name: "How do claims develop?" }));
  const view = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const table =
    ui.container.querySelector<HTMLTableElement>(".triangle table")!;
  const rows = table.tBodies[0].rows;
  const assertLatest = () => {
    assert.equal(table.querySelectorAll("td.latest").length, rows.length);
    for (const row of rows) {
      const last = row.cells[row.cells.length - 1];
      assert.ok(last.classList.contains("latest"));
      assert.match(
        last.querySelector("button")!.getAttribute("aria-description")!,
        /Latest valuation/,
      );
    }
  };
  const values = () =>
    Array.from(rows[0].cells)
      .slice(2)
      .map((c) => c.textContent);
  const tinted = (i: number, j: number) =>
    rows[i].cells[j + 2].style.backgroundColor;
  assertLatest();
  assert.deepEqual(values(), ["10K", "8K", "8K", "8K"]);
  assert.match(tinted(0, 0), /235, 98, 99/);
  assert.match(tinted(1, 0), /51, 140, 237/);
  fireEvent.click(rows[0].cells[3].querySelector("button")!);
  view("Cumulative paid");
  assert.deepEqual(values(), ["4K", "8K", "8K", "8K"]);
  assert.equal(tinted(0, 0), "");
  assert.ok(tinted(0, 1));
  assert.equal(tinted(1, 0), "");
  assert.equal(ui.container.querySelector(".belowKey"), null);
  view("Incremental payments");
  assertLatest();
  assert.deepEqual(values(), ["4K", "4K", "0", "0"]);
  for (const td of table.querySelectorAll("td"))
    assert.equal(td.style.backgroundColor, "");
  assert.equal(ui.container.querySelector(".aboveKey"), null);
  assert.ok(rows[0].cells[3].classList.contains("picked"));
  assert.match(
    ui.getByRole("region", { name: "Risks in the selected fields" })
      .textContent!,
    /€4,000 paid in 1 field/,
  );
  fireEvent.click(rows[0].cells[2].querySelector("button")!);
  view("Loss ratio");
  assert.deepEqual(values(), ["50", "40", "40", "40"]);
  assert.match(
    ui.getByRole("region", { name: "Risks in the selected fields" })
      .textContent!,
    /€8,000 paid in 2 fields/,
  );
  assert.ok(ui.getByRole("button", { name: "Province, Aurel" }));
  assertLatest();
});
