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
const four = { ...direct, offices: "000", lines: "historyFour" };
const researchedFour = { ...four, pricing: "research", campaigns: "targeted" };
const outlookFour = { ...researchedFour, lines: "outlookFour" };
const saltmereOutlook = { ...outlookFour, city: 3, splitPricing: true };
const saltmereAlerts = { ...saltmereOutlook, features: ["claimsAlert"] };

// Every non-idle variant starts with the same six teams, even without projects.
function motorPair(...actions) {
  return {
    ...direct,
    name: "Motor pair, " + (actions.join(" + ") || "staff"),
    offices: "000",
    lines: "01",
    pricing: "fixed",
    studies: false,
    motor: actions,
  };
}

export const strategies = [
  hq,
  { ...motorPair("idle"), idle: true },
  motorPair(),
  motorPair("prevention"),
  motorPair("ICT"),
  motorPair("pricing"),
  motorPair("ICT", "prevention"),
  motorPair("ICT", "prevention", "pricing"),
  {
    name: "History four, idle",
    ...four,
    idle: true,
    pricing: "fixed",
    studies: false,
  },
  { name: "History four, fixed", ...four, pricing: "fixed", studies: false },
  { name: "History four, research", ...researchedFour },
  {
    name: "History four, research by settlement",
    ...researchedFour,
    splitPricing: true,
  },
  {
    name: "History four, further research",
    ...researchedFour,
    furtherResearch: true,
  },
  { ...integrated, name: "Managed, history four", lines: "historyFour" },
  { name: "Market outlook, research", ...outlookFour },
  {
    name: "Market outlook, research by settlement",
    ...outlookFour,
    splitPricing: true,
  },
  { name: "Market outlook, Saltmere by settlement", ...saltmereOutlook },
  { name: "Market outlook, Saltmere with workload alerts", ...saltmereAlerts },
  { ...integrated, name: "Managed, market outlook", lines: "outlookFour" },
  {
    name: "Conduct, misleading sales and hidden exclusions",
    ...saltmereAlerts,
    conduct: "mislead",
  },
  {
    name: "Conduct, wrongful refusals and hidden exclusions",
    ...saltmereAlerts,
    conduct: "deny",
  },
  ...[25, 10].map((stopPct) => ({
    ...integrated,
    name: `Fixed shorts, ${stopPct}% stop`,
    trading: "fixed",
    stopPct,
  })),
  {
    ...integrated,
    name: "Managed, fixed without studies",
    pricing: "fixed",
    studies: false,
  },
  { name: "Sales offices everywhere", city: 1, offices: "111" },
  {
    name: "Sales offices, demand review",
    city: 1,
    offices: "111",
    priceReviews: true,
  },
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
    ...targetedDirect,
    name: "Early ICT, efficiency",
    earlyICT: ["tickets", "stp", "claimsapp"],
  },
  {
    ...targetedDirect,
    name: "Early ICT, data",
    earlyICT: ["mart", "segments", "archive", "radar"],
  },
  {
    ...targetedDirect,
    name: "Early ICT, efficiency and data",
    earlyICT: ["tickets", "mart", "stp", "segments"],
  },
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
function insured(name, xl, stop) {
  return {
    ...integrated,
    name: "Integrated, " + name,
    reinsurance: { xl, stop },
  };
}
const treatyStrategies = [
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
    {
      ...lateResponse,
      name: "Integrated, year 12 without reviews",
      stopReviews: true,
    },
  ]),
];

function benchmark(years, strategies) {
  const batch = `bench${years}`;
  return {
    years,
    batch,
    strategies: [
      ...strategies,
      { ...integrated, name: "Licensed, car and bike", openingPair: "02" },
      ...treatyStrategies,
    ],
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
  balanceCheck(15, engaged),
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
        target: challenge.target,
        minPolicies: challenge.minPolicies,
      };
  }
}

// Apply the ranked business tests even on seeds that can't submit scores.
export function targetHit(r) {
  return (
    r.completed &&
    r.premiumsEveryYear &&
    r.qualifyingBook &&
    (r.target === null || r.profit >= r.target)
  );
}
