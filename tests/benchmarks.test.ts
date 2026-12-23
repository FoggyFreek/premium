import assert from "node:assert/strict";
import test from "node:test";
import { challenges } from "../src/config/challenges";
import { create, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { economicYear } from "../src/engine/economy";
import { indexPrices } from "../scripts/benchDecisions";

const { benchmarks, benchmarkRuns, targetHit } = await import(
  new URL("../scripts/benchStrategies.mjs", import.meta.url).href
);

test("ranked benchmarks pair each strategy on the correct challenge and seeds", () => {
  for (const benchmark of benchmarks) {
    const challenge = challenges.find((c) => c.years === benchmark.years)!;
    const runs = challenges.flatMap((c) => [...benchmarkRuns(benchmark, c, 2)]);
    const count = challenge.years === 5 ? 27 : 6;
    assert.equal(runs.length, count * 2);
    const names = runs.slice(0, count).map((r) => r.strategy.name);
    assert.equal(names[0], "HQ only");
    assert.equal(new Set(names).size, count);
    assert.deepEqual(
      runs.slice(count).map((r) => r.strategy.name),
      names,
    );
    for (const [i, run] of runs.entries()) {
      assert.equal(run.target, challenge.target);
      assert.equal(run.official, i < count);
      assert.equal(
        run.seed,
        (challenge.seed + (i < count ? 0 : 0x9e3779b1)) >>> 0,
      );
    }
    if (challenge.years === 5) {
      const awareness = runs
        .slice(0, count)
        .map((r) => r.strategy)
        .filter((s) => s.campaigns === "awareness");
      assert.deepEqual(
        awareness.map((s) => s.onlyKey),
        [undefined, "discover", "firstCover"],
      );
      for (const { name, onlyKey, ...strategy } of awareness.slice(1))
        assert.deepEqual(
          { ...strategy, name: awareness[0].name },
          awareness[0],
        );
    }
    if (challenge.years !== 5) {
      for (const i of [0, 1]) {
        const { name, annualPricing, ...strategy } = runs[i + 4].strategy;
        assert.equal(annualPricing, true);
        assert.deepEqual({ ...strategy, name: names[i] }, runs[i].strategy);
      }
      const filtered = [...benchmarkRuns(benchmark, challenge, 1, "LEXAID")];
      assert.deepEqual(
        filtered.map((r) => r.strategy.name),
        ["HQ only", "Liability, LexAid and training"],
      );
    }
  }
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

test("each term owns its reports and keeps the original five-year paths", () => {
  assert.deepEqual(
    benchmarks.map((b: { years: number }) => b.years),
    [5, 10, 20],
  );
  const [founder] = benchmarks;
  assert.equal(founder.batch, "bench");
  assert.equal(founder.lastFile, "reports/bench-last.json");
  assert.equal(founder.timeline, "reports/timeline.html");
  assert.equal(founder.fullTimeline, "reports/benchmark.html");
  const paths = new Set<string>();
  for (const b of benchmarks) {
    for (const file of [
      b.lab,
      `reports/rank-${b.batch}.jsonl`,
      b.officialFile,
      b.lastFile,
      b.timeline,
      b.fullTimeline,
    ]) {
      assert.ok(file && !paths.has(file), file);
      paths.add(file);
    }
  }
});

test("hits use each net profit target and require a qualifying insurance business", () => {
  for (const { target } of challenges) {
    const row = {
      target,
      profit: target,
      completed: true,
      premiumsEveryYear: true,
      policies: 1,
      underwriting: 1,
      official: false,
    };
    assert.equal(targetHit(row), true);
    for (const change of [
      { profit: target - 1 },
      { completed: false },
      { premiumsEveryYear: false },
      { policies: 0 },
      { underwriting: 0 },
    ])
      assert.equal(targetHit({ ...row, ...change }), false);
  }
});
