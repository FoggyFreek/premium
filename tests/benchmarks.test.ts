import assert from "node:assert/strict";
import test from "node:test";
import { prices } from "../src/engine/reinsurance";
import { challenges, rankedBusinessReason } from "../src/config/challenges";
import { create, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { economicYear } from "../src/engine/economy";
import { historyFour, indexPrices } from "../scripts/benchDecisions";

const { balanceChecks, benchmarks, benchmarkRuns, targetHit, treatyMatrix } =
  await import(new URL("../scripts/benchStrategies.mjs", import.meta.url).href);

test("ranked benchmarks pair each strategy on the correct challenge and seeds", () => {
  for (const benchmark of benchmarks) {
    const challenge = challenges.find((c) => c.years === benchmark.years)!;
    const runs = challenges.flatMap((c) => [...benchmarkRuns(benchmark, c, 2)]);
    const count = challenge.years === 3 ? 59 : challenge.years === 7 ? 12 : 14;
    assert.equal(runs[count - 5].strategy.openingPair, "02");
    assert.equal(runs.length, count * 2);
    const names = runs.slice(0, count).map((r) => r.strategy.name);
    const variants = runs.slice(count - 4, count).map((r) => r.strategy);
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
    if (challenge.years === 3) {
      assert.deepEqual(
        runs
          .slice(0, count)
          .filter((r) => r.strategy.trading === "fixed")
          .map((r) => r.strategy.stopPct),
        [25, 10],
      );
    }
    assert.equal(names[0], "HQ only");
    assert.equal(new Set(names).size, count);
    assert.deepEqual(
      runs.slice(count).map((r) => r.strategy.name),
      names,
    );
    for (const [i, run] of runs.entries()) {
      assert.equal(run.target, challenge.target);
      assert.equal(run.minPolicies, challenge.minPolicies);
      assert.equal(run.official, i < count);
      assert.equal(
        run.seed,
        (challenge.seed + (i < count ? 0 : 0x9e3779b1)) >>> 0,
      );
    }
    if (challenge.years === 3) {
      const control = runs.find(
        (r) => r.strategy.name === "Direct, targeted campaigns",
      )!.strategy;
      const ict = runs
        .slice(0, count)
        .map((r) => r.strategy)
        .filter((s) => s.earlyICT);
      assert.deepEqual(
        ict.map((s) => s.earlyICT),
        [
          ["tickets", "stp", "claimsapp"],
          ["mart", "segments", "archive", "radar"],
          ["tickets", "mart", "stp", "segments"],
        ],
      );
      for (const { name, earlyICT, ...strategy } of ict)
        assert.deepEqual({ ...strategy, name: control.name }, control);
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
    if (challenge.years !== 3) {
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

test("market outlook variants isolate product selection, headquarters and workload alerts", () => {
  for (const b of benchmarks) {
    const challenge = challenges.find((c) => c.years === b.years)!;
    const variants = [...benchmarkRuns(b, challenge, 1, "market outlook")]
      .slice(1)
      .map((r) => r.strategy);
    if (b.years !== 3) {
      assert.deepEqual(variants, []);
      continue;
    }
    assert.equal(variants.length, 5);
    const [research, local, saltmere, alerts, managed] = variants;
    for (const [variant, control] of [
      [research, "History four, research"],
      [local, "History four, research by settlement"],
      [managed, "Managed, history four"],
    ]) {
      const original = b.strategies.find(
        (s: { name: string }) => s.name === control,
      );
      assert.deepEqual(variant, {
        ...original,
        name: variant.name,
        lines: "outlookFour",
      });
    }
    assert.deepEqual(saltmere, { ...local, name: saltmere.name, city: 3 });
    assert.deepEqual(alerts, {
      ...saltmere,
      name: alerts.name,
      features: ["claimsAlert"],
    });
  }
});

test("Founder balance pairs use the same market forecast before staff take over", () => {
  const [idle, engaged] = balanceChecks[0].strategies;
  assert.equal(engaged.lines, "outlookFour");
  assert.deepEqual(idle, { ...engaged, name: "Idle", idle: true });
});

test("Founder conduct variants keep the Saltmere workload control intact", () => {
  const runs = [
    ...benchmarkRuns(
      benchmarks[0],
      challenges[0],
      1,
      "Saltmere with workload alerts|Conduct,",
    ),
  ];
  const [, control, sales, claims] = runs.map((r) => r.strategy);
  assert.equal(runs.length, 4);
  assert.equal(control.conduct, undefined);
  assert.deepEqual(sales, { ...control, name: sales.name, conduct: "mislead" });
  assert.deepEqual(claims, { ...control, name: claims.name, conduct: "deny" });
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

test("the seven motor pairs use the same two products and only the requested actions", () => {
  const rows = [
    ...benchmarkRuns(benchmarks[0], challenges[0], 1, "Motor pair"),
  ].slice(1);
  assert.deepEqual(
    rows.map(({ strategy }) => strategy.motor),
    [
      ["idle"],
      [],
      ["prevention"],
      ["ICT"],
      ["pricing"],
      ["ICT", "prevention"],
      ["ICT", "prevention", "pricing"],
    ],
  );
  for (const { strategy } of rows) {
    assert.equal(strategy.city, 1);
    assert.equal(strategy.lines, "01");
    assert.equal(strategy.pricing, "fixed");
    assert.equal(!!strategy.idle, strategy.motor.includes("idle"));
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

test("the paired filter includes the control once and keeps idle confined to three years", () => {
  for (const b of benchmarks) {
    const challenge = challenges.find((c) => c.years === b.years)!;
    const runs = [
      ...benchmarkRuns(b, challenge, 1, "history four, idle|INTEGRATED, none"),
    ];
    assert.deepEqual(
      runs.map((r) => r.strategy.name),
      b.years === 3
        ? ["HQ only", "History four, idle", "Integrated, none"]
        : ["HQ only", "Integrated, none"],
    );
    if (b.years === 3) assert.equal(runs[1].strategy.idle, true);
  }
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

test("Founder accepts a cent of underwriting profit, longer benchmarks keep net targets", () => {
  for (const { target, minPolicies, years } of challenges) {
    assert.equal(minPolicies, years === 3 ? 1_000 : 1);
    assert.equal(target === null, years === 3);
    const row = {
      target,
      minPolicies,
      profit: target ?? -100,
      completed: true,
      premiumsEveryYear: true,
      policies: Number(minPolicies),
      underwriting: 0.01,
      official: false,
    };
    const hit = (r: typeof row) =>
      targetHit({
        ...r,
        qualifyingBook: !rankedBusinessReason(
          years,
          r.policies,
          r.underwriting,
        ),
      });
    assert.equal(hit(row), true);
    if (years === 3)
      assert.equal(
        hit({ ...row, policies: 501, underwriting: 750000.01 }),
        true,
      );
    for (const change of [
      ...(target === null ? [] : [{ profit: target - 1 }]),
      { completed: false },
      { premiumsEveryYear: false },
      { policies: minPolicies - 1 },
      { underwriting: 0 },
    ])
      assert.equal(hit({ ...row, ...change }), false);
  }
});
