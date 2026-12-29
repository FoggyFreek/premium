import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { create, events, standard, type Game } from "../src/engine/model";
import { advanceDay, dayStops, stopped, type Watch } from "../src/stores/day";

const watch: Watch = { sickLeave: true, workload: true, muted: new Set() };
function company(seed = 173) {
  const g = create(seed);
  act(g, { kind: "office", city: 0 });
  return g;
}
const stops = (
  g: Game,
  day: ReturnType<typeof advanceDay>,
  muted = watch.muted,
) => dayStops(g, day, muted, false);

test("a day needs no browser and records its closing figures", () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, "undefined");
  const g = company();
  const day = advanceDay(g, watch);
  assert.equal(g.day, 1);
  assert.ok(g.journal!.days[0]);
  assert.equal(day.yearClosed, false);
  assert.equal(stopped(stops(g, day)), false);
});

test("a day reports the requests that took their default answer", () => {
  const g = company();
  const type = events.cards.findIndex((c) => !c.emergency);
  g.cards = [
    { id: 901, type, title: "Due", day: 0, due: 1 },
    { id: 902, type, title: "Later", day: 0, due: 9 },
  ];
  assert.deepEqual(
    advanceDay(g, watch).ignored.map((c) => c.id),
    [901],
  );
  assert.ok(g.cards.some((c) => c.id === 902));
  assert.ok(!g.cards.some((c) => c.id === 901));
});

test("a partner offer is introduced on its day unless offers are muted", () => {
  const next = () => {
    const g = company();
    const arrives = Math.min(
      ...g.offers.map((o) => o.arrives).filter((d) => d > 1),
    );
    while (g.day < arrives - 1) advanceDay(g, watch);
    return g;
  };
  const g = next();
  const id = advanceDay(g, watch).opportunity;
  assert.equal(g.offers[id].arrives, g.day);
  assert.equal(advanceDay(g, watch).opportunity, -1);
  assert.equal(
    advanceDay(next(), { ...watch, muted: new Set(["offer"]) }).opportunity,
    -1,
  );
});

test("closing a year stops play", () => {
  const g = company();
  act(g, { kind: "staff", team: 1, delta: 3 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  while (g.day < 364 && !g.ending)
    assert.equal(advanceDay(g, watch).yearClosed, false);
  assert.equal(g.day, 364);
  const day = advanceDay(g, watch);
  assert.equal(g.period, 1);
  assert.equal(day.yearClosed, true);
  assert.equal(stopped(stops(g, day)), true);
});

test("the last departure from a team stops play unless resignations are muted", () => {
  const g = company();
  const day = advanceDay(g, watch);
  g.resignations = [
    {
      team: 1,
      day: g.day,
      tenure: 10,
      workload: 1,
      satisfaction: 50,
      reason: "",
      hrSkill: 0,
    },
  ];
  assert.equal(stops(g, day).emptyTeam, true);
  assert.equal(stops(g, day, new Set(["resignation"])).emptyTeam, false);
  g.teams[1].count = 1;
  assert.equal(stops(g, day).emptyTeam, false);
});

test("workforce alerts name teams only while they are switched on", () => {
  const busy = (workload: boolean) => {
    const g = company();
    act(g, { kind: "staff", team: 1, delta: 1 });
    g.teams[1].over = 13;
    // An unstaffable queue keeps the team overloaded.
    g.policies = 400000;
    g.exposure = 100000;
    return advanceDay(g, { ...watch, workload }).workloadTeams;
  };
  assert.deepEqual(busy(true), [1]);
  assert.deepEqual(busy(false), []);
});
