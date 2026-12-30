import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { rankedSeed, result, startCompany } from "../src/engine/campaign";
import { catalogue, moduleOf, schedule } from "../src/engine/coverage";
import { balance, defaults, standard, type Action } from "../src/engine/model";
import { replay } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { validAction } from "../src/engine/validAction";
import { packRun, unpackRun, verifyRun, type Run } from "../src/lib/runs";

// A small liability company that qualifies for the three-year board.
function played() {
  const g = startCompany(
    { name: "Atlas", years: 3, mode: "ranked" },
    rankedSeed(3),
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
    if (g.day && g.day % 365 === 0)
      play({
        kind: "reinsurance",
        year: g.period,
        choice: { xl: 6, stop: 95 },
      });
    if (g.day === 100) play({ kind: "readPaper" });
    tick(g);
  }
  assert.deepEqual(Object.keys(g.reinsurance.years), ["1", "2"]);
  return { run, row: result(g) };
}
const { run, row } = played();
const problem = (changed: unknown) => {
  const verdict = verifyRun(changed, 3);
  assert.ok("problem" in verdict, JSON.stringify(verdict));
  return verdict.problem;
};

test("a shared run with both reinsurance covers survives packing and earns its own score again", async () => {
  assert.equal(row.eligible, true);
  const packed = await packRun(run);
  assert.match(packed, /^[A-Za-z0-9+/]+={0,2}$/);
  assert.deepEqual(verifyRun(await unpackRun(packed), 3), {
    cents: Math.round(row.profit * 100),
    ethics: Math.round(row.ethics),
    reputation: Math.round(row.rep),
  });
});

test("ranked replays reject a refused decision even when the remaining run qualifies", () => {
  const secondOffice = { kind: "office", city: 1 } as const;
  assert.ok(validAction(secondOffice));
  assert.match(
    problem([run[0], [0, secondOffice], ...run.slice(1)]),
    /Decision 2.*refused.*day 0/,
  );
  // Old playtests can include attempts that the engine ignored.
  const game = replay({
    seed: rankedSeed(3),
    day: 0,
    logs: [run[0][1], secondOffice].map((action) => ({
      day: 0,
      kind: "decision",
      action,
    })),
  });
  assert.equal(game.office, 2);
});

test("ranked training uses the Workforce slider's ceiling and increments", () => {
  const training = (value: number) => ({
    kind: "rule",
    key: "training",
    value,
  });
  for (const budget of [0, 1000, 15000, 30000])
    assert.ok(validAction(training(budget)));
  for (const budget of [500, 30001, 100000])
    assert.match(
      problem([run[0], [0, training(budget)], ...run.slice(1)]),
      /Decision 2.*not possible/,
    );
});

test("ranked products follow each line's price, cover and deductible controls", () => {
  const specs: Record<string, { min: number; max: number }> = balance.values;
  for (const line of catalogue.keys()) {
    const terms = schedule(defaults, line);
    const accepts = (patch: object) =>
      validAction({ kind: "product", line, value: { ...terms, ...patch } });
    const { min, max } = specs["rate" + line];
    const excess = specs["excess" + line].max;
    assert.ok(accepts({ base: min, cover: 0.29 }));
    assert.ok(accepts({ base: max, excess, modules: [terms.modules[0]] }));
    assert.ok(!accepts({ base: min - 1 }));
    assert.ok(!accepts({ base: max + 1 }));
    assert.ok(!accepts({ base: min + 0.5 }));
    assert.ok(!accepts({ excess: excess + 1 }));
    assert.ok(!accepts({ cover: 0.555 }));
  }
});

test("ranked products only accept editor module prices, limits and regional steps", () => {
  const terms = schedule(defaults, 0);
  const extra = moduleOf(catalogue[0][3], "optional");
  const accepts = (patch: object, regions = [0.7, 1.05, 1.15, 1.5]) =>
    validAction({
      kind: "product",
      line: 0,
      value: {
        ...terms,
        regions,
        modules: [...terms.modules, { ...extra, ...patch }],
      },
    });
  assert.ok(accepts({ price: 42, limit: 30000 }));
  assert.ok(!accepts({ price: 91 }));
  assert.ok(!accepts({ limit: 1000000 }));
  assert.ok(!accepts({ limit: 30001 }));
  assert.ok(!accepts({ byObject: [1, 2, 3, 4] }));
  assert.ok(!accepts({}, [1, 1, 1, 1.12]));
  assert.ok(!accepts({}, [1, 1, 1, 1.55]));
  assert.ok(!validAction({ kind: "region", line: 0, area: 0, value: 1.11 }));
});

test("a replay ignores the claimed score and refuses impossible decisions", () => {
  // Dropping a decision still replays, but to what the rest really earned.
  const fewer = verifyRun(
    run.filter(([, a]) => a.kind !== "respond"),
    3,
  );
  assert.ok("problem" in fewer || fewer.cents !== Math.round(row.profit * 100));
  const slip = (day: number, action: unknown) => {
    const at = run.findIndex(([d]) => d > day);
    return [...run.slice(0, at), [day, action], ...run.slice(at)];
  };
  for (const action of [
    { kind: "tune", key: "cash", value: 1e9 },
    { kind: "rule", key: "training", value: -1e6 },
    { kind: "rule", key: "cash", value: 1 },
    { kind: "staff", team: 1, delta: 0.5 },
    { kind: "staff", team: 1, delta: 2 },
    { kind: ["readPaper"] },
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
