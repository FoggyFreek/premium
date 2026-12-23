// Strategies compared by `node scripts/bench.mjs`. The first in each list is the baseline.
// city: 0 Aurel, 1 Brennick, 2 Highfold, 3 Saltmere.
// offices: target level (0 none, 1 sales office, 2 regional branch) for the three
// provinces other than headquarters, in city order.
// legal: 0 outsourced, 1 hybrid, 2 in-house. lines: product indices sold.
// The direct comparisons use the product editor's included modules.
const direct = { city: 1, offices: "111", partners: false, campaigns: "none" };
const liability = {
  city: 3,
  offices: "111",
  lines: "7",
  partners: "sameLines",
  legal: 1,
  retainClaims: true,
  pricing: "research",
  campaigns: "targeted",
  roadmap: "legal",
};
const outsourced = { ...liability, legal: 0, roadmap: "lean" };
const hq = { name: "HQ only", city: 1, offices: "000" };
const reviewedExpansion = {
  name: "Expansion after capacity review",
  city: 1,
  offices: "222",
  reviewExpansion: true,
};
const targetedDirect = {
  name: "Direct, targeted campaigns",
  ...direct,
  pricing: "research",
  campaigns: "targeted",
};
const trainedSpecialist = {
  name: "Liability, LexAid and training",
  ...liability,
  negotiate: true,
  training: true,
};

export const strategies = [
  hq,
  { name: "Sales offices everywhere", city: 1, offices: "111" },
  { name: "Regional branches everywhere", city: 1, offices: "222" },
  { name: "Branches, in-house legal", city: 1, offices: "222", legal: 2 },
  {
    name: "Sales offices, no partners",
    city: 1,
    offices: "111",
    partners: false,
  },
  { name: "Highfold, regional branches", city: 2, offices: "222" },
  {
    name: "Liability only, hybrid legal",
    city: 3,
    offices: "111",
    legal: 1,
    lines: "7",
    partners: false,
  },
  { name: "Direct, fixed prices", ...direct, pricing: "fixed", studies: false },
  { name: "Direct, history and Data room", ...direct, pricing: "research" },
  targetedDirect,
  {
    name: "Direct, history and Data room with market awareness",
    ...direct,
    pricing: "research",
    campaigns: "awareness",
  },
  ...["discover", "firstCover"].map((onlyKey) => ({
    name:
      "Direct, history and Data room with " +
      (onlyKey === "discover" ? "Discover only" : "Your First Policy only"),
    ...direct,
    pricing: "research",
    campaigns: "awareness",
    onlyKey,
  })),
  {
    name: "Sales offices, negotiate",
    city: 1,
    offices: "111",
    negotiate: true,
  },
  {
    name: "HQ, community reputation",
    city: 1,
    offices: "000",
    campaigns: "community",
  },
  reviewedExpansion,
  { name: "Liability, direct specialist", ...liability, partners: false },
  {
    name: "Liability, LexAid outsourced",
    ...outsourced,
    negotiate: true,
  },
  { name: "Liability, LexAid outsourced standard fees", ...outsourced },
  {
    name: "Liability, LexAid delegated",
    ...liability,
    retainClaims: false,
    negotiate: true,
  },
  { name: "Liability, LexAid standard fees", ...liability },
  { name: "Liability, LexAid negotiated", ...liability, negotiate: true },
  {
    name: "Liability, LexAid in-house",
    ...liability,
    negotiate: true,
    legal: 2,
  },
  {
    name: "Liability, LexAid lean",
    ...liability,
    negotiate: true,
    roadmap: "lean",
  },
  trainedSpecialist,
  { name: "Liability, Highfold standard fees", ...liability, city: 2 },
  {
    name: "Liability, Highfold negotiated",
    ...liability,
    negotiate: true,
    city: 2,
  },
];

// Keep the long-term lists independently editable, with common controls for now.
const indexedHQ = { ...hq, name: "HQ, annual inflation", annualPricing: true };
const indexedExpansion = {
  ...reviewedExpansion,
  name: "Expansion, annual inflation",
  annualPricing: true,
};
export const benchmarks = [
  benchmark(5, strategies),
  benchmark(10, [
    hq,
    reviewedExpansion,
    targetedDirect,
    trainedSpecialist,
    indexedHQ,
    indexedExpansion,
  ]),
  benchmark(20, [
    hq,
    reviewedExpansion,
    targetedDirect,
    trainedSpecialist,
    indexedHQ,
    indexedExpansion,
  ]),
];

function benchmark(years, strategies) {
  // The original five-year reports and reference keep their names.
  const suffix = years === 5 ? "" : years;
  const batch = `bench${suffix}`;
  return {
    years,
    batch,
    strategies,
    lab: `reports/.bench/${batch}.mjs`,
    lastFile: `reports/${batch}-last.json`,
    officialFile: `reports/rank-${batch}-official.jsonl`,
    timeline: `reports/timeline${suffix}.html`,
    fullTimeline: `reports/benchmark${suffix}.html`,
  };
}

// Keep the baseline in filtered runs. Pair every strategy on the same worlds.
export function* benchmarkRuns(benchmark, challenge, seeds, only = "") {
  if (challenge.years !== benchmark.years) return;
  const selected = benchmark.strategies.filter(
    (s, i) => i === 0 || s.name.toLowerCase().includes(only.toLowerCase()),
  );
  for (let i = 0; i < seeds; i++) {
    const seed = (challenge.seed + Math.imul(i, 0x9e3779b1)) >>> 0;
    for (const strategy of selected)
      yield { strategy, seed, official: i === 0, target: challenge.target };
  }
}

// Apply the ranked business tests even on seeds that can't submit scores.
export function targetHit(r) {
  return (
    r.completed &&
    r.premiumsEveryYear &&
    r.policies > 0 &&
    r.underwriting > 0 &&
    r.profit >= r.target
  );
}
