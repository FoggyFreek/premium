// Strategies compared by `node scripts/bench.mjs`. The first in each list is the baseline.
// city: 0 Aurel, 1 Brennick, 2 Highfold, 3 Saltmere.
// offices: target level (0 none, 1 sales office, 2 regional branch) for the three
// provinces other than headquarters, in city order.
// legal: 0 outsourced, 1 hybrid, 2 in-house. lines: product indices sold.
import world from "../src/config/world.json" with { type: "json" };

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
const hq = { name: "HQ only", city: 1, offices: "000", pricing: "fixed" };
const reviewedExpansion = {
  name: "Expansion after capacity review",
  pricing: "fixed",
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

const integrated = {
  ...reviewedExpansion,
  legal: 1,
  training: true,
  pricing: "research",
  negotiate: true,
  retainClaims: true,
  campaigns: "community",
  features: ["ops", "hr", "advisor", "screen", "targeted", "awareness"],
  trading: "mixedSignals",
};

// The Founder opens two products. Keep the same management and launch the
// remaining products in catalogue order as more licences become available.
export const strategies = world.lines.flatMap((first, i) =>
  world.lines.slice(i + 1).map((second, offset) => ({
    ...integrated,
    bikeExclusions: true,
    name: `${first} + ${second}`,
    openingPair: `${i}${i + 1 + offset}`,
  })),
);

// Keep the long-term lists independently editable, with common controls for now.
const indexedHQ = { ...hq, name: "HQ, annual inflation", annualPricing: true };
const indexedExpansion = {
  ...reviewedExpansion,
  name: "Expansion, annual inflation",
  annualPricing: true,
};
function insured(name, xl, stop) {
  return {
    ...integrated,
    name: "Integrated, " + name,
    reinsurance: { xl, stop },
  };
}
const longTermComparisons = [
  { ...insured("rival acquisitions", 0, 0), acquireRivals: true },
  { ...integrated, name: "Licensed, car and bike", openingPair: "02" },
  insured("none", 0, 0),
  insured("xl", 6, 0),
  insured("stop", 0, 95),
  insured("both", 6, 95),
];
const watch = {
  ...insured("cost watch", 0, 0),
  costWatch: true,
};
const lateResponse = {
  ...watch,
  name: "Integrated, year 12 response",
  manageFrom: 12,
  outageHelp: 1,
};
// Hold the opening rate and compete on the reimbursement percentage.
const fullCover = {
  ...lateResponse,
  name: "Full cover, fixed prices",
  pricing: "fixed",
  cover: 100,
  stopReviews: true,
};
export function treatyMatrix(prices) {
  return [0, ...Object.keys(prices.xl).map(Number)].flatMap((xl) =>
    [0, ...Object.keys(prices.stop).map(Number)].map((stop) =>
      insured("XL " + xl + " / stop " + stop, xl, stop),
    ),
  );
}
export const benchmarks = [
  benchmark(3, strategies),
  benchmark(7, [
    hq,
    reviewedExpansion,
    targetedDirect,
    trainedSpecialist,
    indexedHQ,
    indexedExpansion,
    watch,
    { ...watch, name: fullCover.name, pricing: "fixed", cover: 100 },
    ...longTermComparisons,
  ]),
  benchmark(15, [
    hq,
    reviewedExpansion,
    targetedDirect,
    trainedSpecialist,
    indexedHQ,
    indexedExpansion,
    watch,
    lateResponse,
    fullCover,
    {
      ...lateResponse,
      name: "Integrated, year 12 without reviews",
      stopReviews: true,
    },
    ...longTermComparisons,
  ]),
];

function benchmark(years, strategies) {
  const batch = `bench${years}`;
  return {
    years,
    batch,
    strategies,
    lab: `reports/.bench/${batch}.mjs`,
    lastFile: `reports/${batch}-last.json`,
    officialFile: `reports/rank-${batch}-official.jsonl`,
    timeline: `reports/timeline${years}.html`,
    fullTimeline: `reports/benchmark${years}.html`,
  };
}

// Lean validation batches for balanceCheck.mjs: one idle and one engaged company
// per term. Both open the same business, then the idle one never acts again.
// Each term has its own entry, so its engaged player can be tuned separately.
// Targeted campaigns are left out because quoting them takes a third of the run.
// General prevention, sponsorship and awareness campaigns remain.
const engaged = {
  ...watch,
  name: "Engaged",
  features: watch.features.filter((f) => f !== "targeted"),
};
export const balanceChecks = [
  // Both Founder companies pick their opening pair from the player's forecast.
  balanceCheck(3, { ...engaged, lines: "outlookFour" }),
  balanceCheck(7, engaged),
  balanceCheck(15, {
    ...fullCover,
    name: "Engaged",
    features: engaged.features,
  }),
];
function balanceCheck(years, active) {
  const batch = `check${years}`;
  return {
    years,
    batch,
    strategies: [{ ...active, name: "Idle", idle: true }, active],
    lab: `reports/.bench/${batch}.mjs`,
    lastFile: `reports/${batch}-last.json`,
  };
}
export const benchmarkGroups = { bench: benchmarks, check: balanceChecks };

// Keep the baseline in filtered runs. Pair every strategy on the same worlds.
export function* benchmarkRuns(benchmark, challenge, seeds, only = "") {
  if (challenge.years !== benchmark.years) return;
  const filters = only
    .toLowerCase()
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
  const selected = benchmark.strategies.filter(
    (s, i) =>
      i === 0 ||
      !filters.length ||
      filters.some((part) => s.name.toLowerCase().includes(part)),
  );
  for (let i = 0; i < seeds; i++) {
    const seed = (challenge.seed + Math.imul(i, 0x9e3779b1)) >>> 0;
    for (const strategy of selected)
      yield {
        strategy,
        seed,
        official: i === 0,
      };
  }
}

// Apply the ranked business tests even on seeds that can't submit scores.
export function targetHit(r) {
  return r.completed && r.premiumsEveryYear && r.qualifyingBook;
}
