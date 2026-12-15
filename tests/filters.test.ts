import test from "node:test";
import assert from "node:assert/strict";
import { create, defaults, standard, world } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { filterDims, groupKey, packGroups } from "../src/engine/cohorts";
import {
  ALL,
  M,
  ageIndex,
  blank,
  cellsOf,
  filteredFocus,
  filteredMonth,
  focusFilters,
  focusVec,
  liveMonth,
  newMonth,
  restoreAnalytics,
  sameFocus,
  timeline,
  total,
  vectors,
} from "../src/engine/analytics";

function portfolio() {
  const g = create(211, defaults);
  act(g, { kind: "office", city: 0 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  act(g, { kind: "staff", team: 1, delta: 4 });
  tick(g);
  act(g, { kind: "accept", id: 0, services: { accept: true, claims: true } });
  for (let i = 0; i < 420; i++) tick(g);
  return g;
}

test("all five filters intersect and every split reconciles live and archived data", () => {
  const g = portfolio();
  const live = liveMonth(g);
  const direct = g.book.reduce((n, id) => {
    const a = g.agents[id];
    return (
      n +
      (a.area === 0 && a.channel === 0 && g.contracts[id].partner === undefined
        ? a.count
        : 0)
    );
  }, 0);
  assert.ok(direct > 0);
  assert.equal(
    focusVec(live, { ...blank(), area: 0, channel: 0 })[M.active],
    direct,
  );
  const filters = {
    product: [0, 7],
    province: [0, 1],
    channel: [0, 2],
    age: [1, 2],
    partner: [0, 1],
  };
  const selected = g.book.reduce((n, id) => {
    const a = g.agents[id],
      p = g.contracts[id].partner;
    return (
      n +
      (filters.product.includes(a.line) &&
      a.area < 2 &&
      filters.channel.includes(p === 0 ? 2 : a.channel) &&
      filters.age.includes(ageIndex(a.age)) &&
      (p === undefined || p === 0)
        ? a.count
        : 0)
    );
  }, 0);
  assert.ok(selected > 0);
  assert.equal(total(filteredMonth(live, filters)!, ALL)[M.active], selected);
  const focus = filteredFocus(filters);
  assert.ok(sameFocus(focus, filteredFocus({ ...filters, age: [2, 1] })));
  assert.ok(!sameFocus(focus, filteredFocus({ ...filters, age: [0, 1] })));
  for (const month of JSON.parse(JSON.stringify(timeline(g)))) {
    const view = filteredMonth(month, filters)!;
    const sum = total(view, ALL);
    for (const dim of filterDims) {
      const parts = vectors(view, ALL, dim);
      sum.forEach((x, i) =>
        assert.ok(Math.abs(x - parts.reduce((n, v) => n + v[i], 0)) < 1e-6),
      );
    }
    focusVec(month, focus).forEach((x, i) =>
      assert.ok(Math.abs(sum[i] - x) < 1e-6),
    );
    const own = filteredMonth(month, { partner: [0] })!,
      partner = filteredMonth(month, { partner: [1] })!;
    assert.equal(own.f[0], 0);
    assert.ok(Math.abs(own.c + partner.c - month.c) < 1e-6);
    for (const metric of [M.active, M.added, M.lapsed, M.claims])
      assert.equal(
        total(own, ALL)[metric] + total(partner, ALL)[metric],
        total(month, ALL)[metric],
      );
  }
});

test("old saves retain product totals and start joint history at rollover", () => {
  const g = portfolio();
  const active = focusVec(liveMonth(g), { ...blank(), area: 0, channel: 0 })[
    M.active
  ];
  Reflect.deleteProperty(g.cube, "groups");
  for (const m of [...g.months, g.month]) delete m.groups;
  restoreAnalytics(g, g.agents);
  assert.equal(filteredMonth(liveMonth(g), { province: [0] }), null);
  assert.ok(filteredMonth(g.months[0], { product: [0, 1] }));
  assert.ok(active > 0);
  const current = g.month.m;
  while (g.month.m === current && !g.ending) tick(g);
  const view = filteredMonth(liveMonth(g), { province: [0], channel: [0] })!;
  assert.equal(
    total(view, ALL)[M.active],
    g.book.reduce((n, id) => {
      const a = g.agents[id];
      return (
        n +
        (a.area === 0 &&
        a.channel === 0 &&
        g.contracts[id].partner === undefined
          ? a.count
          : 0)
      );
    }, 0),
  );
});

test("analysts preserve the selection and only follow significant leads within it", () => {
  const g = create(37, { ...defaults, turnover: 0, rdIncident: -1 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 3, delta: 1 });
  const m = newMonth(0);
  const key = (area: number, channel: number) =>
    groupKey(0, cellsOf({ ...g.agents[0], area, channel, age: 30 }));
  m.groups = packGroups({
    [key(0, 0)]: [10000, 100, 100, 0, 0, 40, 40000, 5, 5000],
    [key(1, 0)]: [10000, 100, 100, 0, 0, 5, 5000, 5, 5000],
    [key(2, 0)]: [10000, 100, 100, 0, 0, 1000, 1000000, 5, 5000],
  });
  g.months = [m];
  g.day = 32;
  g.month = newMonth(1);
  const filters = {
    product: [0],
    province: [0, 1],
    channel: [0, 1],
    age: [1],
    partner: [0],
  };
  const focus = filteredFocus(filters);
  const start = () =>
    act(g, { kind: "study", focus, metric: "frequency", from: 0, to: 0 });
  start();
  assert.equal(g.studies.length, 0);
  g.rd.done.segments = 1;
  start();
  start();
  assert.equal(g.studies.length, 1);
  const study = g.studies[0];
  while (g.day < study.due && !g.ending) tick(g);
  assert.equal(study.result?.ratio, 4.5);
  assert.deepEqual(focusFilters(study.result!.next!), {
    ...filters,
    province: [0],
  });
  assert.deepEqual(study.result?.measures, []);
});
