import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { create, type Game } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { paperDue } from "../src/engine/marketNews";
import { tick } from "../src/engine/tick";
import { replay, type Playtest } from "../src/engine/replay";
import { deserializeGame, serializeGame } from "../src/stores/save";
import {
  chain,
  develop,
  developmentSchedule,
  ictTeam,
  safeSprintCapacity,
  sprintWorkload,
  weeksPerDay,
  disrupt,
  ARCHITECTURE,
  maintainedSystem,
  onMaintenance,
  upkeep,
} from "../src/engine/systems";

function company() {
  const g = create(42);
  act(g, { kind: "office", city: 0 });
  g.teams[ictTeam].count = 5;
  g.teams[ictTeam].skill = 3;
  act(g, { kind: "sprintCapacity", value: 100 });
  g.p.rdSuccess = 5;
  return g;
}
function queue(g: Game, ...projects: string[]) {
  act(g, { kind: "backlog", projects });
}
function work(g: Game, days = 1) {
  for (let i = 0; i < days; i++) {
    g.day++;
    develop(g);
  }
}

test("dependency chains can be reordered before payment, never ahead of prerequisites", () => {
  const g = company(),
    cash = g.cash;
  const ids = chain(g, "instant");
  assert.deepEqual(ids, [
    "tickets",
    "claimsapp",
    "coverage",
    "rules",
    "databank",
    "sanctions",
    "instant",
  ]);
  queue(g, ...ids);
  for (const bad of [
    ["instant"],
    ["tickets", "claimsapp", "rules", "databank", "instant"],
    ["rules", "rules"],
    ["bogus"],
    ["databank", "rules"],
  ]) {
    queue(g, ...bad);
    assert.deepEqual(g.rd.backlog, ids);
  }
  queue(g, "rules", "tickets", "databank");
  assert.equal(g.cash, cash);
  const before = JSON.stringify(g.rd);
  assert.deepEqual(
    developmentSchedule(g).map((r) => r.days),
    [28, 56, 111],
  );
  assert.equal(JSON.stringify(g.rd), before);
  work(g);
  assert.equal(g.cash, cash - 50000);
  assert.equal(g.rd.active?.id, "rules");
  queue(g, "rules");
  assert.deepEqual(g.rd.backlog, ["tickets", "databank"]);
  queue(g, "databank");
  g.teams[ictTeam].count = 10;
  assert.equal(developmentSchedule(g)[0].days, 14);
  work(g, 14);
  assert.equal(g.rd.done.rules, 15);
  assert.equal(g.y.items.projects, 50000);
  work(g);
  assert.equal(g.rd.active?.id, "databank");
  assert.equal(g.y.items.projects, 150000);
});

test("a failed check adds one bounded delay, persisted across a quarter, without a second fee or draw", () => {
  const g = company();
  g.p.rdSuccess = -1;
  g.day = 60;
  queue(g, "rules", "databank");
  work(g, 28);
  assert.equal(g.rd.active?.delay, 7);
  assert.equal(paperDue(g), false);
  assert.equal(g.rd.done.rules, undefined);
  assert.equal(developmentSchedule(g)[0].days, 7);
  const raw = serializeGame(g),
    rng = g.rd.rng;
  for (const run of [
    g,
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ]) {
    work(run, 6);
    assert.equal(run.rd.done.rules, undefined);
    work(run);
    assert.equal(run.rd.done.rules, 95);
    assert.equal(paperDue(run), true);
    assert.equal(run.rd.rng, rng);
    assert.equal(run.y.items.projects, 50000);
    assert.deepEqual(run.rd.backlog, ["databank"]);
  }
});

test("cash, missing staff and cyber outages hold work without losing progress or charging early", () => {
  const g = company();
  g.cash = 40000;
  queue(g, "rules", "mfa");
  work(g, 4);
  assert.equal(g.cash, 40000);
  queue(g, "mfa", "rules");
  g.teams[ictTeam].count = 0;
  work(g);
  assert.equal(g.rd.active, null);
  g.teams[ictTeam].count = 5;
  work(g);
  const active = structuredClone(g.rd.active);
  disrupt(g, ARCHITECTURE, "ransomware");
  const lost = g.rd.systems[ARCHITECTURE].outage!.end - g.day - 1;
  assert.equal(developmentSchedule(g)[0].days, 27 + lost);
  work(g, lost);
  assert.deepEqual(g.rd.active, active);
  work(g);
  assert.notDeepEqual(g.rd.active, active);
  assert.equal(g.y.items.projects, 30000);
});

test("maintenance sprints are targeted, repeatable and carry no upkeep", () => {
  const g = company();
  g.rd.systems[1].debt = 48;
  queue(g, "refactor1", "refactor1");
  assert.equal(g.rd.backlog.length, 0);
  queue(g, "refactor1");
  work(g, 23);
  assert.equal(g.rd.systems[1].debt, 18);
  assert.equal(g.rd.systems[1].quality, 23);
  assert.equal(upkeep(g), 0);
  queue(g, "refactor1");
  work(g);
  assert.equal(g.y.items.projects, 50000);
});

test("an empty backlog puts the team on maintenance until work is queued", () => {
  const g = company();
  g.rd.systems.forEach((s, i) => (s.debt = [30, 10, 40, 10][i]));
  const before = JSON.stringify(g);
  assert.equal(onMaintenance(g), true);
  assert.equal(maintainedSystem(g), 2);
  assert.equal(JSON.stringify(g), before);
  work(g, 7);
  assert.ok(g.rd.systems[2].debt < 40);
  assert.ok(g.rd.systems[0].debt > 30, "one system at a time");
  g.rd.systems.forEach((s) => (s.debt = 0));
  g.rd.maintenance = undefined;
  assert.equal(maintainedSystem(g), -1);
  g.rd.systems[3].debt = 50;

  // Too little cash for the next item leaves the team on maintenance.
  const cash = g.cash;
  queue(g, "refactor1");
  assert.equal(onMaintenance(g), false);
  assert.equal(maintainedSystem(g), -1);
  g.cash = 0;
  assert.equal(maintainedSystem(g), 3);
  g.cash = cash;
  work(g);
  assert.equal(g.rd.active?.id, "refactor1");
  assert.equal(onMaintenance(g), false);
  assert.equal(maintainedSystem(g), 1);
  work(g, 40);
  assert.equal(g.rd.active, null);
  assert.equal(onMaintenance(g), true);
  queue(g, "rules");
  work(g);
  assert.equal(maintainedSystem(g), -1, "a project is not maintenance");
  g.rd.active = null;
  g.teams[ictTeam].count = 0;
  assert.equal(onMaintenance(g), false);
  assert.equal(maintainedSystem(g), -1);
});

test("routine maintenance stays on a system for 14 days or until its debt is gone", () => {
  const g = company();
  g.rd.systems.forEach((s) => (s.debt = 40));
  const days: number[] = [];
  for (let day = 0; day < 42; day++) {
    days.push(maintainedSystem(g));
    if (day === 5) {
      const saved = deserializeGame(serializeGame(g));
      assert.deepEqual(saved.rd.maintenance, { system: 0, days: 5 });
    }
    const before = g.rd.systems.map((s) => s.debt);
    work(g);
    assert.deepEqual(
      g.rd.systems.flatMap((s, i) => (s.debt < before[i] ? [i] : [])),
      [days[day]],
      "the screen names the system that improves",
    );
  }
  for (const start of [0, 14, 28])
    assert.equal(new Set(days.slice(start, start + 14)).size, 1);
  assert.equal(new Set(days).size, 3);

  // A clean system frees the team early.
  const now = maintainedSystem(g);
  g.rd.systems[now].debt = 0.1;
  work(g);
  assert.notEqual(maintainedSystem(g), now);
  // A project interrupts maintenance and the choice starts fresh afterwards.
  work(g, 3);
  queue(g, "refactor1");
  work(g);
  assert.equal(g.rd.maintenance, undefined);
});

test("delivery news lists actual gains, feature access and newly ready projects only", () => {
  const g = company();
  g.rd.systems[3].debt = 4;
  g.rd.systems[3].quality = 99;
  queue(g, "mart");
  work(g, 28);
  assert.match(g.news[0], /Claims data mart delivered/);
  assert.match(g.news[0], /Data room.*object type and peril/);
  assert.match(g.news[0], /\+1 quality · −4 debt/);
  assert.match(g.news[0], /Unlocked Historical archive, Campaign analytics/);
  assert.doesNotMatch(g.news[0], /AI fraud analysis/);
  assert.equal(g.newsArchive.at(-1)?.headline, g.news[0]);
  const restored = deserializeGame(serializeGame(g));
  assert.equal(paperDue(restored), true);
  restored.marketNews.readDay = restored.day;
  assert.equal(paperDue(deserializeGame(serializeGame(restored))), false);
  assert.equal(
    g.newsArchive.filter((n) => n.headline.includes("delivered")).length,
    1,
  );
});

test("sprint capacity scales active work and workload for new and experienced developers", () => {
  for (const onboarding of [0, 1]) {
    const run = (value: number) => {
      const g = company();
      g.teams[ictTeam].onboarding = Array(5).fill(onboarding);
      queue(g, "rules");
      tick(g);
      const before = g.rd.active!.work;
      act(g, { kind: "sprintCapacity", value });
      tick(g);
      return { g, progress: g.rd.active!.work - before };
    };
    const full = run(100),
      half = run(50);
    assert.ok(full.progress > 0);
    assert.ok(Math.abs(full.progress - 2 * half.progress) < 1e-10);
    assert.equal(full.g.teams[ictTeam].load, 2 * half.g.teams[ictTeam].load);
    assert.equal(full.g.cash, half.g.cash);
    assert.ok(
      developmentSchedule(half.g)[0].days > developmentSchedule(full.g)[0].days,
    );
  }
});

test("the first developer hires start at Safe unless the player already set a pace", () => {
  for (const city of [0, 1, 2, 3]) {
    const g = create(42);
    act(g, { kind: "office", city });
    act(g, { kind: "staff", team: ictTeam, delta: 2 });
    assert.equal(g.rd.sprintCapacity, safeSprintCapacity(g));
    assert.ok(sprintWorkload(g) <= g.p.load);
  }
  const g = create(42);
  act(g, { kind: "office", city: 3 });
  act(g, { kind: "sprintCapacity", value: 110 });
  act(g, { kind: "staff", team: ictTeam, delta: 1 });
  assert.equal(g.rd.sprintCapacity, 110);
});

test("the safe marker moves with recovery without changing the slider", () => {
  const g = company();
  const t = g.teams[ictTeam];
  t.onboarding = Array(t.count).fill(1);
  queue(g, "tickets");
  assert.equal(safeSprintCapacity(g), 75);
  assert.ok(sprintWorkload(g) > 1);
  t.onboarding.fill(0);
  t.sick = 0.26;
  t.over = 28;
  assert.equal(safeSprintCapacity(g), 74);
  act(g, { kind: "sprintCapacity", value: 74 });
  assert.ok(Math.abs(sprintWorkload(g) - 0.85) < 1e-10);
  const rate = weeksPerDay(g);
  for (let day = 0; day < 14; day++) {
    tick(g);
    assert.ok(t.load < g.p.load);
  }
  assert.ok(t.sick < 0.26);
  assert.ok(safeSprintCapacity(g)! > 74);
  assert.ok(weeksPerDay(g) > rate);
  assert.equal(g.rd.sprintCapacity, 74);
});

test("overtime advances delivery and sustained overload raises sick leave", () => {
  const g = company();
  g.p.turnover = 0;
  const t = g.teams[ictTeam];
  t.count = 2;
  queue(g, "tickets");
  const baseline = developmentSchedule(g)[0].days;
  act(g, { kind: "sprintCapacity", value: 150 });
  assert.ok(developmentSchedule(g)[0].days < baseline);
  for (let i = 0; i < 21; i++) tick(g);
  assert.ok(t.load > 1);
  assert.ok(t.over > g.p.weeks * 7);
  assert.ok(t.sick > 0);
  act(g, { kind: "sprintCapacity", value: safeSprintCapacity(g)! });
  tick(g);
  assert.equal(t.over, 0);
});

test("manual sprint pace trades delivery speed for exposure to overload", () => {
  function run(seed: number, staff: number, days: number, value?: number) {
    const g = create(seed);
    if (seed === 42) g.p.turnover = 0;
    act(g, { kind: "office", city: 3 });
    act(g, { kind: "staff", team: ictTeam, delta: staff });
    queue(g, ...chain(g, "instant"));
    if (value !== undefined) act(g, { kind: "sprintCapacity", value });
    for (let i = 0; i < days; i++) tick(g);
    return g;
  }
  const results = [undefined, 100, 150].map((value) => run(42, 1, 240, value));
  assert.equal(results[0].rd.sprintCapacity, 75);
  assert.deepEqual(
    results.map((g) => g.rd.done.tickets),
    [202, 198, 116],
  );
  assert.deepEqual(
    results.map((g) => Math.round(g.teams[ictTeam].sick * 100)),
    [0, 56, 56],
  );
  assert.equal(run(40, 2, 60, 75).resignations.length, 0);
  const overtime = run(40, 2, 60, 150);
  assert.equal(overtime.resignations[0].team, ictTeam);
  assert.equal(overtime.resignations[0].day, 14);
});

test("sprint settings survive saves", () => {
  const g = company();
  act(g, { kind: "sprintCapacity", value: 130 });
  for (const value of [0, 9, 151, 42.5, NaN])
    act(g, { kind: "sprintCapacity", value });
  const raw = serializeGame(g);
  for (const save of [raw, "lz:" + LZ.compressToUTF16(raw)]) {
    const restored = deserializeGame(save);
    assert.equal(restored.rd.sprintCapacity, 130);
  }
});

test("a backlog and its edits replay across year end", () => {
  const g = company();
  const logs: Playtest["logs"] = [
    { day: 0, kind: "decision", action: { kind: "office", city: 0 } },
    {
      day: 0,
      kind: "decision",
      action: { kind: "staff", team: ictTeam, delta: 3 },
    },
    {
      day: 350,
      kind: "decision",
      action: { kind: "backlog", projects: ["tickets", "rules", "mfa"] },
    },
    {
      day: 355,
      kind: "decision",
      action: { kind: "sprintCapacity", value: 75 },
    },
    {
      day: 360,
      kind: "decision",
      action: { kind: "backlog", projects: ["mfa", "rules"] },
    },
  ];
  const live = create(g.seed);
  for (const entry of logs) {
    while (live.day < entry.day) tick(live);
    act(live, entry.action!);
  }
  while (live.day < 450) tick(live);
  const copy = replay({ seed: g.seed, logs, day: 450 });
  assert.deepEqual(copy.rd, live.rd);
  assert.equal(copy.cash, live.cash);
  assert.ok(live.rd.done.tickets > 365);
});
