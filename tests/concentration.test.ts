import test from "node:test";
import assert from "node:assert/strict";
import { create, world, standard, defaults, openInterview } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { hazardPeril } from "../src/engine/localRisk";
import { incidents } from "../src/engine/concentration";
import { steady } from "../src/engine/republic";

test("one-off incidents strike existing policies once and group claims under the correct XL event", () => {
  const g = create(70, {
    ...defaults,
    cash: 3e7,
    pileupChance: 0,
    spreeChance: 0,
    epidemicChance: 0,
  });
  act(g, { kind: "office", city: 1 });
  // Build national exposure before testing clustered claims in year two.
  g.y.premium = 1000000;
  for (const area of [0, 2, 3]) act(g, { kind: "branch", area, level: 1 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  world.lines.forEach((_, line) => {
    const value = standard(g.p, line);
    act(g, { kind: "product", line, value });
  });
  while (g.day < 60 && !g.ending) tick(g);
  for (const area of [0, 2, 3]) act(g, { kind: "branch", area, level: 2 });
  while (g.day < 365 && !g.ending) tick(g);
  Object.assign(g.p, { pileupChance: 1, spreeChance: 1, epidemicChance: 1 });
  act(g, { kind: "reinsurance", year: 1, choice: { xl: 3, stop: 0 } });
  const observed = new Set<string>();
  while (g.day < 730 && !g.ending) {
    tick(g);
    for (const e of g.active) {
      if (!e.incident || e.hazard === undefined) continue;
      const qs = g.queue.filter((q) => q.hazard === e.hazard);
      const interview = openInterview(g);
      if (interview?.claim.hazard === e.hazard) qs.push(interview.claim);
      assert.ok(qs.length > 1);
      assert.equal(new Set(qs.map((q) => q.day)).size, 1);
      if (e.end !== g.day + 7) continue;
      assert.ok(!observed.has(e.kind));
      observed.add(e.kind);
      assert.ok(e.hazard < 0);
      assert.ok(g.cards.some((c) => c.hazard === e.hazard));
      assert.equal(qs.length, g.impact.current.hazards[e.hazard].claims);
      assert.equal(new Set(qs.map((q) => q.id)).size, qs.length);
      assert.ok(g.reinsurance.years[1].incurred.events[e.hazard] > 0);
      if (e.kind === "pileup") assert.ok(qs.length <= 40);
      if (e.kind === "epidemic") assert.ok(qs.length > 100);
      for (const q of qs) {
        assert.equal(q.treatyYear, 1);
        assert.ok(e.sites?.includes(q.site!));
        assert.equal(q.peril, hazardPeril(e.kind, q.line));
        if (e.kind === "spree") assert.ok(g.agents[q.agent].urban);
      }
    }
  }
  assert.equal(observed.size, 3);
  assert.ok(g.reinsurance.credit > 0);
});
test("controlled economies suppress clustered losses", () => {
  const g = create(121, {
    ...defaults,
    pileupChance: 1,
    spreeChance: 1,
    epidemicChance: 1,
  });
  const rep = steady(g.seed);
  for (g.day = 1; g.day <= 365; g.day++)
    assert.deepEqual(incidents(g, rep), []);
});
