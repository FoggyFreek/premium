import test from "node:test";
import assert from "node:assert/strict";
import { act, adjustBook } from "../src/engine/actions";
import { generateClaims, localPerils } from "../src/engine/claims";
import { create, standard, type Game } from "../src/engine/model";
import { baseFrequency, stream } from "../src/engine/model";
import { republic, yearOf } from "../src/engine/republic";
import { tick } from "../src/engine/tick";

function company() {
  const g = create(173);
  g.p.fraud = 0;
  g.interviews = null;
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 1, delta: 2 });
  for (let line = 0; line < 8; line++)
    act(g, { kind: "product", line, value: standard(g.p, line) });
  while (g.day < 400) tick(g);
  return g;
}
function drop(g: Game, id: number) {
  const a = g.agents[id];
  adjustBook(g, a, -1);
  g.book = g.book.filter((x) => x !== id);
  a.owner = -1;
  a.count = 0;
}
// Claims filed by each household over some days, without the rest of the tick.
function filed(g: Game, days: number) {
  const claims: Record<number, string[]> = {};
  for (const end = g.day + days; g.day < end; g.day++) {
    g.queue = [];
    g.recent = [];
    generateClaims(g);
    for (const q of [...g.queue, ...g.partnerQueue, ...g.recent])
      (claims[q.agent] ??= []).push([g.day, q.peril, q.amount].join());
    g.partnerQueue = [];
  }
  return claims;
}

test("losing customers leaves every other household's claims unchanged", () => {
  const g = company();
  const lost = g.book.filter((_, i) => i % 5 === 0);
  const before = filed(structuredClone(g), 30);
  const smaller = structuredClone(g);
  for (const id of lost) drop(smaller, id);
  smaller.book.reverse();
  smaller.rng = 12345;
  const after = filed(smaller, 30);
  assert.ok(Object.keys(after).length > 20);
  assert.ok(lost.some((id) => before[id]));
  for (const id of lost) delete before[id];
  assert.deepEqual(after, before);
});

test("household streams keep the expected claim frequency", () => {
  const g = company();
  const expected = () => {
    const rep = republic(g.seed),
      national = rep.national[yearOf(g.day)];
    return g.book.reduce((sum, id) => {
      const a = g.agents[id];
      return (
        sum +
        (a.count *
          baseFrequency(g.p, a, g.contracts[id]) *
          localPerils(g, rep, a).totalWeight *
          national[a.line]) /
          365
      );
    }, 0);
  };
  let mean = 0;
  const serial = g.y.claimCount;
  for (const end = g.day + 200; g.day < end; g.day++) {
    mean += expected();
    g.queue = [];
    generateClaims(g);
  }
  const n = g.y.claimCount - serial;
  // Five standard deviations of a Poisson count.
  assert.ok(mean > 200, String(mean));
  assert.ok(Math.abs(n - mean) < 5 * Math.sqrt(mean), n + " vs " + mean);
});

test("a stream depends only on the seed, day, channel and entity", () => {
  const g = { ...company(), rng: 1 };
  const at = (day: number, channel: number, entity: number) => {
    g.day = day;
    stream(g, channel, entity);
    return g.rng;
  };
  const first = at(9, 8, 3);
  g.rng = 77;
  assert.equal(at(9, 8, 3), first);
  assert.equal(
    new Set([first, at(10, 8, 3), at(9, 7, 3), at(9, 8, 4)]).size,
    4,
  );
});
