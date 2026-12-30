import { create, type Game } from "./model";
import {
  horizons,
  marketShare,
  rankedBusinessReason,
  rankedScore,
  rankedSeed,
} from "../config/challenges";
import type { CompanyLogo } from "../config/logos";
import { type Params, defaults, balance } from "./core";
import {
  cumulativeCombined,
  totals,
  capital,
  invested,
  required,
  ratio,
} from "./state";
import { initialProducts } from "./productLicences";
export { totals } from "./state";
export { challenges, horizons, rankedSeed } from "../config/challenges";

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
  productLicences?: boolean;
  name: string;
  years: number;
  mode: "ranked" | "sandbox";
  logo?: CompanyLogo;
  settings?: Params;
};
export function rankedCash(years: number) {
  return years === 3 ? balance.rankedThreeYearCash : defaults.cash;
}

export function rankedParams(years: number): Params {
  return { ...defaults, years, cash: rankedCash(years) };
}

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
  const params: Params =
    mode === "ranked" ? rankedParams(years) : { ...defaults, years };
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
  const limited = mode === "sandbox" && setup.productLicences === true;
  if (limited) params.products = Math.min(params.products, initialProducts);
  const game = create(seed, params);
  game.campaign = {
    ...(limited && { productLicences: true }),
    id,
    mode,
    years,
    name: setup.name.trim().slice(0, 40) || "Valdoria Mutual",
    started: Date.now(),
    ...(setup.logo && { logo: setup.logo }),
  };
  return game;
}
export function result(g: Game) {
  const c = g.campaign;
  if (!c) throw Error("Company has no campaign.");
  const t = totals(g);
  const business = {
    years: c.years,
    marketShare: marketShare(g.policies, g.p.population),
    cumulativeCOR: cumulativeCombined(g),
  };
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
    Object.entries(rankedParams(c.years)).every(
      ([k, v]) => g.initial[k] === v && g.p[k] === g.initial[k],
    );
  const reason = !completed
    ? g.ending || "Retired"
    : !official
      ? c.mode === "sandbox"
        ? "Sandbox"
        : "Other ruleset"
      : g.period !== c.years ||
          g.reports.length !== c.years ||
          g.reports.some((r) => !(r.premium > 0))
        ? "Earn premiums every year"
        : rankedBusinessReason(business);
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
    ...business,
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
      (a, b) =>
        rankedScore(b.ethics, b.rep) - rankedScore(a.ethics, a.rep) ||
        b.profit - a.profit ||
        (a.finished ?? 0) - (b.finished ?? 0),
    );
}
