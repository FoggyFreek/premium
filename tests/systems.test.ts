import test from "node:test";
import assert from "node:assert/strict";
import { fileLoss } from "../src/engine/claims";
import { replay, type Playtest } from "../src/engine/replay";
import LZ from "lz-string";
import { deserializeGame, serializeGame } from "../src/stores/save";
import {
  claimDetection,
  inHouseReserve,
  create,
  standard,
  world,
  type Game,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { act } from "../src/engine/actions";
import { blank } from "../src/engine/analytics";
import {
  ARCHITECTURE,
  FRAUD,
  POLICY,
  WAREHOUSE,
  attrition,
  disrupt,
  disruptionRisk,
  intakeDown,
  fraudDown,
  dataDown,
  efficiency,
  focusReady,
  gains,
  ictTeam,
  loadOf,
  performanceOf,
  projects,
  quarterOf,
  satisfaction,
  successChance,
  projectById,
} from "../src/engine/systems";

test("research details describe every configured project effect", () => {
  const g = create(42);
  for (const project of projects) {
    const lines = gains(g, project);
    assert.equal(lines.length, Object.keys(project.effects).length + (project.unlocks ? 3 : 2), project.id);
    for (const line of lines) assert.ok(line?.trim(), project.id);
  }
});

function company(seed = 42, developers = 2) {
  const g = create(seed);
  g.p.turnover = 0;
  act(g, { kind: "office", city: 0 });
  for (const team of [0, 1, 2, 3, 5])
    act(g, { kind: "staff", team, delta: 2 });
  act(g, { kind: "staff", team: ictTeam, delta: developers });
  return g;
}
const advance = (g: Game, days: number) => {
  for (let i = 0; i < days; i++) tick(g);
};
const sell = (g: Game) =>
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );

test("the project graph is complete, acyclic and reachable", () => {
  const done = new Set<string>();
  for (let round = 0; round < projects.length; round++)
    for (const x of projects) {
      for (const id of x.requires) {
        const from = projectById(id);
        assert.ok(from, x.id + " needs unknown " + id);
        if (from.system === x.system) assert.ok(from.col < x.col, x.id);
      }
      if (x.requires.every((id) => done.has(id))) done.add(x.id);
    }
  assert.equal(done.size, projects.length);
  // No two projects share a place in a lane.
  const places = projects.map((x) => [x.system, x.col, x.row].join());
  assert.equal(new Set(places).size, places.length);
});

test("quarters follow the 365-day year", () => {
  assert.equal(quarterOf(0), 0);
  assert.equal(quarterOf(1), 0);
  assert.equal(quarterOf(365), 3);
  assert.equal(quarterOf(366), 4);
  const starts = Array.from({ length: 730 }, (_, i) => i + 1).filter(
    (d) => quarterOf(d) !== quarterOf(d - 1),
  );
  assert.equal(starts.length, 7);
});

test("success depends on team size, skill, experts and debt", () => {
  const g = company(),
    x = projectById("rules")!,
    base = successChance(g, x, 1);
  assert.ok(successChance(g, x, 0.5) > base, "spare time helps");
  assert.ok(successChance(g, x, 1.3) < base - 0.2, "overbooking hurts");
  g.teams[ictTeam].skill = 2;
  assert.ok(successChance(g, x, 1) < base);
  g.teams[ictTeam].skill = 4;
  const experts = g.teams[2].count;
  g.teams[2].count = 0;
  assert.ok(successChance(g, x, 1) < base, "no fraud team");
  g.teams[2].count = experts;
  g.rd.systems[FRAUD].debt = 90;
  assert.ok(successChance(g, x, 1) < base, "debt");
});

test("neglect builds technical debt and raises the disruption risk; maintenance pays it off", () => {
  const stale = company(5, 0),
    kept = company(5, 3);
  const before = stale.rd.systems.map((_, i) => disruptionRisk(stale, i));
  for (const g of [stale, kept])
    while (g.day < 4 * 365) {
      tick(g);
      g.cash = 5e6;
    }
  stale.rd.systems.forEach((s, i) => {
    assert.ok(s.debt > 60, "debt " + s.debt);
    assert.ok(disruptionRisk(stale, i) > before[i] + 0.15);
    assert.ok(kept.rd.systems[i].debt < 10);
  });
  assert.ok(satisfaction(stale) < satisfaction(kept));
  assert.ok(attrition(stale) > 1);
});

test("more data needs better systems to keep their speed", () => {
  const g = company();
  assert.equal(performanceOf(g, POLICY), 1);
  const claims = efficiency(g, 1);
  g.rd.records = 12 * g.p.rdVolume;
  assert.ok(loadOf(g, POLICY) > 1);
  assert.ok(performanceOf(g, POLICY) < 1);
  assert.ok(efficiency(g, 1) < claims);
  g.rd.systems[POLICY].quality = 100;
  assert.equal(performanceOf(g, POLICY), 1);
});

test("an intake disruption stops new customers but not renewals", () => {
  const g = company(3);
  sell(g);
  g.p.rdIncident = -1;
  disrupt(g, POLICY, "intake");
  g.rd.systems[POLICY].outage!.end = 60;
  advance(g, 50);
  assert.equal(g.policies, 0);
  advance(g, 30);
  assert.equal(g.rd.systems[POLICY].outage, null);
  assert.ok(g.policies > 0);
});

test("fraud, claims and data disruptions hit their own department", () => {
  const g = company(3);
  disrupt(g, FRAUD);
  assert.equal(claimDetection(g), 0);
  g.rd.systems[FRAUD].outage = null;
  assert.ok(claimDetection(g) > 0);
  const speed = efficiency(g, 1),
    clerks = efficiency(g, 5);
  disrupt(g, POLICY, "claims");
  assert.ok(efficiency(g, 1) < 0.4 * speed);
  g.rd.systems[POLICY].outage = null;
  disrupt(g, ARCHITECTURE, "workplace");
  assert.ok(efficiency(g, 5) < 0.7 * clerks);
  disrupt(g, WAREHOUSE);
  act(g, { kind: "study", focus: blank(0), metric: "loss", from: 0, to: 0 });
  assert.equal(g.studies.length, 0);
});

test("a data breach costs money and trust, and specialists shorten a disruption once", () => {
  const g = company(9);
  sell(g);
  g.p.rdIncident = -1;
  advance(g, 200);
  const rep = g.rep,
    complaints = g.complaints,
    cash = g.cash;
  disrupt(g, ARCHITECTURE, "breach");
  assert.ok(g.rep < rep && g.complaints > complaints && g.cash < cash);
  assert.ok(g.y.items.breaches > 25000);
  assert.ok(g.book.some((id) => g.agents[id].service === g.p.breachTrust));
  const o = g.rd.systems[ARCHITECTURE].outage!,
    left = o.end - g.day;
  assert.equal(o.impact?.reputation, g.rep - rep);
  assert.equal(o.impact?.cost, g.y.items.breaches);
  assert.equal(o.impact?.customers, (g.y.items.breaches - 25000) / g.p.breachCost);
  act(g, { kind: "hotfix", system: ARCHITECTURE });
  assert.equal(o.end - g.day, Math.ceil(left / 2));
  const end = o.end;
  act(g, { kind: "hotfix", system: ARCHITECTURE });
  assert.equal(o.end, end);
  assert.equal(g.y.items.specialists, g.p.rdHelp);
});

test("the data room opens in steps", () => {
  const g = company();
  assert.ok(focusReady(g, blank(0)));
  assert.ok(focusReady(g, { ...blank(0), area: 1 }));
  const peril = { ...blank(0), peril: 1 },
    age = { ...blank(0), age: 1 };
  const targeted = { ...peril, segment: 1 };
  assert.ok(focusReady(g, peril) && !focusReady(g, targeted) && !focusReady(g, age));
  g.rd.done.mart = 1;
  assert.ok(focusReady(g, targeted) && !focusReady(g, age));
  g.rd.done.segments = 1;
  assert.ok(focusReady(g, age));
});

test("ransomware queues even instant claims, preserves reserves and resumes after recovery", () => {
  const g = company(36489);
  sell(g);
  advance(g, 140);
  g.rd.done.instant = g.day;
  g.p.instant = 1e9;
  const before = g.rep;
  disrupt(g, ARCHITECTURE, "ransomware");
  const outage = g.rd.systems[ARCHITECTURE].outage!;
  assert.ok(outage.end - g.day >= 14 && outage.end - g.day <= 35);
  assert.ok(g.rep < before && g.y.items.breaches > 0);
  assert.ok(intakeDown(g) && dataDown(g) && fraudDown(g));
  const a = g.agents[g.book[0]];
  const reserve = inHouseReserve(g);
  fileLoss(g, a, 0, 3, 1, false);
  const q = g.queue.at(-1)!;
  assert.equal(inHouseReserve(g), reserve + q.amount);
  act(g, { kind: "claim", id: q.id, choice: "Pay" });
  assert.ok(g.queue.includes(q));
  const worked = g.rd.worked;
  const raw = serializeGame(g);
  const saved = deserializeGame(raw);
  const compressed = deserializeGame("lz:" + LZ.compressToUTF16(raw));
  for (const run of [g, saved, compressed]) {
    assert.deepEqual(run.rd.systems[ARCHITECTURE].outage?.impact, outage.impact);
    advance(run, outage.end - run.day - 1);
    assert.ok(run.queue.some((c) => c.id === q.id));
    assert.equal(run.rd.worked, worked);
    assert.ok(run.y.items.followUp > 0);
    tick(run);
    assert.ok(!intakeDown(run) && !dataDown(run) && !fraudDown(run));
    assert.ok(run.rd.worked > worked);
    advance(run, 10);
    assert.ok(!run.queue.some((c) => c.id === q.id));
    assert.equal(run.cash, g.cash);
  }
});

test("breach restores claims and intake before data and fraud systems", () => {
  const g = company(36975);
  sell(g);
  advance(g, 90);
  disrupt(g, ARCHITECTURE, "breach");
  const o = g.rd.systems[ARCHITECTURE].outage!;
  assert.ok(intakeDown(g) && dataDown(g) && fraudDown(g));
  advance(g, Math.ceil((o.end - o.start) / 2));
  assert.ok(!intakeDown(g) && dataDown(g) && fraudDown(g));
  advance(g, o.end - g.day);
  assert.ok(!dataDown(g) && !fraudDown(g));
});

test("network failure degrades capacity but keeps claims and quotes open", () => {
  const g = company();
  const speed = efficiency(g, 1);
  const rep = g.rep;
  disrupt(g, ARCHITECTURE, "workplace");
  const days = g.rd.systems[ARCHITECTURE].outage!.end - g.day;
  assert.ok(days >= 3 && days <= 10);
  assert.equal(g.rep, rep - 1);
  assert.ok(!intakeDown(g) && !dataDown(g) && !fraudDown(g));
  assert.ok(efficiency(g, 1) > 0 && efficiency(g, 1) <= speed / 2);
});

test("seeded cyber incidents replay across a year boundary", () => {
  const g = create(36489);
  const logs: Playtest["logs"] = [
    { day: 0, kind: "decision", action: { kind: "office", city: 1 } },
    { day: 0, kind: "decision", action: { kind: "staff", team: 0, delta: 1 } },
    ...world.lines.map((_, line) => ({
      day: 0, kind: "decision",
      action: { kind: "product" as const, line, value: standard(g.p, line) },
    })),
    { day: 0, kind: "decision", action: { kind: "staff", team: 1, delta: 4 } },
  ];
  for (const entry of logs) act(g, entry.action!);
  advance(g, 1100);
  assert.ok(g.rd.disruptions.some((d) => d.kind === "ransomware"));
  const copy = replay({ seed: g.seed, day: g.day, logs });
  assert.deepEqual(copy.rd.disruptions, g.rd.disruptions);
  assert.equal(copy.cash, g.cash);
  assert.equal(inHouseReserve(copy), inHouseReserve(g));
});

test("staff productivity and ICT delivery use separate base rates", () => {
  const g = create(42);
  assert.deepEqual(
    g.teams.map((_, i) => efficiency(g, i)),
    [1.2, 1, 1.2, 1, 1.2, 1.2, 1.2, 1.2, 1, 1],
  );
  assert.equal(g.p.rdWeeks, 4);
});
