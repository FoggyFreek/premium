import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, finishAnalysis } from "../src/engine/actions";
import { create, standard, type Action, type Game } from "../src/engine/model";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { serializeGame } from "../src/stores/save";

function company(days = 40) {
  const g = create(173);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 1, delta: 1 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  while (g.day < days) tick(g);
  return g;
}
const refused = (g: Game): Action[] => [
  { kind: "office", city: 1 },
  { kind: "branch", area: 0, level: 1 },
  { kind: "product", line: 99, value: null },
  { kind: "product", line: 0, value: { ...standard(g.p, 0), modules: [] } },
  { kind: "region", line: 5, area: 0, value: 1.2 },
  { kind: "region", line: 0, area: 1, value: 1.1 },
  { kind: "rule", key: "legal", value: 7 },
  { kind: "rule", key: "stp0", value: 100 },
  { kind: "staff", team: 0, delta: -1 },
  { kind: "dismissResignation", team: 0, day: 3 },
  { kind: "trade", sector: 1, amount: 0 },
  { kind: "trade", sector: 99, amount: 100 },
  { kind: "short", sector: 0, amount: 100 },
  { kind: "sprintCapacity", value: 1000 },
  { kind: "backlog", projects: ["nope"] },
  { kind: "hotfix", system: 0 },
  { kind: "respond", id: -1, choice: 0 },
  { kind: "respond", id: -1, choice: 0, remember: true },
  { kind: "forgetResponse", type: 0 },
  { kind: "reinforce", id: -1 },
  { kind: "decide", id: -1, accept: true },
  { kind: "claim", id: -1, choice: "Pay" },
  { kind: "askClaim", id: -1, question: "proof" },
  { kind: "extendClaim", id: -1 },
  { kind: "decideClaim", id: -1, verdict: "grant" },
  { kind: "analyse", id: 99 },
  { kind: "decline", id: 99 },
  { kind: "accept", id: 99 },
  { kind: "terminate", id: 99 },
  { kind: "reviewPartner", id: 99 },
  { kind: "renewPartner", id: 99 },
  { kind: "counterPartner", id: 99, cuts: { price: 10 } },
  { kind: "adjustPartner", id: 99, plan: "expand" },
  { kind: "stopPrevention", id: 99 },
  { kind: "reinsurance", year: 99, choice: { xl: 0, stop: 0 } },
  { kind: "closeAudit" },
];

test("a refused decision says so and leaves the game untouched", () => {
  const g = company();
  const before = serializeGame(g);
  for (const action of refused(g)) {
    assert.equal(act(g, action), false, JSON.stringify(action));
    assert.equal(serializeGame(g), before, JSON.stringify(action));
  }
});

test("an accepted decision says so", () => {
  const g = company();
  g.unlocked.push("regional-pricing");
  const accepted: Action[] = [
    { kind: "staff", team: 3, delta: 1 },
    { kind: "rule", key: "strict", value: 60 },
    { kind: "region", line: 0, area: 1, value: 1.1 },
    { kind: "sprintCapacity", value: 80 },
    { kind: "trade", sector: 1, amount: 1000 },
    { kind: "readPaper" },
    { kind: "product", line: 0, value: null },
  ];
  for (const action of accepted)
    assert.equal(act(g, action), true, JSON.stringify(action));
  assert.equal(g.marketNews.readDay, g.day);
});

test("an analyst estimate does not depend on what else was drawn that day", () => {
  const estimate = (rng: number) => {
    const g = company();
    act(g, { kind: "staff", team: 3, delta: 1 });
    g.rng = rng;
    finishAnalysis(g, 0);
    return g.offers[0].estimate;
  };
  assert.equal(estimate(1), estimate(987654321));
});

test("the store keeps refused decisions out of the journal and the replay log", async (t) => {
  const { window } = new JSDOM("", { url: "http://localhost/" });
  t.after(() => window.close());
  Object.assign(globalThis, {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  window.setInterval = () => 1;
  const store = await import("../src/stores/game");
  store.restart(173);
  assert.equal(store.dispatch({ kind: "office", city: 0 }), true);
  const g = store.game;
  const labels = () => g.journal!.entries.map((e) => e.label);
  const first = labels();
  assert.equal(first.length, 1);
  assert.equal(store.dispatch({ kind: "rule", key: "legal", value: 7 }), false);
  assert.equal(store.dispatch({ kind: "staff", team: 0, delta: -1 }), false);
  assert.deepEqual(labels(), first);
  assert.equal(store.dispatch({ kind: "staff", team: 0, delta: 1 }), true);
  assert.equal(labels().length, 2);
  while (g.day < 5) tick(g);
  g.audit.pending = true;
  store.acknowledgeAudit();
  assert.equal(g.audit.pending, false);
  assert.equal(g.marketNews.readDay, 5);
  // Notices are replayed but are not company decisions.
  assert.equal(labels().length, 2);
  const run = JSON.parse(store.telemetry()) as Playtest;
  const kinds = (kind: string) =>
    run.logs.filter((e) => e.kind === kind).map((e) => e.action!.kind);
  assert.deepEqual(kinds("refused"), ["rule", "staff"]);
  assert.deepEqual(kinds("decision"), [
    "office",
    "staff",
    "closeAudit",
    "readPaper",
  ]);
  assert.equal(replay(run).marketNews.readDay, 5);
});
