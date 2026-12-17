import assert from "node:assert/strict";
import test from "node:test";
import { nationalHistory } from "../src/engine/eras";
import {
  HISTORY,
  HORIZON,
  families,
  familyIndex,
  nationalRate,
  republic,
  unitsFor,
} from "../src/engine/republic";

test("extending the simulation leaves all earlier drivers and historical eras intact", () => {
  const full = nationalHistory(42, HORIZON);
  const past = nationalHistory(42, HISTORY);
  assert.deepEqual(full.economy.slice(0, HISTORY), past.economy);
  assert.deepEqual(
    full.eras.filter((e) => e.start < HISTORY),
    past.eras,
  );
  assert.ok(past.eras.some((e) => e.start < 0));
  assert.equal(new Set(full.eras.map((e) => e.id)).size, full.eras.length);
  assert.ok(full.eras.some((e) => e.start < e.publicAt));
  for (const e of full.eras) {
    assert.ok(e.start <= e.publicAt && e.publicAt < e.end);
    assert.ok(
      e.families.length && e.families.every((f) => families.includes(f)),
    );
  }
  assert.notDeepEqual(full.traits, nationalHistory(43, HORIZON).traits);
});

test("sector shares evolve, trips match published exposure and quiet years still have wind damage", () => {
  const rep = republic(34);
  const f = familyIndex.travelIncident;
  for (const site of rep.sites)
    assert.equal(rep.popAt(site.id, HISTORY), site.pop);
  for (const [t, rows] of rep.economy.entries()) {
    for (const row of rows) {
      const shares = Object.values(row.sectors);
      assert.equal(shares.length, 7);
      assert.ok(Math.abs(shares.reduce((a, b) => a + b, 0) - 1) < 1e-10);
      assert.ok(row.demand.every((v) => v >= 0.6 && v <= 1.55));
    }
    const units = unitsFor(rep, f, 0, t);
    assert.equal(units, rep.popAt(0, t) * rows[rep.sites[0].area].trips);
  }
  assert.notDeepEqual(
    rep.economy[0][0].sectors,
    rep.economy[HISTORY][0].sectors,
  );
  const quiet = rep.economy.findIndex(
    (_, t) => !rep.hazards.some((h) => h.kind === "storm" && h.t === t),
  );
  assert.ok(quiet >= 0 && nationalRate(rep, familyIndex.storm, quiet) > 0);
});

test("alternative histories materially change national claim pressure for buildings", () => {
  const dry = republic(1248156548);
  const wet = republic(3571818050);
  assert.ok(wet.national[HISTORY][5] > dry.national[HISTORY][5] * 1.4);
  for (const f of [familyIndex.storm, familyIndex.waterDamage])
    assert.ok(
      nationalRate(wet, f, HISTORY - 1) > nationalRate(dry, f, HISTORY - 1),
    );
  assert.ok(wet.economy[HISTORY][0].wet > dry.economy[HISTORY][0].wet);
});
