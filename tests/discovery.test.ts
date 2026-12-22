import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import {
  blank,
  cellsOf,
  diagnose,
  impact,
  newMonth,
  type Study,
} from "../src/engine/analytics";
import { create, defaults } from "../src/engine/model";
import { measureById } from "../src/engine/risk";
import { tick } from "../src/engine/tick";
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
  assert.ok(
    find({ ...peril, segment: 1 }, true).measures.includes("bike-tracker"),
  );
  assert.deepEqual(g.unlocked, []);
  t.after(() => setLanguage("en"));
  setLanguage("nl");
  const tr = translator("dataRoom");
  assert.match(tr(province.text), /aanhoudende overschrijding/);
  assert.match(tr(early.text), /hoofdoorzaak/);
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
