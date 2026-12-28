import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import { closeAccounts } from "../src/engine/accounts";
import { paperDue, regulatorNews } from "../src/engine/marketNews";
import { create, defaults, required, type Game } from "../src/engine/model";
import { replay } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { setLanguage, translator } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

function company() {
  const g = create(123, { ...defaults, samples: 100, cash: 2_000_000 });
  assert.ok(act(g, { kind: "office", city: 0 }));
  return g;
}

function close(g: Game, day: number, percent: number) {
  g.day = day;
  g.cash = (required(g) * percent) / 100;
  closeAccounts(g, (day - 1) % 365);
  return regulatorNews(g)?.solvency?.outcome;
}

test("exactly 100% starts one review, and a temporary recovery cannot reset the warning or pass A", () => {
  const g = company();
  assert.equal(close(g, 30, 100.01), undefined);
  assert.equal(close(g, 31, 100), "warning");
  assert.equal(g.ending, "");
  assert.equal(g.audit.pending, false);
  assert.ok(paperDue(g));
  assert.ok(act(g, { kind: "readPaper" }));
  assert.equal(paperDue(g), false);
  assert.equal(close(g, 32, 110), undefined);
  assert.equal(close(g, 119, 90), undefined);
  // 31 January + 3 months is 30 April.
  assert.equal(close(g, 120, 100), "failedA");
  assert.equal(g.ending, "Licence revoked");
  assert.equal(g.step, 5);
  assert.equal(g.reports[0].ending, g.ending);
  assert.ok(paperDue(g));
});

test("B requires more than 100%, six calendar months from the warning across year-end", () => {
  for (const final of [99, 100, 100.01]) {
    const g = company();
    assert.equal(close(g, 243, 81), "warning"); // 31 August
    assert.equal(close(g, 334, 81.01), "improved"); // 30 November
    assert.ok(paperDue(g));
    const restored = deserializeGame(serializeGame(g));
    assert.equal(close(restored, 365, 75), undefined);
    assert.equal(close(restored, 423, 95), undefined);
    assert.equal(restored.ending, "");
    const passed = final > 100;
    assert.equal(close(restored, 424, final), passed ? "recovered" : "failedB");
    assert.ok(paperDue(restored));
    if (passed) {
      assert.equal(restored.ending, "");
      assert.equal(close(restored, 425, 101), undefined);
      assert.equal(close(restored, 426, 100), "relapse");
    }
    assert.equal(restored.ending, "Licence revoked");
    assert.equal(restored.reports.at(-1)?.ending, restored.ending);
  }
});

test("the warning survives both save encodings and replays through revocation", () => {
  const g = company();
  tick(g);
  assert.equal(g.solvencyReview?.outcome, "warning");
  const raw = serializeGame(g);
  for (const run of [
    g,
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ]) {
    assert.ok(paperDue(run));
    assert.ok(act(run, { kind: "readPaper" }));
    while (!run.ending && run.day <= 91) tick(run);
    assert.equal(run.ending, "Licence revoked");
    assert.equal(run.day, 91);
    assert.equal(serializeGame(run), serializeGame(g));
  }
  const played = replay(
    {
      seed: g.seed,
      initial: g.initial,
      day: g.day,
      logs: [
        { kind: "decision", day: 0, action: { kind: "office", city: 0 } },
        { kind: "decision", day: 1, action: { kind: "readPaper" } },
      ],
    },
    { strict: true },
  );
  assert.equal(serializeGame(played), serializeGame(g));
});

test("the Dutch archive translates every solvency announcement", (t) => {
  setLanguage("nl");
  t.after(() => setLanguage("en"));
  const tr = translator("news");
  const g = company();
  for (const [day, value, pattern] of [
    [1, 80, /eenmalige waarschuwing/],
    [91, 85, /Geslaagd voor solvabiliteitscontrole A/],
    [182, 101, /Geslaagd voor solvabiliteitscontrole B/],
    [183, 99, /Vergunning ingetrokken/],
  ] as const) {
    close(g, day, value);
    assert.match(tr(g.news[0]), pattern);
  }
  for (const check of ["A", "B"]) {
    const failed = company();
    close(failed, 1, 80);
    close(failed, 91, check === "A" ? 79 : 85);
    if (check === "B") close(failed, 182, 99);
    assert.match(
      tr(failed.news[0]),
      new RegExp("Vergunning ingetrokken.*controle " + check),
    );
  }
});

test("the paper stops fast play, opens solvency and explains a failed check before results", async (t) => {
  const window = createChartWindow();
  let advance!: () => void;
  window.setInterval = (callback: () => void) => {
    advance = callback;
    return 1;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(() => {
    cleanup();
    setLanguage("en");
    window.close();
  });
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  store.restart(123, { ...defaults, samples: 100, cash: 2_000_000 });
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  store.changeSpeed(40);
  now += 1000;
  advance();
  assert.equal(g.day, 1);
  assert.ok(store.editionDue(g));
  let opened = false;
  const warning = render(
    createElement(DailyPaper, {
      onSolvency: () => {
        opened = true;
      },
    }),
  );
  warning.getByText("Regulator issues a one-time solvency warning");
  warning.getByText("Check A (3 months)");
  warning.getByText("Check B (6 months)");
  fireEvent.click(warning.getByText("Review solvency"));
  assert.ok(opened);
  assert.equal(store.speed, 0);
  assert.equal(store.newsDue(g), false);
  if (store.opportunity >= 0) store.closeOpportunity();
  warning.unmount();
  g.day = g.solvencyReview!.checkA - 1;
  g.cash = 0;
  store.changeSpeed(40);
  now += 1000;
  advance();
  assert.equal(g.ending, "Licence revoked");
  assert.ok(store.editionDue(g));
  setLanguage("nl");
  const closing = render(createElement(DailyPaper));
  closing.getByText(/Vergunning ingetrokken.*controle A/);
  fireEvent.click(closing.getByText("Resultaten bekijken"));
  assert.equal(store.editionDue(g), false);
});
