import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { studyPlan } from "../src/engine/analystAdvice";
import {
  blank,
  cellsOf,
  diagnose,
  focusVec,
  impact,
  newMonth,
  period,
  type Study,
} from "../src/engine/analytics";
import { create, defaults } from "../src/engine/model";
import { measureById } from "../src/engine/risk";
import { tick } from "../src/engine/tick";
import { researchOrder } from "../src/engine/studies";
import { validAction } from "../src/engine/validAction";
import { serializeGame, deserializeGame } from "../src/stores/save";
import { replay, type Playtest } from "../src/engine/replay";
import { steady } from "../src/engine/republic";
import { monthOf } from "../src/engine/analytics";
import { standard, type Action } from "../src/engine/model";
import LZ from "lz-string";
import { setLanguage, translator } from "../src/lib/i18n";
import { groupKey, packGroups } from "../src/engine/cohorts";

// Equal exposure in each province. All excess comes from e-bike theft in one.
function sample(index: number, extra: number) {
  const m = newMonth(index);
  const rows = m.l[2]!,
    k = m.k[2]!;
  const groups: Record<number, number[]> = {};
  for (let area = 0; area < 4; area++) {
    const claims = 2 + (area === 0 ? extra : 0);
    const row = [2500, 25, 25, 0, 0, claims, claims * 100, 2, 200, 0, 0];
    const cells = cellsOf({ area, age: 30, channel: 0, line: 2, segment: 1 });
    groups[groupKey(2, cells)] = row;
    for (const cell of cells) row.forEach((v, i) => (rows[i][cell] += v));
    k[0][3] += claims;
    k[1][3] += claims * 100;
    k[2][3] += 2;
    k[3][3] += 200;
  }
  m.groups = packGroups(groups);
  m.c = 2000;
  return m;
}

test("one-off regional losses stay events but persistent evidence unlocks peril studies before the mart", (t) => {
  const g = create(537);
  g.months = [0, 0, 0, 80].map((n, i) => sample(i, n));
  g.day = 125;
  g.month = newMonth(4);
  const study: Study = {
    id: 1,
    focus: blank(2),
    metric: "frequency",
    from: 0,
    to: 3,
    day: 125,
    due: 134,
    done: true,
  };
  const find = (focus = study.focus, mart = false) =>
    diagnose(g, { ...study, focus }, false, mart);
  assert.equal(find().kind, "event");
  g.months = [20, 20, 20, 20].map((n, i) => sample(i, n));
  const peril = { ...blank(2), peril: 0 };
  assert.deepEqual(find().next, peril);
  const province = find({ ...blank(2), area: 0 });
  assert.deepEqual(province.next, peril);
  const early = find(peril);
  assert.ok(early.measures.includes("bike-lock"));
  assert.ok(!early.measures.includes("bike-tracker"));
  assert.deepEqual(find({ ...peril, segment: 1 }, true).measures, [
    "bike-lock",
  ]);
  assert.deepEqual(find().measures, ["bike-frame"]);
  assert.deepEqual(g.unlocked, []);
  t.after(() => setLanguage("en"));
  setLanguage("nl");
  const tr = translator("dataRoom");
  assert.match(tr(province.text), /aanhoudende overschrijding/);
  assert.match(tr(early.text), /nieuwe maatregel/);
  assert.match(tr(find().text), /Diefstal verklaart 100% van de extra claims/);
});

test("Scan explains a regional spike without selling a fruitless object and peril study", () => {
  const g = create(537);
  g.rd.done.mart = 0;
  const focus = { ...blank(2), segment: 1, peril: 0 };
  const plan = (extra: number[]) => {
    const months = extra.map((n, i) => sample(i, n));
    const v = period(months, (m) => focusVec(m, focus));
    return studyPlan(g, focus, v, months);
  };
  const before = serializeGame(g);
  const spike = plan([0, 0, 0, 80]);
  assert.equal(spike.regional, true);
  assert.equal(spike.best, undefined);
  assert.equal(spike.paid.size, 0);
  const steady = plan([20, 20, 20, 20]);
  assert.equal(steady.regional, false);
  assert.equal(steady.best?.metric, "frequency");
  assert.deepEqual(serializeGame(g), before);
});

test("the desk charges per study and rewards a discovery once", () => {
  const g = create(537, { ...defaults, turnover: 0, rdIncident: -1 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  g.teams[3].skill = 3;
  g.months = [20, 20, 20, 20].map((n, i) => sample(i, n));
  g.day = 125;
  g.month = newMonth(4);
  const control = structuredClone(g);
  control.p.insight = 0;
  const review = (g: typeof control) => {
    const cash = g.cash;
    act(g, {
      kind: "study",
      focus: { ...blank(2), peril: 0 },
      metric: "frequency",
      from: 0,
      to: 3,
    });
    assert.equal(cash - g.cash, 5000);
    const s = g.studies.at(-1)!;
    while (!s.done && !g.ending) tick(g);
    return s;
  };
  const first = review(g);
  review(control);
  assert.equal(first.due - first.day, 9);
  assert.equal(g.rep, control.rep + 1);
  assert.ok(g.unlocked.includes("bike-lock"));
  review(g);
  review(control);
  assert.equal(g.rep, control.rep + 1);
  assert.equal(g.insights, 1);
  assert.equal(g.unlocked.filter((id) => id === "bike-lock").length, 1);
});

test("follow-up questions require matching evidence, survive saves and replay one discovery at a time", (t) => {
  const seed = 77;
  steady(seed);
  const g = create(seed, {
    ...defaults,
    turnover: 0,
    rdIncident: -1,
    specialistReach: 0,
    reach: 15,
    trendFirst: 120,
    trendRamp: 60,
    trendStrength: 1.5,
    cash: 3 * defaults.cash,
  });
  const logs: Playtest["logs"] = [];
  function send(action: Action) {
    assert.ok(act(g, action));
    logs.push({ kind: "decision", day: g.day, action });
  }
  send({ kind: "office", city: 0 });
  send({ kind: "staff", team: 0, delta: 1 });
  send({ kind: "product", line: 2, value: standard(g.p, 2) });
  send({ kind: "staff", team: 1, delta: 2 });
  send({ kind: "staff", team: 3, delta: 1 });
  while (g.day < 700 && !g.ending) tick(g);
  const to = monthOf(g.day);
  const order = {
    kind: "study",
    focus: { ...blank(2), peril: 0 },
    from: to - 5,
    to,
    metric: "frequency",
  } as const;
  assert.ok(!act(g, { ...order, topic: "bike-frame" }));
  send(order);
  const first = g.studies[0];
  while (!first.done && !g.ending) tick(g);
  assert.deepEqual(g.unlocked, ["bike-lock"]);
  const question = researchOrder(first, "bike-frame");
  assert.ok(validAction(question));
  const before = serializeGame(g);
  for (const a of [
    { ...question, from: to - 4 },
    { ...question, metric: "loss" as const },
    { ...question, focus: blank(2) },
    { ...question, topic: "bike-lock" },
    { ...question, topic: "bike-tracker" },
    { ...question, topic: "bike-wear" },
    { ...question, topic: "car-repairs" },
    { ...question, intro: true },
  ])
    assert.equal(act(g, a), false);
  assert.equal(serializeGame(g), before);
  assert.ok(!validAction({ ...question, topic: "car-repairs" }));
  assert.ok(!validAction({ ...question, intro: true }));
  const cash = g.cash;
  send(question);
  assert.equal(g.cash, cash - g.p.studyFee);
  assert.ok(!act(g, question));
  const save = serializeGame(g);
  for (const company of [
    g,
    deserializeGame(save),
    deserializeGame("lz:" + LZ.compressToUTF16(save)),
  ]) {
    while (!company.studies.at(-1)!.done && !company.ending) tick(company);
    assert.deepEqual(company.unlocked, ["bike-lock", "bike-frame"]);
    assert.equal(company.insights, 2);
    assert.ok(!act(company, question));
  }
  const copy = replay(
    { seed, logs, initial: g.initial, day: g.day },
    { strict: true },
  );
  assert.deepEqual(copy.studies, g.studies);
  assert.deepEqual(copy.unlocked, g.unlocked);
  assert.equal(copy.cash, g.cash);
  t.after(() => setLanguage("en"));
  setLanguage("nl");
  const tr = translator("dataRoom");
  const headline = g.newsArchive.find((n) =>
    n.headline.includes("Measure discovered"),
  )!.headline;
  assert.match(
    tr(headline),
    /Maatregel ontdekt · Framenummers registreren · Fiets .*Diefstal/,
  );
});

test("projections use reported losses and matched complete months outside adoption", () => {
  const months = [12, 12, 100, 2, 2, 200].map((n, i) => sample(i, n));
  months[5].live = true;
  const before = structuredClone(months);
  const estimate = impact(months, measureById.get("bike-lock")!, 70);
  assert.equal(estimate.months, 2);
  assert.equal(estimate.combined, 40);
  assert.equal(estimate.projected, 31);
  assert.deepEqual(estimate.comparison, { months: 2, before: 20, after: 10 });
  assert.ok(Math.abs(estimate.net - 10800) < 1e-6);
  const tracker = impact(months, measureById.get("bike-tracker")!, 70);
  assert.equal(tracker.cost, 24 * 100 * 12);
  assert.ok(tracker.net < 0);
  assert.equal(impact([], measureById.get("bike-lock")!).projected, null);
  assert.deepEqual(months, before);
});

test("the new risk reductions apply without changing severity", () => {
  assert.equal(defaults.proofFactor, 0.92);
  assert.equal(defaults.frameFactor, 0.75);
  for (const [id, freq] of [
    ["bike-lock", 0.55],
    ["travel-medical", 0.6],
  ] as const) {
    const measure = measureById.get(id)!;
    assert.equal(measure.freq, freq);
    assert.equal(measure.sev, 1);
  }
});
