import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  defaults,
  world,
  standard,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { statement } from "../src/engine/statement";
import { lineResults } from "../src/engine/performance";
import {
  campaignCosts,
  filteredMonth,
  partnerCosts,
  timeline,
  costs,
  blank,
} from "../src/engine/analytics";
import { recommendations, suggest } from "../src/engine/recommendations";
import { initiative, initiatives, durations } from "../src/engine/initiatives";
import { describeTrend, perils } from "../src/engine/risk";
import {
  defaultPlan,
  catalogueEstimate,
  capacity,
  quotePlan,
  protection,
  customerEffect,
  type Plan,
} from "../src/engine/prevention";
import { replay } from "../src/engine/replay";
import { paperDue } from "../src/engine/marketNews";

test("community credit fades, press coverage leaves stock prices alone, and stops release slots", () => {
  const g = company();
  advance(g, 150);
  const r = launch(g, "local");
  advance(g, 1);
  r.responded = 1.1; // Exercise the successful outreach story.
  advance(g, 55);
  assert.ok(paperDue(g));
  assert.ok(
    g.marketNews.headlines.some(
      (h) =>
        h.title.includes("Supporting Local Communities") &&
        h.gain === 0 &&
        !h.moves,
    ),
  );
  const rep = r.credit;
  assert.ok(rep > 0);
  assert.ok(customerEffect(g, g.agents[0], -1, "acquisition") > 0);
  advance(g, 140);
  close(r.credit, rep / 2);
  const one = launch(g, "here");
  launch(g, "explain");
  advance(g, 5);
  assert.ok(customerEffect(g, g.agents[0], -1, "complaints") > 0);
  act(g, { kind: "stopPrevention", id: one.id });
  launch(g, "driver");
});

test("driving courses reduce collision frequency and severity only on the insured line", () => {
  const g = company();
  advance(g, 150);
  const [car, motorbike] = [0, 1].map((line) =>
    g.book.map((id) => g.agents[id]).find((a) => a.line === line)!,
  );
  const driver = launch(g, "driver");
  const rider = launch(g, "refresher");
  advance(g, 14);
  driver.strength = rider.strength = 1;
  close(protection(g, car, 0, false).freq, 0.82);
  close(protection(g, motorbike, 0, false).freq, 0.8);
  for (const a of [car, motorbike]) {
    close(protection(g, a, 0, false).sev, 0.92);
    assert.deepEqual(protection(g, a, 1, false), { freq: 1, sev: 1 });
  }
});

test("overlapping prevention respects both caps and doesn't fund equipment already required", () => {
  const g = company();
  advance(g, 150);
  const car = g.book.map((i) => g.agents[i]).find((a) => a.line === 0)!;
  const driver = launch(g, "driver");
  const winter = launch(g, "winter");
  advance(g, 14);
  driver.strength = winter.strength = 4;
  const effect = protection(g, car, 0, false);
  close(effect.freq, 0.6);
  close(effect.sev, 0.65);
  const bike = g.book
    .map((i) => g.agents[i])
    .find((a) => a.line === 2 && a.segment === 1)!;
  g.contracts[bike.id].measures = ["bike-tracker"];
  const quote = quotePlan(g, {
    ...defaultPlan(g, "find"),
    start: g.day + 80,
    cap: 5000,
  });
  assert.equal(quote.members[bike.id], undefined);
});

test("catalogue estimates match the planner with automatic grants", () => {
  const g = company();
  advance(g, 150);
  for (const x of initiatives) {
    const plan = defaultPlan(g, x.id);
    const { count, total, half, peak } = quotePlan(g, {
      ...plan,
      cap: Number.MAX_SAFE_INTEGER,
    });
    assert.deepEqual(
      catalogueEstimate(g, plan),
      { count, total, half, peak },
      x.name,
    );
  }
});

function company(direct = true) {
  const g = create(23, {
    ...defaults,
    cash: 100000000,
    products: 0,
    turnover: 0,
    rdIncident: 0,
  });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  if (direct)
    world.lines.forEach((_, line) =>
      act(g, { kind: "product", line, value: standard(g.p, line) }),
    );
  act(g, { kind: "staff", team: 1, delta: 8 });
  return g;
}
function advance(g: Game, days: number) {
  const end = g.day + days;
  while (g.day < end && !g.ending) tick(g);
  assert.equal(g.day, end);
}
function launch(g: Game, key: string, extras: Partial<Plan> = {}) {
  const plan = { ...defaultPlan(g, key), cap: 50000, ...extras };
  const n = g.prevention.length;
  act(g, { kind: "prevent", plan });
  assert.equal(g.prevention.length, n + 1, quotePlan(g, plan).error);
  return g.prevention[n];
}
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, a + " ≠ " + b);

test("72 initiatives cover every peril, including whole products and across products", () => {
  assert.equal(initiatives.length, 72);
  assert.deepEqual(
    Object.values(initiative).filter((x) => !x.weather),
    initiatives,
  );
  const g = company();
  advance(g, 365);
  for (const [l, ks] of perils.entries()) {
    const options = initiatives.filter(
      (x) => Object.keys(x.targets).length === 1 && x.targets[l],
    );
    assert.ok(options.length >= 6);
    ks.forEach((_, k) =>
      assert.ok(options.some((x) => x.targets[l].includes(k))),
    );
  }
  for (const x of initiatives) {
    const p = { ...defaultPlan(g, x.id), cap: 100000 };
    const q = quotePlan(g, p);
    assert.equal(q.error, "", x.id);
    assert.ok(Number.isFinite(q.saved) && q.saved >= 0 && q.total > 0);
    assert.equal(q.saved > 0, !!(x.freq || x.sev), x.id);
    if (x.unit) assert.ok(q.participants > 0);
  }
});
test("all six partner-only portfolios support targeted prevention without changing issued terms", () => {
  for (const [id, partner] of world.partners.entries()) {
    const g = partner.rival
      ? create(partner.rival === 1 ? 6 : 1034485199)
      : company(false);
    if (partner.rival) {
      assert.ok(act(g, { kind: "office", city: 1 }));
      advance(g, partner.rival === 1 ? 180 : 270);
    } else g.offers[id].arrives = 0;
    const offer = g.offers[id];
    const p = {
      ...partner,
      line: offer.line,
      area: offer.sale?.area ?? partner.area,
    };
    assert.ok(act(g, { kind: "accept", id }));
    const focus = {
      ...blank(p.line),
      partner: id + 1,
      area: p.area,
      segment: p.segment,
    };
    const draft = suggest(g, focus, "frequency")!;
    const r = launch(g, draft.key, { ...draft, weeks: 2 });
    const a =
      g.agents[
        g.book.find(
          (i) =>
            g.contracts[i].partner === id &&
            // Compare the same contract throughout the two-week campaign.
            (i % 365 < g.day || i % 365 >= g.day + 14) &&
            (r.segment < 0 || g.agents[i].segment === r.segment),
        )!
      ];
    const before = structuredClone(g.contracts[a.id]);
    advance(g, 14);
    assert.equal(r.finished, true);
    assert.equal(r.source, id + 1);
    assert.equal(g.products[p.line], null);
    assert.deepEqual(g.contracts[a.id], before);
    const k = initiative[r.key].targets[p.line][0];
    assert.ok(protection(g, a, k, false).freq < 1);
    assert.ok(protection(g, a, k, true).freq > protection(g, a, k, false).freq);
    const allocated = timeline(g).reduce(
      (s, m) => s + campaignCosts(m, { partner: [id + 1] }),
      0,
    );
    close(allocated, r.spent);
  }
});
test("scheduling reserves slots, cancels cleanly and stops costs at completion", () => {
  const g = company();
  advance(g, 100);
  const r = launch(g, "road", { start: g.day + 8 });
  const other = launch(g, "chip", { start: g.day + 8 });
  assert.equal(capacity(g), 2);
  assert.match(quotePlan(g, defaultPlan(g, "driver")).error, /slot/);
  assert.match(quotePlan(g, defaultPlan(g, "road")).error, /already/);
  act(g, { kind: "stopPrevention", id: other.id });
  advance(g, 7);
  assert.equal(r.spent, 0);
  advance(g, 1);
  const opening = r.strength;
  assert.ok(r.spent > 0 && opening > 0);
  advance(g, 55);
  assert.ok(r.strength > opening);
  assert.equal(other.spent, 0);
  assert.equal(r.strength, r.peak);
  const spent = r.spent;
  advance(g, 42);
  close(r.strength, r.peak / 2);
  close(r.spent, spent);
  assert.ok(g.journal?.entries.some((e) => e.label.includes("Completed")));
  assert.ok(r.saved > 0);
  close(quotePlan(g, defaultPlan(g, "road")).fatigue, 0.25 + (0.75 * 42) / 364);
  assert.equal(
    quotePlan(g, { ...defaultPlan(g, "road"), start: r.end + 365 }).fatigue,
    1,
  );
});

test("repetition compounds at full price and recovery follows actual rest days", () => {
  const g = company();
  advance(g, 140);
  const first = launch(g, "driver");
  advance(g, 56);
  const p = defaultPlan(g, "driver");
  const q = quotePlan(g, p);
  const fresh = quotePlan({ ...g, prevention: [] }, p);
  close(q.peak, fresh.peak / 4);
  close(q.total, fresh.total);
  assert.ok(q.saved < fresh.saved * 0.3);
  assert.equal(q.recovered, first.end + 365);
  close(quotePlan(g, { ...p, start: p.start + 182 }).fatigue, 0.625);
  close(quotePlan(g, { ...p, start: q.recovered }).fatigue, 1);
  close(quotePlan(g, { ...p, budget: 3, weeks: 16 }).fatigue, 0.25);
  close(quotePlan(g, defaultPlan(g, "road")).fatigue, 1);
  const next = launch(g, "driver");
  advance(g, 56);
  close(next.peak / next.responded, fresh.peak * 0.25);
  close(first.strength, first.peak * 0.5 ** (8 / first.half));
  close(
    quotePlan(g, defaultPlan(g, "driver")).fatigue,
    0.25 * (0.25 + (0.75 * 56) / 364),
  );
});

test("a province followed by national outreach only fatigues the overlapping customers", () => {
  const g = company();
  advance(g, 170);
  const local = launch(g, "road", { area: 0 });
  advance(g, 56);
  const p = defaultPlan(g, "road");
  const q = quotePlan(g, p);
  assert.ok(q.repeated > 0 && q.repeated < q.count);
  close(q.fatigue, 1 - (0.75 * q.repeated) / q.count);
  const national = launch(g, "road");
  advance(g, 7);
  for (const area of [0, 1]) {
    const a = g.book
      .map((i) => g.agents[i])
      .find((a) => a.area === area && a.line === 0 && a.joined <= local.start)!;
    const old = area === 0 ? 1 - local.strength * 0.08 : 1;
    const incremental = 1 - protection(g, a, 0, false).freq / old;
    close(
      incremental,
      (national.strength * 0.08 * (area === 0 ? 0.25 : 1)) / q.fatigue,
    );
  }
});

test("cancelled reservations cause no fatigue and early stops only count delivered outreach", () => {
  const g = company();
  advance(g, 150);
  const r = launch(g, "here");
  const later = { ...defaultPlan(g, "here"), start: r.end + 1 };
  close(quotePlan(g, later).fatigue, 0.25);
  act(g, { kind: "stopPrevention", id: r.id });
  close(quotePlan(g, later).fatigue, 1);
  const next = launch(g, "here");
  advance(g, 7);
  act(g, { kind: "stopPrevention", id: next.id });
  const q = quotePlan(g, defaultPlan(g, "here"));
  close(q.fatigue, 1 - (0.75 * next.strength) / next.peak);
  assert.equal(q.recovered, g.day + 365);
});
test("provincial, object, source and peril filters, grant cap and early cancellation", () => {
  const g = company();
  advance(g, 245);
  const r = launch(g, "double", { source: 0, area: 0, segment: 1, cap: 40 });
  advance(g, 16);
  assert.equal(r.grants, 2);
  const bikes = g.book.map((i) => g.agents[i]).filter((a) => a.line === 2);
  const affected = bikes.filter((a) => protection(g, a, 0, false).freq < 1);
  assert.ok(affected.length > 0 && affected.length < bikes.length);
  assert.ok(
    affected.every(
      (a) =>
        a.area === 0 &&
        a.segment === 1 &&
        g.contracts[a.id].partner === undefined,
    ),
  );
  assert.equal(protection(g, affected[0], 1, false).freq, 1);
  const first = r.strength,
    cost = r.spent;
  act(g, { kind: "stopPrevention", id: r.id });
  advance(g, 7);
  assert.ok(r.strength < first && r.strength > 0);
  close(r.spent, cost);
  const repeat = quotePlan(g, {
    ...defaultPlan(g, "double"),
    source: 0,
    area: 0,
    segment: 1,
    cap: 40,
  });
  for (const a of affected) assert.equal(repeat.members[a.id], undefined);
  const m = timeline(g).at(-1)!;
  assert.equal(campaignCosts(filteredMonth(m, { province: [1] })!), 0);
  assert.ok(campaignCosts(filteredMonth(m, { province: [0] })!) > 0);
});
test("direct spend reconciles with operating costs, scorecard, partner, and closed years", () => {
  const g = company();
  g.offers[0].arrives = 0;
  act(g, { kind: "accept", id: 0 });
  advance(g, 350);
  const r = launch(g, "borrow", { source: 1 });
  advance(g, 15);
  const closed = g.lineHistory[0];
  close(closed.lines[7].prevention, r.spent);
  close(
    statement(g, closed).costs.find((c) => c.label === "Campaigns")!.value,
    r.spent,
  );
  close(
    lineResults(g, closed).reduce((s, l) => s + l.costs, 0),
    closed.costs,
  );
  const yearOne = r.spent;
  advance(g, 41);
  close(g.lines[7].prevention, r.spent - yearOne);
  close(g.impact.current.campaignSpend, r.spent - yearOne);
  assert.ok(g.impact.current.campaignSaved > 0);
  for (const m of timeline(g)) {
    close(
      world.lines.reduce((s, _, l) => s + costs(m, l), 0),
      m.c,
    );
    if (!m.direct) continue;
    const direct = campaignCosts(m);
    close(direct, campaignCosts(m, { partner: [1] }));
    close(
      partnerCosts(m, 0) -
        partnerCosts({ ...m, c: m.c - direct, direct: undefined }, 0),
      direct,
    );
  }
});
test("overlap, fatigue, capacity, research, retention and analytics all influence forecasts or live effects", () => {
  const g = company();
  advance(g, 225);
  const p = { ...defaultPlan(g, "driver"), area: 0 },
    q = quotePlan(g, p);
  for (const id of [
    "grant",
    "memory",
    "outreach",
    "audience",
    "automation",
    "forecast",
    "predict",
  ])
    g.rd.done[id] = 1;
  const boosted = quotePlan(g, p);
  assert.ok(
    boosted.daily < q.daily && boosted.half > q.half && boosted.peak > q.peak,
  );
  assert.equal(
    quotePlan(g, { ...defaultPlan(g, "double"), cap: 2000 }).unit,
    16,
  );
  assert.equal(capacity(g), 3);
  const r = launch(g, "road", { area: 0 });
  launch(g, "here", { area: 1 });
  advance(g, 14);
  assert.ok(Math.abs(r.responded - 1) <= 0.1);
  assert.ok(
    quotePlan(g, { ...p, start: g.day + 1 }).saved <
      quotePlan({ ...g, prevention: [] }, { ...p, start: g.day + 1 }).saved,
  );
  assert.equal(quotePlan(g, { ...defaultPlan(g, "road"), area: 1 }).fatigue, 1);
  assert.ok(
    customerEffect(
      g,
      g.agents.find((a) => a.area === 1)!,
      -1,
      "retention",
    ) > 0,
  );
  assert.equal(
    customerEffect(
      g,
      g.agents.find((a) => a.area === 0)!,
      -1,
      "retention",
    ),
    0,
  );
  act(g, { kind: "staff", team: 3, delta: 1 });
  Object.assign(g.trends[0], describeTrend(0), {
    start: g.day + 45,
    announced: false,
  });
  assert.ok(
    recommendations(g).some(
      (s) => s.reason.includes("Early warning") && s.plan.segment === 1,
    ),
  );
});
test("malformed plans fail without charges, all durations have reproducible save and action replay", () => {
  const g = company();
  advance(g, 155);
  const p = defaultPlan(g, "road");
  for (const extras of [
    { source: 66 },
    { weeks: 7 },
    { cap: -10 },
    { area: 4 },
    { line: 1 },
    { start: g.day },
    { key: "constructor" },
    { budget: 7 },
    { segment: 4 },
  ]) {
    act(g, { kind: "prevent", plan: { ...p, ...extras } });
  }
  assert.deepEqual(g.prevention, []);
  for (const weeks of durations)
    assert.equal(quotePlan(g, { ...p, weeks }).error, "");
  const logs = [
    { day: 0, kind: "decision", action: { kind: "office" as const, city: 0 } },
    {
      day: 0,
      kind: "decision",
      action: {
        kind: "product" as const,
        line: 0,
        value: standard(defaults, 0),
      },
    },
    {
      day: 155,
      kind: "decision",
      action: { kind: "prevent" as const, plan: p },
    },
  ];
  const run = { seed: 23, day: 175, logs };
  const live = replay(run),
    restored = JSON.parse(JSON.stringify(live)) as Game;
  advance(restored, 80);
  const played = replay({ ...run, day: 255 });
  assert.ok(
    restored.prevention[0].strength > 0 && restored.prevention[0].finished,
  );
  assert.deepEqual(played.prevention, restored.prevention);
  close(played.cash, restored.cash);
});
