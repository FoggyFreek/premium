import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  capital,
  required,
  standard,
  world,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import {
  overhead,
  specialist,
  costPressure,
  introLine,
} from "../src/engine/growth";
import {
  acquisitionPreview,
  developmentPreview,
  treatyReview,
  preventionReview,
} from "../src/engine/review";
import { ictTeam, quarterWeeks, studyDays } from "../src/engine/systems";
import { bind } from "../src/engine/reinsurance";
import { replay } from "../src/engine/replay";
import { blank } from "../src/engine/analytics";

const opening = (city = 1) => {
  const g = create(211);
  act(g, { kind: "office", city });
  return g;
};

test("HQ benefits apply to hires and overhead grows only up to the local cap", () => {
  for (const [city, team, expected] of [
    [0, 0, 4],
    [1, 1, 5],
    [1, 2, 5],
    [2, ictTeam, 5],
    [3, 3, 5],
  ]) {
    const g = opening(city);
    act(g, { kind: "staff", team, delta: 2 });
    assert.equal(g.teams[team].skill, expected);
    const full = g.p.overhead * (city === 3 ? 0.5 : 1);
    assert.equal(overhead(g), full / 4);
    g.annual = 2.5e6;
    assert.equal(overhead(g), full * 0.625);
    g.annual = 10e6;
    assert.equal(overhead(g), full);
  }
});

test("Saltmere shortens studies even at equal analyst skill", () => {
  const local = opening(3), control = opening(0);
  for (const g of [local, control]) {
    act(g,{kind:"staff",team:3,delta:1});
    g.teams[3].skill = 5;
  }
  assert.ok(studyDays(local) < studyDays(control));
});

test("Highfold improves both planned and delivered capacity", () => {
  const local = opening(2), control = opening(0);
  for (const g of [local,control]) {
    act(g,{kind:"staff",team:ictTeam,delta:1});
    g.teams[ictTeam].skill = 5;
    tick(g);
  }
  assert.ok(Math.abs(local.rd.worked - control.rd.worked * 1.2) < 1e-8);
  assert.ok(Math.abs(quarterWeeks(local) - quarterWeeks(control) * 1.2) < 1e-8);
});

test("specialist boost previews the new catalogue and tapers across all lines", () => {
  const g = opening();
  for (const [line, boost] of [0.11, 0.11, 0.055, 0].entries()) {
    assert.equal(specialist(g, line), boost);
    act(g, { kind: "product", line, value: standard(g.p, line) });
    assert.equal(specialist(g, 0), boost);
  }
});

test("costs rotate in two-year cycles after year five and preserve the random stream", () => {
  const g = opening(),
    rng = g.rng;
  const rates = (year: number) =>
    world.lines.map((_, line) => costPressure(g, line, year));
  assert.ok(rates(4).every((n) => n === 0));
  assert.equal(rates(5).filter((n) => n === 34).length, 2);
  assert.deepEqual(
    rates(5).map((n) => n + 4),
    rates(6),
  );
  assert.notDeepEqual(
    rates(6).map((n) => n + 4),
    rates(7),
  );
  assert.equal(Math.max(...rates(19)), 100);
  assert.equal(g.rng, rng);
});

test("legacy exports keep their overhead rules and the introductory review cannot start early", () => {
  const g = opening();
  const old = replay({
    seed: g.seed,
    initial: g.initial,
    day: 1,
    logs: [{ day: 0, kind: "decision", action: { kind: "office", city: 1 } }],
  });
  assert.equal(old.y.items.overhead, g.p.overhead / 365);
  act(g, { kind: "staff", team: 3, delta: 1 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  for (let i = 0; i < 29; i++) tick(g);
  act(g, {
    kind: "study",
    intro: true,
    metric: "frequency",
    focus: blank(0),
    from: 0,
    to: 0,
  });
  assert.equal(g.studies.length, 0);
  assert.equal(introLine(g), -1);
});

test("purchase and project projections reconcile with commitments", () => {
  const g = opening();
  tick(g);
  const services = { accept: true, claims: true };
  const offer = acquisitionPreview(g, 0, services);
  act(g, { kind: "accept", id: 0, services });
  assert.equal(g.offers[0].state, "signed");
  assert.ok(
    Math.abs(capital(g) - (required(g) * g.p.solvency) / 100 - offer.margin) <
      0.01,
  );
  act(g, { kind: "staff", team: ictTeam, delta: 5 });
  const draft = developmentPreview(g, ["rules"]);
  assert.ok(draft.payroll > 0 && draft.upkeep > 0);
  act(g, { kind: "backlog", projects: ["rules"] });
  assert.deepEqual(g.rd.backlog, ["rules"]);
  assert.ok(
    Math.abs(
      capital(g) -
        (required(g) * g.p.solvency) / 100 -
        draft.price -
        draft.margin,
    ) < 0.01,
  );
});

test("contract reviews accrue daily and value unsettled credit only once", () => {
  const g = opening();
  g.day = 366;
  g.period = 1;
  g.annual = 1e6;
  g.reinsurance.next = { xl: 6, stop: 95 };
  bind(g);
  const t = g.reinsurance.years[1];
  t.incurred.xl = 20000;
  t.paid.xl = 15000;
  g.p.solvency = 120;
  const r = treatyReview(g, 1);
  assert.ok(Math.abs(r.premium - (t.xlPremium + t.stopPremium) / 365) < 1e-6);
  assert.equal(r.credit, 5000);
  assert.equal(r.marginChange, 21000 - r.premium);
  g.day = 800;
  assert.equal(treatyReview(g, 1).premium, t.xlPremium + t.stopPremium);
});

test("prevention estimates preserve shared credit across completed quarters", () => {
  const g = opening();
  for (let i = 0; i < 190; i++) tick(g);
  for (const q of g.impact.history)
    q.byMeasure = { "bike-lock,bike-tracker": 400, "proof-0": 300 };
  assert.deepEqual(
    [...preventionReview(g, 2).groups],
    [["bike-lock,bike-tracker", 800]],
  );
});
