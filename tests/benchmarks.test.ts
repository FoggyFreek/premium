import assert from "node:assert/strict";
import test from "node:test";
import { prices } from "../src/engine/reinsurance";
import { challenges, rankedBusinessReason } from "../src/config/challenges";
import { initialProducts } from "../src/engine/productLicences";
import { create, standard, world } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { economicYear } from "../src/engine/economy";
import { historyFour, indexPrices } from "../scripts/benchDecisions";

const { balanceChecks, benchmarks, benchmarkRuns, targetHit, treatyMatrix } =
  await import(new URL("../scripts/benchStrategies.mjs", import.meta.url).href);

test("ranked benchmarks pair each strategy on the correct challenge and seeds", () => {
  for (const benchmark of benchmarks) {
    const challenge = challenges.find((c) => c.years === benchmark.years)!;
    const runs = challenges.flatMap((c) => [...benchmarkRuns(benchmark, c, 2)]);
    const count = challenge.years === 3 ? 28 : challenge.years === 7 ? 14 : 16;
    assert.equal(runs.length, count * 2);
    const names = runs.slice(0, count).map((r) => r.strategy.name);
    assert.equal(new Set(names).size, count);
    assert.deepEqual(
      runs.slice(count).map((r) => r.strategy.name),
      names,
    );
    for (const [i, run] of runs.entries()) {
      assert.equal(run.official, i < count);
      assert.equal(
        run.seed,
        (challenge.seed + (i < count ? 0 : 0x9e3779b1)) >>> 0,
      );
    }
  }
});

test("The Founder compares every opening pair once under identical management", () => {
  const runs = [...benchmarkRuns(benchmarks[0], challenges[0], 1)];
  assert.equal(initialProducts, 2);
  assert.equal(runs[0].strategy.openingPair, "01");
  const remaining = new Set<string>();
  for (const i of world.lines.keys())
    for (const j of world.lines.keys()) if (i < j) remaining.add(`${i}${j}`);

  for (const { strategy } of runs) {
    const { openingPair, name } = strategy;
    assert.ok(
      remaining.delete(openingPair),
      "Invalid or repeated pair " + openingPair,
    );
    const [a, b] = [...openingPair].map(Number);
    assert.equal(name, `${world.lines[a]} + ${world.lines[b]}`);
    assert.deepEqual(strategy, { ...runs[0].strategy, openingPair, name });
  }
  assert.equal(remaining.size, 0);
});

test("the longer benchmarks keep their pricing, licensing and treaty controls", () => {
  for (const benchmark of benchmarks.slice(1)) {
    const challenge = challenges.find((c) => c.years === benchmark.years)!;
    const runs = [...benchmarkRuns(benchmark, challenge, 1)];
    const count = runs.length;
    assert.equal(runs[0].strategy.name, "HQ only");
    assert.ok(runs.every((run) => run.strategy.pricing));
    assert.ok(runs.some((run) => run.strategy.cover === 100));
    assert.equal(runs[count - 6].strategy.acquireRivals, true);
    assert.equal(runs[count - 5].strategy.openingPair, "02");
    const variants = runs.slice(-4).map((r) => r.strategy);
    assert.deepEqual(
      variants.map((s) => s.reinsurance),
      [
        { xl: 0, stop: 0 },
        { xl: 6, stop: 0 },
        { xl: 0, stop: 95 },
        { xl: 6, stop: 95 },
      ],
    );
    for (const { name, reinsurance, ...rest } of variants)
      assert.deepEqual(
        {
          ...rest,
          name: variants[0].name,
          reinsurance: variants[0].reinsurance,
        },
        variants[0],
      );
    for (const i of [0, 1]) {
      const { annualPricing, ...strategy } = runs[i + 4].strategy;
      assert.equal(annualPricing, true);
      assert.deepEqual(
        { ...strategy, name: runs[i].strategy.name },
        runs[i].strategy,
      );
    }
    const filtered = [...benchmarkRuns(benchmark, challenge, 1, "LEXAID")];
    assert.deepEqual(
      filtered.map((r) => r.strategy.name),
      ["HQ only", "Liability, LexAid and training"],
    );
  }
});

test("Founder balance pairs use the same market forecast before staff take over", () => {
  const [idle, engaged] = balanceChecks[0].strategies;
  assert.equal(engaged.lines, "outlookFour");
  assert.deepEqual(idle, { ...engaged, name: "Idle", idle: true });
});

test("each balance check pairs an idle and an engaged company on its own term", () => {
  assert.deepEqual(
    balanceChecks.map((b: { years: number }) => b.years),
    [3, 7, 15],
  );
  for (const check of balanceChecks) {
    const runs = challenges.flatMap((c) => [...benchmarkRuns(check, c, 2)]);
    const [{ seed }] = challenges.filter((c) => c.years === check.years);
    assert.deepEqual(
      runs.map((r) => [r.strategy.name, r.seed]),
      [seed, (seed + 0x9e3779b1) >>> 0].flatMap((s) => [
        ["Idle", s],
        ["Engaged", s],
      ]),
    );
    const [idle, engaged] = runs.map((r) => r.strategy);
    assert.deepEqual(idle, { ...engaged, name: "Idle", idle: true });
    assert.ok(!engaged.idle);
  }
});

test("history openings use published local rates and vary by seed without side effects", () => {
  const choices = new Set<string>();
  for (const seed of [36489, 537, 42]) {
    const g = create(seed);
    act(g, { kind: "office", city: 1 });
    const before = JSON.stringify(g);
    const lines = historyFour(g);
    assert.match(lines, /^[0-7]{4}$/);
    assert.equal(new Set(lines).size, 4);
    assert.equal(historyFour(g), lines);
    assert.equal(JSON.stringify(g), before);
    choices.add(lines);
  }
  assert.ok(choices.size > 1);
});

test("filtering Founder pairs keeps the baseline once even when it matches", () => {
  const filtered = (only: string) =>
    [...benchmarkRuns(benchmarks[0], challenges[0], 1, only)].map(
      (r) => r.strategy.openingPair,
    );
  assert.deepEqual(filtered("Car + MOTORBIKE | Car + Travel"), ["01", "03"]);
  assert.deepEqual(filtered("Liability"), [
    "01",
    "07",
    "17",
    "27",
    "37",
    "47",
    "57",
    "67",
  ]);
});

test("the treaty matrix pairs every available retention with every stop-loss choice", () => {
  const variants = treatyMatrix(prices);
  const choices = variants.map(
    (s: { reinsurance: { xl: number; stop: number } }) => s.reinsurance,
  );
  assert.equal(choices.length, 16);
  for (const xl of [0, 3, 6, 12])
    for (const stop of [0, 85, 95, 105])
      assert.equal(
        choices.filter(
          (c: { xl: number; stop: number }) => c.xl === xl && c.stop === stop,
        ).length,
        1,
      );
});

test("annual pricing uses launch prices once and leaves partner tariffs alone", () => {
  const g = create(72);
  act(g, { kind: "office", city: 0 });
  const direct = standard(g.p, 0);
  g.products[0] = direct;
  g.products[1] = { ...standard(g.p, 1), partner: 0 };
  const opening = g.products.map((x) => x?.base);
  const review = () => indexPrices(g, opening, (action) => act(g, action));
  g.period = 0;
  review();
  assert.equal(g.products[0].base, opening[0]);
  g.period = 5;
  review();
  review();
  assert.equal(
    g.products[0].base,
    Math.round(opening[0]! * economicYear(g.seed, 5).index),
  );
  g.period = 6;
  review();
  assert.equal(
    g.products[0].base,
    Math.round(opening[0]! * economicYear(g.seed, 6).index),
  );
  assert.equal(g.products[1].base, opening[1]);
});

test("each term owns its reports without overwriting five-year references", () => {
  assert.deepEqual(
    benchmarks.map((b: { years: number }) => b.years),
    [3, 7, 15],
  );
  const [founder] = benchmarks;
  assert.equal(founder.batch, "bench3");
  assert.equal(founder.lastFile, "reports/bench3-last.json");
  assert.equal(founder.timeline, "reports/timeline3.html");
  assert.equal(founder.fullTimeline, "reports/benchmark3.html");
  const paths = new Set<string>();
  for (const b of [...benchmarks, ...balanceChecks]) {
    for (const file of [
      b.lab,
      `reports/rank-${b.batch}.jsonl`,
      b.lastFile,
      ...(balanceChecks.includes(b)
        ? []
        : [b.officialFile, b.timeline, b.fullTimeline]),
    ]) {
      assert.ok(file && !paths.has(file), file);
      paths.add(file);
    }
  }
});

test("benchmark wins follow ranked requirements even on comparison seeds", () => {
  for (const years of [3, 7, 15]) {
    const row = {
      years,
      profit: -100,
      completed: true,
      premiumsEveryYear: true,
      marketShare: years === 3 ? 0.025 : years === 7 ? 1 : 1.5,
      cumulativeCOR: 99.999,
      underwriting: -100,
      official: false,
    };
    const hit = (r: typeof row) =>
      targetHit({ ...r, qualifyingBook: !rankedBusinessReason(r) });
    assert.equal(hit(row), true);
    for (const change of [
      { completed: false },
      { premiumsEveryYear: false },
      { marketShare: row.marketShare - 0.00001 },
      { cumulativeCOR: 100, profit: 100_000_000 },
    ])
      assert.equal(hit({ ...row, ...change }), false);
  }
});
