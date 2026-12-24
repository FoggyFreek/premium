import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { rankedSeed, result, startCompany } from "../src/engine/campaign";
import { schedule } from "../src/engine/coverage";
import { standard, type Action } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { validAction } from "../src/engine/validAction";
import { packRun, unpackRun, verifyRun, type Run } from "../src/lib/runs";

// A small liability company that qualifies for the five-year board.
function played() {
  const g = startCompany(
    { name: "Atlas", years: 5, mode: "ranked" },
    rankedSeed(5),
    "run",
  );
  const run: Run = [];
  const play = (action: Action) => {
    run.push([g.day, action]);
    assert.ok(act(g, action), JSON.stringify(action));
  };
  play({ kind: "office", city: 2 });
  play({ kind: "staff", team: 1, delta: 1 });
  const terms = schedule(g.p, 7);
  play({
    kind: "product",
    line: 7,
    value: { ...terms, base: Math.round(terms.base * 1.1) },
  });
  while (!g.ending) {
    for (const c of [...g.cards])
      play({ kind: "respond", id: c.id, choice: 0 });
    if (g.day === 100) play({ kind: "readPaper" });
    tick(g);
  }
  return { run, row: result(g) };
}
const { run, row } = played();
const problem = (changed: unknown) => {
  const verdict = verifyRun(changed, 5);
  assert.ok("problem" in verdict, JSON.stringify(verdict));
  return verdict.problem;
};

test("a shared run survives packing and earns its own score again", async () => {
  assert.equal(row.eligible, true);
  const packed = await packRun(run);
  assert.match(packed, /^[A-Za-z0-9+/]+={0,2}$/);
  assert.deepEqual(verifyRun(await unpackRun(packed), 5), {
    cents: Math.round(row.profit * 100),
  });
});

test("a replay ignores the claimed score and refuses impossible decisions", () => {
  // Dropping a decision still replays, but to what the rest really earned.
  const fewer = verifyRun(
    run.filter(([, a]) => a.kind !== "respond"),
    5,
  );
  assert.notDeepEqual(fewer, { cents: Math.round(row.profit * 100) });
  const slip = (day: number, action: unknown) => {
    const at = run.findIndex(([d]) => d > day);
    return [...run.slice(0, at), [day, action], ...run.slice(at)];
  };
  for (const action of [
    { kind: "tune", key: "cash", value: 1e9 },
    { kind: "rule", key: "training", value: -1e6 },
    { kind: "rule", key: "cash", value: 1 },
    { kind: "staff", team: 1, delta: 0.5 },
    { kind: "product", line: 7, value: standard({ rate7: 1 }, 7) },
    {
      kind: "product",
      line: 7,
      value: { ...(run[2][1] as { value: object }).value, commission: -5 },
    },
    { kind: "nonsense" },
    { kind: "constructor" },
    null,
  ])
    assert.match(
      problem(slip(50, action)),
      /not possible/,
      JSON.stringify(action),
    );
  assert.match(problem([...run, [4, { kind: "readPaper" }]]), /Invalid day/);
  assert.match(problem(run.slice(0, 1)), /./);
  assert.match(problem("run"), /missing or malformed/);
  assert.match(problem([[0, run[0][1]], 7]), /not possible/);
});

test("every ruleset setting players can change passes the check", () => {
  const rule = (key: string, value: number) =>
    validAction({ kind: "rule", key, value });
  for (const [key, value] of [
    ["min", 25],
    ["block3", 1],
    ["cancel", 1],
    ["inside", 0],
    ["valuable", 2],
    ["stp7", 400],
    ["reviewAll", 1],
    ["skipInvestigations", 0],
  ] as const)
    assert.ok(rule(key, value), key);
  assert.ok(!rule("valuable", 3));
  assert.ok(!rule("strict", 101));
});

test("unpacking stops at a sensible size", async () => {
  const bomb = await packRun([
    [0, { kind: "backlog", projects: ["0".repeat(40e6)] }],
  ]);
  assert.ok(bomb.length < 100_000);
  await assert.rejects(unpackRun(bomb), /too large/);
});
