import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { fileLoss } from "../src/engine/claims";
import { intakeCost } from "../src/engine/processing";
import { logDecision } from "../src/engine/journal";
import {
  create,
  defaults,
  standard,
  type Action,
  type Game,
} from "../src/engine/model";
import { replay, type Playtest } from "../src/engine/replay";
import {
  claimsWork,
  recordStp,
  stpActivity,
  stpSavings,
} from "../src/engine/stp";
import {
  chain,
  disrupt,
  FRAUD,
  gains,
  ictTeam,
  projectById,
  stpKeys,
  stpLimit,
} from "../src/engine/systems";
import { tick } from "../src/engine/tick";
import { setLanguage, translator } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";

const travel = 3;
const limit = (line: number, value: number): Action => ({
  kind: "rule",
  key: stpKeys[line],
  value,
});
function company() {
  const g = create(42, { ...defaults, samples: 500, sigma: 0 });
  act(g, { kind: "office", city: 0 });
  g.day = 10;
  for (const line of [0, travel]) {
    const a = g.agents.find((p) => p.line === line)!;
    a.count = 1;
    a.owner = 0;
    g.contracts[a.id] = standard(g.p, line);
  }
  return g;
}

function report(g: Game, amount: number, line = travel, rng = 2) {
  const a = g.agents.find((p) => p.line === line)!;
  const gross = amount + g.contracts[a.id].excess;
  g.rng = rng;
  fileLoss(
    g,
    a,
    0,
    gross / (g.p["sev" + line] * a.local.severity[0] * a.value),
    1,
    false,
  );
  return a;
}

test("STP is gated by delivery and validates each product's whole-euro limit", () => {
  const g = company();
  g.rd.done.stp = g.day;
  act(g, limit(travel, 100));
  assert.equal(stpLimit(g, travel), 0);
  report(g, 50);
  assert.equal(g.queue.length, 1);
  g.rd.done.instant = g.day;
  assert.equal(stpLimit(g, travel), 750);
  act(g, limit(travel, 1500));
  for (const n of [-1, 0.5, 3001, NaN, Infinity]) act(g, limit(travel, n));
  act(g, { kind: "rule", key: "stp8", value: 1 });
  assert.equal(g.rules.stp8, undefined);
  assert.equal(stpLimit(g, travel), 1500);
  assert.equal(stpLimit(g, 0), 750);
  act(g, limit(travel, 3000));
  act(g, limit(travel, 3001));
  assert.equal(stpLimit(g, travel), 3000);
});

test("only new low-risk claims within the net limit settle, releasing their reserve once", () => {
  const g = company();
  report(g, 100);
  g.rd.done.instant = g.day;
  act(g, limit(0, 100));
  act(g, limit(travel, 500));
  const cash = g.cash;
  const a = report(g, 500);
  assert.equal(g.recent[0].instant, true);
  assert.equal(g.recent[0].paid, 500);
  assert.equal(g.cash, cash - intakeCost(g, travel) - 500);
  assert.equal(g.y.items.claimIntake, 2 * intakeCost(g, travel));
  assert.equal(a.ytdReserve, 100);
  assert.equal(g.lines[travel].reserveChange, 100);
  assert.equal(g.impact.current.settled, 1);
  report(g, 501);
  report(g, 200, 0);
  report(g, 300, travel, 8);
  assert.equal(g.queue.at(-1)!.score, 50);
  assert.deepEqual(
    g.queue.map((q) => q.amount),
    [100, 501, 200, 300],
  );
  assert.equal(g.y.reserveChange, 1101);
  assert.equal(g.y.claims, 500);
});

test("STP respects explicit opt-outs, fraud outages and partner authority", () => {
  const g = company();
  g.rd.done.instant = g.day;
  report(g, 100);
  assert.equal(g.recent.length, 1);
  act(g, limit(0, 0));
  report(g, 100, 0);
  const a = report(g, 100);
  assert.equal(g.recent.length, 2);
  Object.assign(g.contracts[a.id], { partner: 0, settles: true });
  report(g, 100);
  assert.equal(g.partnerQueue.length, 1);
  g.contracts[a.id] = standard(g.p, travel);
  disrupt(g, FRAUD, "fraud");
  report(g, 100);
  assert.equal(g.recent.length, 2);
  assert.equal(g.queue.length, 2);
  assert.deepEqual(stpActivity(g), { reported: 4, automated: 2, share: 0.5 });
});

test("STP counts actual arrivals across year-end, beyond the recent decisions list, and expires idle days", () => {
  const g = company();
  report(g, 100);
  assert.equal(stpActivity(g).reported, 0);
  g.rd.done.instant = g.day = 360;
  for (let i = 0; i < 100; i++) report(g, 100);
  assert.equal(g.recent.length, 80);
  g.day = 366;
  act(g, limit(travel, 0));
  report(g, 100);
  assert.deepEqual(stpActivity(g), {
    reported: 101,
    automated: 100,
    share: 100 / 101,
  });
  const raw = serializeGame(g);
  for (const run of [
    g,
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ]) {
    run.day = 449;
    assert.equal(stpActivity(run).reported, 101);
    run.day++;
    assert.deepEqual(stpActivity(run), { reported: 1, automated: 0, share: 0 });
    run.day = 456;
    assert.equal(stpActivity(run).reported, 0);
    recordStp(run, true);
    assert.equal(run.rd.stpHistory!.length, 1);
  }
});

test("automation lowers daily handler load without reducing backlog pressure or payroll", () => {
  const g = company();
  g.rd.done.instant = g.day;
  g.exposure = 1500;
  g.delegated[1] = 500;
  act(g, { kind: "staff", team: 1, delta: 1 });
  const control = deserializeGame(serializeGame(g));
  recordStp(g, true);
  recordStp(g, false);
  assert.equal(claimsWork(g).manual, (1000 * 1.35) / 365 / g.p.capacity / 2);
  tick(g);
  tick(control);
  assert.equal(g.teams[1].load, control.teams[1].load / 2);
  assert.equal(g.y.items.salary1, control.y.items.salary1);
  assert.equal(g.teams[1].count, 1);
  for (const run of [g, control]) {
    act(run, limit(travel, 0));
    for (let i = 0; i < 40; i++) report(run, 100);
  }
  const work = claimsWork(g),
    other = claimsWork(control);
  assert.ok(work.load > work.manual);
  assert.ok(
    Math.abs(work.load - work.manual - (other.load - other.manual)) < 1e-10,
  );
});

test("payback compares whole hires at normal output, excludes delegated exposure and is read-only", () => {
  const g = company();
  g.rd.done.instant = g.day;
  g.teams[1].skill = 3;
  g.exposure = 1200;
  g.delegated[1] = 400;
  assert.equal(stpSavings(g).project.years, null);
  recordStp(g, true);
  recordStp(g, false);
  const before = serializeGame(g);
  const s = stpSavings(g);
  assert.equal(serializeGame(g), before);
  assert.equal(s.freed, (800 * 1.35) / 365 / g.p.capacity / 2);
  assert.deepEqual([s.beforePath, s.before, s.after], [2, 2, 1]);
  assert.deepEqual(s.project, {
    cost: 210000,
    maintenance: 10500,
    payroll: 55000,
    net: 44500,
    years: 210000 / 44500,
  });
  assert.equal(s.path.cost, 655000);
  assert.equal(s.path.years, 655000 / 22250);
  // With 85% of one handler's output left, there is too little headroom
  // to treat the second position as a sustainable saving.
  g.exposure = 400 + (1.7 * 365 * g.p.capacity) / 1.35;
  assert.equal(stpSavings(g).after, 2);
  g.exposure = 1200;
  g.p.maintenance = 0.1;
  assert.equal(stpSavings(g).path.years, null);
  g.exposure = 500;
  assert.equal(stpSavings(g).project.payroll, 0);
  g.exposure = 400;
  assert.equal(stpSavings(g).freed, 0);
});

test("full path counts prerequisites once and keeps unrelated upgrades in the baseline", () => {
  const g = company();
  for (const id of chain(g, "instant")) g.rd.done[id] = 0;
  g.teams[1].skill = 3;
  g.exposure = 950;
  recordStp(g, true);
  recordStp(g, false);
  const s = stpSavings(g);
  assert.deepEqual([s.beforePath, s.before, s.after], [3, 2, 1]);
  assert.equal(s.project.payroll, 55000);
  assert.deepEqual(s.path, {
    cost: 655000,
    maintenance: 32750,
    payroll: 110000,
    net: 77250,
    years: 655000 / 77250,
  });
  g.rd.done.core = g.day;
  const core = stpSavings(g);
  assert.deepEqual([core.beforePath, core.before, core.after], [2, 2, 1]);
  assert.equal(core.path.years, 655000 / 22250);
});

test("STP limits and decisions replay through delivery, plain and compressed saves", () => {
  for (const seed of [42, 173]) {
    const g = create(seed);
    const logs: Playtest["logs"] = [];
    function decide(action: Action) {
      logs.push({ day: g.day, kind: "decision", action });
      act(g, action);
    }
    decide({ kind: "office", city: 0 });
    decide({ kind: "staff", team: ictTeam, delta: 5 });
    decide({ kind: "sprintCapacity", value: 100 });
    decide({ kind: "staff", team: 0, delta: 2 });
    decide({ kind: "staff", team: 1, delta: 3 });
    decide({ kind: "product", line: travel, value: standard(g.p, travel) });
    decide({ kind: "backlog", projects: chain(g, "instant") });
    while (!g.rd.done.instant && g.day < 600 && !g.ending) tick(g);
    assert.ok(g.rd.done.instant);
    assert.ok(g.rd.done.coverage < g.rd.done.instant);
    assert.ok(g.rd.done.sanctions < g.rd.done.instant);
    decide(limit(travel, 1200));
    const end = g.day + 60;
    const raw = serializeGame(g);
    for (const run of [
      g,
      deserializeGame(raw),
      deserializeGame("lz:" + LZ.compressToUTF16(raw)),
    ]) {
      while (run.day < end && !run.ending) tick(run);
      assert.equal(run.day, end);
      assert.ok(run.recent.some((q) => q.instant));
      assert.equal(serializeGame(run), serializeGame(g));
    }
    assert.equal(
      serializeGame(replay({ seed, logs, day: g.day })),
      serializeGame(g),
    );
  }
});

test("the Dutch journal and project preview explain the STP limit", (t) => {
  t.after(() => setLanguage("en"));
  const g = company();
  logDecision(g, limit(travel, 1500));
  setLanguage("nl");
  assert.equal(
    translator("research")(gains(g, projectById("instant")!)[0]),
    "Claims met een laag risico tot en met €750 worden standaard dezelfde dag betaald",
  );
  assert.equal(
    translator("company")(g.journal!.entries[0].label),
    "Reis · STP-limiet €1.500",
  );
});

test("staffing estimates appear after delivery and distinguish payroll potential from actual pay", async (t) => {
  const window = createChartWindow();
  t.after(() => {
    setLanguage("en");
    window.close();
  });
  const { render, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { game: g } = await import("../src/stores/game");
  const { StpReview } = await import("../src/components/StpReview");
  const ui = render(createElement(StpReview));
  assert.equal(ui.queryByRole("region"), null);
  for (const id of chain(g, "instant")) g.rd.done[id] = 0;
  ui.rerender(createElement(StpReview));
  assert.ok(ui.getByText(/Waiting for in-house claims/));
  g.exposure = 950;
  g.teams[1].skill = 3;
  recordStp(g, false);
  ui.rerender(createElement(StpReview));
  assert.ok(ui.getByText("No payback"));
  recordStp(g, true);
  ui.rerender(createElement(StpReview));
  assert.ok(ui.getByText("€77,250 per year after upkeep"));
  assert.ok(ui.getByText("4.7 years"));
  assert.ok(ui.getByText("8.5 years"));
  assert.deepEqual(
    ["Handlers before R&D", "After prerequisites", "With STP"].map(
      (label) => ui.getByText(label).nextElementSibling?.textContent,
    ),
    ["3", "2", "1"],
  );
  setLanguage("nl");
  ui.rerender(createElement(StpReview));
  assert.ok(ui.getByText("4,7 jaar"));
  assert.ok(ui.getByText("8,5 jaar"));
  assert.ok(ui.getByText("Terugverdientijd volledig R&D-traject"));
});
