import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { create, defaults } from "../src/engine/model";
import { startCompany } from "../src/engine/campaign";
import { resignationReason, tick } from "../src/engine/tick";
import { salary } from "../src/engine/markets";
import { deserializeGame, saveKey, serializeGame } from "../src/stores/save";

function company() {
  const g = create(70, { ...defaults, samples: 500, turnover: 0 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 1, delta: 1 });
  return g;
}

test("turnover factors determine which reasons can occur", () => {
  assert.equal(resignationReason(2, 1, 5, 0.75), "Excessive workload");
  assert.equal(resignationReason(1, 2, 5, 0.75), "Low staff satisfaction");
  assert.equal(resignationReason(1, 1, 0, 0.75), "Insufficient HR support");
  assert.equal(resignationReason(1, 1, 4, 0.75), "Personal reasons");
  assert.equal(resignationReason(1, 0.8, 5, 0.99), "Personal reasons");
});

test("any consultant can resign and their own experience is removed reproducibly", () => {
  const tenures = new Set<number | null>();
  for (let seed = 1; seed <= 16; seed++) {
    const g = create(seed, { ...defaults, samples: 500, turnover: 0 });
    act(g, { kind: "office", city: 0 });
    for (let day = 0; day < 3; day++) {
      act(g, { kind: "staff", team: 7, delta: 1 });
      if (day < 2) tick(g);
    }
    g.p.turnover = 10000;
    const restored = deserializeGame(serializeGame(g));
    tick(g);
    tick(restored);
    assert.deepEqual(restored.resignations, g.resignations);
    const { tenure, reason } = g.resignations[0];
    assert.ok(reason);
    tenures.add(tenure);
    assert.deepEqual(
      g.consultantDays,
      [3, 2, 1].filter((n) => n !== tenure),
    );
    assert.deepEqual(
      g.teams[7].hired,
      g.consultantDays.map((n) => g.day - n),
    );
  }
  assert.deepEqual(tenures, new Set([1, 2, 3]));
});

test("resignations use hire dates, survive saves and clear one at a time", () => {
  const g = company();
  for (let i = 0; i < 10; i++) tick(g);
  act(g, { kind: "staff", team: 1, delta: 1 });
  g.p.turnover = 10000;
  tick(g);
  tick(g);
  assert.deepEqual(
    g.resignations.map((n) => n.tenure),
    [1, 12],
  );
  const restored = deserializeGame(serializeGame(g));
  assert.deepEqual(restored.resignations, g.resignations);
  act(restored, { kind: "dismissResignation", team: 1, day: 11 });
  assert.equal(restored.teams[1].count, 0);
  assert.equal(restored.resignations[0].day, 12);
  act(restored, { kind: "staff", team: 1, delta: 1 });
  assert.deepEqual(restored.resignations, []);
  assert.deepEqual(restored.teams[1].hired, [12]);
});

test("fast forward stops only on the last resignation and replacement stays paused", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const g = company();
  act(g, { kind: "staff", team: 1, delta: 1 });
  g.p.turnover = 10000;
  g.campaign = startCompany(
    { mode: "sandbox", name: "Test", years: g.p.years },
    g.seed,
    "staff",
  ).campaign;
  g.marketNews.headlines = [];
  window.localStorage.setItem(saveKey, serializeGame(g));
  window.sessionStorage.setItem("premium:panel", "4");
  let advance!: () => void;
  const interval = window.setInterval;
  window.setInterval = ((fn: () => void) => {
    advance = fn;
    return 1;
  }) as typeof interval;
  const store = await import("../src/stores/game");
  window.setInterval = interval;
  store.changeSpeed(1e9);
  advance();
  assert.equal(store.opportunity, 0);
  store.closeOpportunity();
  advance();
  assert.equal(store.game.day, 2);
  assert.equal(store.speed, 0);
  assert.equal(store.game.resignations.length, 2);
  const {
    render,
    fireEvent,
    cleanup,
    act: update,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const { App } = await import("../src/app/App");
  const ui = render(createElement(App));
  const notice = ui.getByLabelText("Resignations");
  assert.ok(notice.textContent!.includes(store.game.resignations[0].reason!));
  assert.match(notice.textContent!, /HR effectiveness 0.0\/5/);
  assert.match(
    ui.getByLabelText("Resignations").textContent!,
    /Left after 1 day/,
  );
  const before = store.game.cash;
  fireEvent.click(ui.getByRole("button", { name: /Hire replacement/ }));
  assert.equal(store.speed, 0);
  assert.equal(store.plannedWorkforce(store.game).teams[1].count, 1);
  assert.equal(store.game.teams[1].count, 0);
  assert.equal(store.game.cash, before);
  fireEvent.click(ui.getByLabelText("Dismiss resignation for Claims"));
  assert.equal(ui.queryByLabelText("Resignations"), null);
  update(() => store.changeSpeed(1));
  assert.equal(store.game.teams[1].count, 1);
  assert.equal(store.game.cash, before - (salary(g.p, 1) * 7) / 365);
  assert.deepEqual(store.game.resignations, []);
});
