import test from "node:test";
import assert from "node:assert/strict";
import { create, events } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";

test("standing responses apply normal costs, can be cancelled and never settle emergencies", () => {
  const g = create(42);
  act(g, { kind: "office", city: 1 });
  const emergency = events.cards.findIndex((c) => c.emergency);
  for (const [type, spec] of events.cards.entries()) {
    const id = ++g.serial;
    g.cards.push({ id, type, day: 0, due: 5, title: spec.title });
    act(g, { kind: "respond", id, choice: 0, remember: true });
  }
  assert.equal(g.standing[emergency], undefined);
  const before = g.y.items.responses;
  g.nextCard = 1;
  g.p.oil = 365;
  tick(g);
  const type = +Object.keys(g.standing).find((k) => g.standing[+k].uses === 1)!;
  assert.ok(Number.isInteger(type));
  assert.equal(g.y.items.responses - before, g.p.responseCost);
  assert.ok(g.cards.some((c) => c.type === emergency));
  act(g, { kind: "forgetResponse", type });
  assert.equal(g.standing[type], undefined);
});

test("reinforcements clear eligible claims, cost once and expire with the hazard", () => {
  const g = create(88);
  act(g, { kind: "office", city: 1 });
  const type = events.cards.findIndex((c) => c.emergency);
  g.active.push({ kind: "storm", area: 1, end: 2, hazard: 0 });
  g.cards.push({
    id: ++g.serial,
    day: 0,
    due: 5,
    title: "Storm",
    type,
    hazard: 0,
  });
  const cash = g.cash;
  const id = g.serial;
  act(g, { kind: "reinforce", id });
  act(g, { kind: "reinforce", id });
  assert.equal(cash - g.cash, g.p.responseCost * events.cards[type].impact);
  assert.equal(g.cards.length, 0);
  assert.equal(g.teams[1].count, 0);
  for (let i = 0; i < 8; i++)
    g.queue.push({
      id: ++g.serial,
      agent: 0,
      line: 0,
      area: 0,
      day: -30,
      amount: 10,
      score: 0,
      shop: 0,
      fraud: "",
      status: "Pending",
    });
  tick(g);
  assert.equal(g.queue.length, 8 - g.p.capacity);
  tick(g);
  assert.equal(g.queue.length, 8 - g.p.capacity);
  assert.equal(
    g.active.some((e) => e.reinforced),
    false,
  );
});
