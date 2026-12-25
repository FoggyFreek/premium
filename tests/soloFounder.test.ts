import test from "node:test";
import assert from "node:assert/strict";
import { review, managePartner } from "../scripts/soloFounder";
import { startCompany, rankedSeed } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { validSchedule } from "../src/engine/coverage";
import { world } from "../src/engine/model";

test("Founder launch comparisons are valid and leave the ranked world untouched", () => {
  const g = startCompany(
    { mode: "ranked", name: "Trial", years: 3 },
    rankedSeed(3),
    "trial",
  );
  act(g, { kind: "office", city: 3 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  const before = JSON.stringify(g);
  for (const line of world.lines.keys()) {
    const r = review(g, line);
    assert.equal(r.choices.length, 12);
    assert.equal(r.regions.length, world.cities.length);
    assert.equal(new Set(r.choices.map((c) => c.value.cover)).size, 3);
    for (const c of r.choices) {
      assert.ok(validSchedule(line, c.value));
      assert.ok(Number.isFinite(c.contribution));
      assert.ok(c.contribution <= r.choices[0].contribution);
    }
    assert.deepEqual(r.value, r.choices[0].value);
  }
  assert.equal(JSON.stringify(g), before);
});

test("Only specialists with a matching offer analyse and accept the portfolio", () => {
  const g = startCompany(
    { mode: "ranked", name: "Partner", years: 3 },
    rankedSeed(3),
    "partner",
  );
  act(g, { kind: "office", city: 3 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  const id = g.offers.findIndex((o) => o.arrives === 1);
  const o = g.offers[id];
  g.day = o.arrives;
  managePartner(g, (o.line + 1) % world.lines.length, () =>
    assert.fail("unrelated offer"),
  );
  managePartner(g, o.line, (a) => act(g, a));
  assert.ok(o.analysis > 0);
  o.analysis = 0;
  o.estimate = 0.75;
  managePartner(g, o.line, (a) => act(g, a));
  assert.equal(o.state, "signed");
  assert.equal(g.offers.filter((x) => x.state === "signed").length, 1);
});
