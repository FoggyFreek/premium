import {
  balance,
  capital,
  create,
  defaults,
  incurred,
  invested,
  ratio,
  required,
  type Game,
  type Params,
} from "./model";

export const horizons = [5, 10, 20] as const;
// A ranked board represents one reproducible world. Bump balance.version
// whenever the challenge or its simulation changes.
export const challenges = [
  {
    years: 5,
    seed: 36489,
    title: "The Founder",
    brief: "Keep early costs low as theft and travel claims rise.",
    target: 1000000,
  },
  {
    years: 10,
    seed: 91,
    title: "The CEO",
    brief: "Manage motor losses and storm exposure as you expand.",
    target: 7000000,
  },
  {
    years: 20,
    seed: 501,
    title: "The Tycoon",
    brief: "Protect decades of profit against repeated shocks.",
    target: 14000000,
  },
] as const;
export function rankedSeed(years: number) {
  const challenge = challenges.find((c) => c.years === years);
  if (!challenge) throw Error("Invalid ranked horizon");
  return challenge.seed;
}
export const sandboxFields = [
  "cash",
  "reputation",
  "products",
  "salary",
  "overhead",
  "reserveRate",
  "fraud",
  "capacity",
  "catSeverity",
  "trendStrength",
  "pileupChance",
  "spreeChance",
  "epidemicChance",
] as const;
export const extremes: Record<string, Params> = {
  "Capital squeeze": {
    cash: 3000000,
    reserveRate: 0.5,
    salary: 80000,
    overhead: 250000,
    reputation: 0,
  },
  "Catastrophe season": {
    catSeverity: 10,
    pileupChance: 1,
    spreeChance: 1,
    epidemicChance: 1,
    fraud: 0.15,
    trendStrength: 1.5,
  },
  "Easy growth": {
    cash: 10000000,
    reputation: 100,
    capacity: 8,
    salary: 40000,
    overhead: 50000,
    reserveRate: 0.1,
    fraud: 0.03,
    catSeverity: 0,
    pileupChance: 0,
    spreeChance: 0,
    epidemicChance: 0,
    trendStrength: 0.5,
  },
};

export type Setup = {
  name: string;
  years: number;
  mode: "ranked" | "sandbox";
  settings?: Params;
};
export function startCompany(setup: Setup, seed: number, id: string) {
  const { mode, years } = setup;
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff || !id)
    throw Error("Choose a positive 32-bit seed.");
  if (
    !Number.isInteger(years) ||
    years < 1 ||
    years > 25 ||
    (mode === "ranked" && !horizons.some((n) => n === years))
  )
    throw Error("Invalid campaign length.");
  const params: Params = { ...defaults, years };
  if (mode === "sandbox")
    for (const k of sandboxFields) {
      const value = setup.settings?.[k] ?? defaults[k],
        { min, max } = balance.values[k];
      if (
        !Number.isFinite(value) ||
        value < min ||
        value > max ||
        (["products", "capacity"].includes(k) && !Number.isInteger(value))
      )
        throw Error("Invalid value for " + k);
      params[k] = value;
    }
  const game = create(seed, params);
  game.campaign = {
    id,
    mode,
    years,
    name: setup.name.trim().slice(0, 40) || "Valdoria Mutual",
    started: Date.now(),
  };
  return game;
}

// Annual close resets the ledger. A mid-year failure reports the partial
// ledger without closing it, so use only the closed years plus that ledger.
export function totals(g: Game) {
  const t = {
    premium: g.y.premium,
    claims: incurred(g.y),
    costs: g.y.costs,
    investments: g.y.investments,
  };
  for (const r of g.reports.slice(0, g.period)) {
    t.premium += r.premium;
    t.claims += r.claims;
    t.costs += r.costs;
    t.investments += r.investments;
  }
  return {
    ...t,
    underwriting: Math.round((t.premium - t.claims - t.costs) * 100) / 100,
    profit:
      Math.round((t.premium - t.claims - t.costs + t.investments) * 100) / 100,
  };
}
export function result(g: Game) {
  const c = g.campaign;
  if (!c) throw Error("Company has no campaign.");
  const t = totals(g);
  const completed =
    g.day === 365 * c.years &&
    ["The trusted giant", "The quiet survivor", "The ruthless empire"].includes(
      g.ending,
    );
  const official =
    c.mode === "ranked" &&
    horizons.some((n) => n === c.years) &&
    g.seed === rankedSeed(c.years) &&
    g.balanceVersion === balance.version &&
    Object.entries(defaults).every(
      ([k, v]) =>
        g.initial[k] === (k === "years" ? c.years : v) &&
        g.p[k] === g.initial[k],
    );
  const reason = !completed
    ? g.ending || "Retired"
    : !official
      ? c.mode === "sandbox"
        ? "Sandbox"
        : "Other ruleset"
      : g.period !== c.years || g.reports.length !== c.years || g.reports.some(r => !(r.premium > 0))
        ? "Earn premiums every year"
        : !g.policies
          ? "No active policies at finish"
          : !(t.underwriting > 0)
            ? "No underwriting profit before investment returns"
            : "";
  return {
    ...c,
    ...t,
    seed: g.seed,
    version: g.balanceVersion,
    day: g.day,
    ending: g.ending || "Retired",
    completed,
    eligible: !reason,
    reason,
    office: g.office,
    policies: g.policies,
    capital: capital(g),
    cash: g.cash,
    invested: invested(g),
    required: required(g),
    solvency: ratio(g),
    rep: g.rep,
    ethics: g.ethics,
    step: g.step,
  };
}
export type Result = ReturnType<typeof result>;
export function leaderboard(rows: Result[], years: number, version: string) {
  return rows
    .filter((r) => r.eligible && r.years === years && r.version === version)
    .sort(
      (a, b) => b.profit - a.profit || (a.finished ?? 0) - (b.finished ?? 0),
    );
}
