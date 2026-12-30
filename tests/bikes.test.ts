import assert from "node:assert/strict";
import test from "node:test";
import { act, issue } from "../src/engine/actions";
import {
  accrue,
  closeMonth,
  expectation,
  impact,
  M,
  newMonth,
  trackClaim,
} from "../src/engine/analytics";
import { bikeGroup, bikeValue } from "../src/engine/bikes";
import { fileLoss } from "../src/engine/claims";
import { incidentLosses } from "../src/engine/concentration";
import { schedule, settleLoss } from "../src/engine/coverage";
import { quote } from "../src/engine/formulas";
import { hazardImpact } from "../src/engine/impact";
import { create, type Game, type Person } from "../src/engine/model";
import { renewPolicies } from "../src/engine/renewals";
import { replay } from "../src/engine/replay";
import {
  describeTrend,
  excluded,
  measureById,
  objectRisk,
  perilProfile,
} from "../src/engine/risk";
import { opportunity } from "../src/engine/underwriting";
import { advanceStudies } from "../src/engine/studies";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { research } from "../scripts/research";

const seed = 36489;
const ids = ["bike-fatbike", "bike-cargo"];

function company() {
  const g = create(seed);
  g.interviews = null;
  assert.ok(act(g, { kind: "office", city: 1 }));
  assert.ok(act(g, { kind: "product", line: 2, value: schedule(g.p, 2) }));
  return g;
}

function insure(g: Game, a: Person) {
  const terms = g.products[2]!;
  issue(
    g,
    {
      id: ++g.desk.serial,
      agent: a.id,
      day: g.day,
      count: 10,
      premium: quote(g.p, terms, a),
      terms,
      claims: 0,
      verified: false,
      reason: "",
      renewal: false,
      decision: "Pending",
    },
    1,
    false,
  );
}

test("bike values drive quotes and stay fixed throughout the issued year", () => {
  const g = company(),
    x = g.products[2]!;
  const a = g.agents.find((p) => p.line === 2)!;
  Object.assign(a, { segment: 1, value: 1, bike: { age: 0, fatbike: false } });
  assert.equal(bikeValue(a), 2500);
  assert.ok(quote(g.p, x, { ...a, segment: 0 }) < quote(g.p, x, a));
  const risk = objectRisk(x, a);
  const fat = objectRisk(x, { ...a, bike: { age: 0, fatbike: true } });
  assert.equal(fat.weights[0], 3 * risk.weights[0]);
  assert.equal(fat.weights[1], 1.5 * risk.weights[1]);
  assert.equal(fat.weights[2], risk.weights[2]);
  insure(g, a);
  const held = g.contracts[a.id];
  assert.equal(held.insuredValue, 2500);
  assert.equal(bikeValue(a), 2250);
  assert.equal(bikeValue({ ...a, years: 10 }), 1500);
  assert.ok(quote(g.p, x, a) < a.premium);
  assert.deepEqual(objectRisk(held, a), risk);
  assert.equal(objectRisk(x, a).weights[0] * 2, risk.weights[0]);
  const car = g.agents.find((p) => p.line === 0)!;
  assert.deepEqual(objectRisk({}, car), perilProfile({}, 0, car.segment));
});

test("theft and its forecast pay the issued value after recovery, cover, limit and excess", () => {
  for (const tracker of [false, true]) {
    const g = company(),
      x = g.products[2]!;
    x.cover = 0.85;
    x.excess = 25;
    if (tracker) x.measures = ["bike-tracker"];
    const a = g.agents.find((p) => p.line === 2)!;
    Object.assign(a, {
      segment: 3,
      value: 1,
      bike: { age: 0, fatbike: false },
    });
    insure(g, a);
    const held = g.contracts[a.id],
      severity = objectRisk(held, a).sev[0];
    const due = settleLoss(held, 2, 0, 3800 * (tracker ? 0.45 : 1));
    assert.equal(due, tracker ? 1429 : 1975);
    const estimate = expectation(g.p, a, held);
    assert.equal(Math.round(estimate.cost[0] / estimate.claims[0]), due);
    fileLoss(g, a, 0, severity, 2, false);
    const claim = [...g.queue, ...g.recent].find((c) => c.agent === a.id)!;
    assert.equal(claim.filed, tracker ? 1710 : 3800);
    assert.equal(claim.amount, due);
  }
});

test("theft waves and sprees preserve tracker recovery on the issued value", () => {
  const g = company();
  g.products[2]!.measures = ["bike-tracker"];
  const a = g.agents.find((p) => p.line === 2 && p.segment === 1)!;
  insure(g, a);
  g.day = 30;
  g.trends = [
    { ...describeTrend(0), start: 0, ramp: 10, factor: 2, announced: true },
  ];
  const held = g.contracts[a.id];
  const plain = objectRisk(held, a);
  const wave = objectRisk(held, a, g.trends, g.day);
  assert.equal(wave.weights[0], plain.weights[0] * 2);
  assert.equal(wave.sev[0], 0.45);
  g.impact.current.hazards[-1] = hazardImpact("Theft spree");
  const hits: number[] = [];
  incidentLosses(
    g,
    {
      kind: "spree",
      area: a.area,
      sites: [a.site],
      hazard: -1,
      incident: "Theft spree",
      end: 37,
      share: 10,
      damage: 2,
    },
    (_, k, severity) => {
      assert.equal(k, 0);
      hits.push(severity);
    },
  );
  assert.deepEqual(hits, Array(a.count).fill(0.45));
});

test("exclusions target only fatbikes and e-cargo purchase prices from €4,000", () => {
  const g = company(),
    x = { ...g.products[2]!, measures: ids };
  const a = g.agents.find((a) => bikeGroup(a) === ids[0])!;
  assert.ok(excluded(x, a));
  assert.ok(!excluded(x, { ...a, bike: { age: 0, fatbike: false } }));
  assert.ok(!excluded(x, { ...a, segment: 2 }));
  assert.ok(!excluded(x, { ...a, segment: 3, value: 3999 / 3800 }));
  assert.ok(excluded(x, { ...a, segment: 3, value: 4000 / 3800, years: 4 }));
  assert.ok(act(g, { kind: "product", line: 2, value: x }));
  assert.deepEqual(g.products[2]?.measures, []);
  const before = opportunity(g, 2, g.products[2]!);
  const after = opportunity(g, 2, x);
  assert.ok(after.expectedPolicies < before.expectedPolicies);
  assert.ok(after.lossRatio! < before.lossRatio!);
  const targets = ids.map((id) =>
    g.agents.find((a) => a.owns[2] && !a.agency && bikeGroup(a) === id)!,
  );
  for (const a of targets) insure(g, a);
  g.unlocked.push(...ids);
  assert.ok(act(g, { kind: "product", line: 2, value: x }));
  for (const a of targets) {
    assert.ok(!excluded(g.contracts[a.id], a));
    renewPolicies(g, a.id % 365);
    assert.equal(a.count, 0);
  }
});

test("the measure comparison isolates each subset through save and restore", () => {
  const g = company();
  const plain = g.agents.find(
    (a) => a.line === 2 && a.segment === 1 && !bikeGroup(a),
  )!;
  const bikes = [
    plain,
    ...ids.map((id) => g.agents.find((a) => bikeGroup(a) === id)!),
  ];
  bikes.forEach((a, i) => {
    insure(g, a);
    trackClaim(g, a, 0, 100 * (i + 1));
  });
  accrue(g);
  closeMonth(g, 1);
  const saved = deserializeGame(serializeGame(g));
  ids.forEach((id, i) => {
    const a = bikes[i + 1];
    assert.equal(bikeGroup(saved.agents[a.id]), id);
    const est = impact(saved.months, measureById.get(id)!);
    assert.equal(est.policies, 10);
    assert.equal(est.saved, 1200 * (i + 2));
    assert.equal(est.premium, 12 * ((10 * a.premium) / 365));
  });
});

test("the benchmark can discover an e-bike problem hidden by the rest of the product", () => {
  const g = company();
  g.teams[3].count = 1;
  g.day = 190;
  g.month = newMonth(6);
  g.months = Array.from({ length: 6 }, (_, i) => {
    const month = newMonth(i);
    const l = month.l[2]!,
      k = month.k[2]!;
    // The E-bike row has ten times the expected frequency across all perils.
    l[M.exposure][12] = 100;
    l[M.earned][12] = 10000;
    for (let peril = 0; peril < 3; peril++)
      [10, 30000, 1, 1000].forEach((value, row) => (k[row][3 + peril] = value));
    return month;
  });
  research(g, false, true);
  assert.equal(g.studies.length, 0);
  // The analyst gets access a month late and still reviews January to June.
  g.day = 225;
  g.months.push(g.month);
  g.month = newMonth(7);
  g.rd.done.mart = 0;
  research(g, false, true);
  const study = g.studies[0];
  assert.deepEqual(
    [study.focus.line, study.focus.segment, study.metric, study.from, study.to],
    [2, 1, "frequency", 0, 5],
  );
  g.day = study.due;
  advanceStudies(g);
  assert.ok(g.unlocked.includes("bike-fatbike"));
  research(g, false, true);
  assert.ok(g.products[2]?.measures?.includes("bike-fatbike"));
  assert.equal(g.studies.length, 1);
});

test("the benchmark only adopts an unlocked exclusion when its editor forecast improves", () => {
  const g = company();
  g.unlocked.push("bike-fatbike");
  research(g);
  assert.ok(!g.products[2]?.measures?.length);
  research(g, false, true);
  assert.deepEqual(g.products[2]?.measures, ["bike-fatbike"]);
});

test("fixed decisions replay across the first anniversary with the same bike book", () => {
  const g = company();
  const run = {
    seed,
    initial: { ...g.initial, cash: 9e6 },
    day: 400,
    logs: [
      {
        day: 0,
        kind: "decision",
        action: { kind: "office" as const, city: 1 },
      },
      {
        day: 0,
        kind: "decision",
        action: { kind: "staff" as const, team: 1, delta: 5 },
      },
      {
        day: 0,
        kind: "decision",
        action: { kind: "product" as const, line: 2, value: g.products[2]! },
      },
    ],
  };
  const first = replay(run, { strict: true });
  assert.ok(first.book.some((id) => first.agents[id].years > 1));
  const second = replay(run, { strict: true });
  assert.equal(serializeGame(first), serializeGame(second));
});
