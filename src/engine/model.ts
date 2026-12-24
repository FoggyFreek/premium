import { claimFrequencyFactor } from "./applicationRisk";
import type { Office } from "./offices";
import type { CompanyLogo } from "../config/logos";
import type { Contract } from "./insuredValue";
import {extraPrice, type Module} from "./coverage";
import { underwritingRatio, lineLedger, type LineYear } from "./performance";
import { background, desk } from "./underwriting";
import { segmentOf, createTrends } from "./risk";
import {
  newCube,
  newMonth,
  type Month,
  type Study,
  type Focus,
  type StudyMetric,
} from "./analytics";
import { createOffers } from "./partners";
import { published, republic, siteOf, yearOf } from "./republic";
import { createSystems, fraudDown, fraudLevel, operationsPaused } from "./systems";
import { createMarketNews } from "./marketNews";
import { marketLevel } from "./marketCycle";
import { economicYear } from "./economy";
import { createAudit } from "./audit";
import { caseModifier } from "./interviewImpact";
import { impactHistory } from "./impact";
import { createReinsurance, type Election } from "./reinsurance";
import balance from "../../balance.json";
import world from "../config/world.json";
import events from "../config/events.json";
export { balance, world, events };
export type Params = Record<string, number>;
export const defaults: Params = Object.fromEntries(
  Object.entries(balance.values).map(([k, v]) => [k, v.start]),
);
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(n, b));
export function random(g: { rng: number }) {
  let x = g.rng | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  g.rng = x >>> 0;
  return g.rng / 4294967296;
}
export function normal(g: { rng: number }) {
  return (
    Math.sqrt(-2 * Math.log(random(g))) * Math.cos(2 * Math.PI * random(g))
  );
}
export type Product = {
  modules?: Module[];
  declined?: string[];
  base: number;
  cover: number;
  excess: number;
  proof: boolean;
  frame: boolean;
  wait: boolean;
  bundle: boolean;
  measures?: string[];
  // Optional price factor per province (index = area), 1 when unset.
  regions?: number[];
  // Partner portfolios: the partner's own terms, commission and delegated authority.
  partner?: number;
  commission?: number;
  bind?: boolean;
  settles?: boolean;
};
export function standard(p: Params, line: number): Product {
  return {
    base: p["rate" + line],
    cover: 1,
    excess: p["excess" + line] ?? 0,
    proof: false,
    frame: false,
    wait: false,
    bundle: false,
    measures: [],
  };
}
// Regional pricing: a factor per province on top of the tariff, in 5% steps.
export const REGION_MIN = 0.7,
  REGION_MAX = 1.5,
  REGION_STEP = 0.05;
export const regionFactor = (x: Product, area: number) =>
  x.regions?.[area] ?? 1;
export const snapRegion = (v: number) =>
  Number.isFinite(v)
    ? clamp(Math.round(v / REGION_STEP) / Math.round(1 / REGION_STEP), REGION_MIN, REGION_MAX)
    : 1;
// Base premium averaged over the provinces by population share.
export const effectiveBase = (x: Product) =>
  x.base *
  world.cities.reduce((n, c, i) => n + c.share * regionFactor(x, i), 0);

// Only completed years inform forecasts. The live claim process can run
// ahead of prices when a new era starts, then ease before prices come down.
export function marketFrequency(seed: number, line: number, period: number) {
  const { national } = republic(seed);
  const t = published(period);
  return (
    0.5 * national[t - 1][line] +
    0.3 * national[t - 2][line] +
    0.2 * national[t - 3][line]
  );
}

// Competitors pass through part of a persistent change in claims costs.
// Player tariffs remain under the player's control.
export function marketBase(
  p: Params,
  seed: number,
  line: number,
  period: number,
  day = period * 365,
): number {
  const risk = marketFrequency(seed, line, period);
  return (
    p["rate" + line] *
    economicYear(seed, period).index *
    clamp(1 + 0.65 * (risk - 1), 0.88, 1.18) *
    marketLevel(p, seed, line, day)
  );
}

export function marketDemand(g: Game, a: Person) {
  return (
    republic(g.seed).economy[yearOf(g.day)][a.area].demand[a.line] *
    economicYear(g.seed, g.period).demand
  );
}

export function people(seed: number, p: Params) {
  const gen = { rng: seed || 42 },
    r = () => random(gen),
    rep = republic(seed);
  const penetration = world.lines.map(
    () => p.insuredMin + r() * (p.insuredMax - p.insuredMin),
  );
  return Array.from({ length: Math.round(p.samples) }, (_, id) => {
    const u = r(),
      area = u < 0.37 ? 0 : u < 0.64 ? 1 : u < 0.79 ? 2 : 3;
    const age = 18 + Math.floor(r() * 53) + [0, 4, 14, 7][area],
      income = Math.round(15000 + r() * 60000 + (area === 0 ? 18000 : 0));
    // Each household lives in a settlement of the republic; its tariff basis
    // (one location factor per line) comes from that settlement's history.
    const household = 1 + Math.floor(r() * 5),
      site = siteOf(rep, seed, id, area),
      urban = rep.sites[site].urban,
      ratings = rep.basis[site],
      travel = r() * (area === 0 ? 1.5 : 1);
    const owns = [
      r() < 0.73,
      r() < 0.18,
      r() < 0.53,
      travel > 0.35,
      r() < 0.13,
      r() < 0.57,
      true,
      true,
    ];
    const line = Math.floor(r() * 8);
    const channel = r() < p.directShare ? 0 : r() < 0.8 ? 1 : 2;
    const insured = owns[line] && r() < penetration[line];
    return {
      id,
      slot: -1,
      ytdPaid: 0,
      lossYear: -1,
      priorEarned: 0,
      priorDays: 0,
      ytdReserve: 0,
      renewed: 0,
      area,
      site,
      ratings,
      local: rep.local[site][line],
      age,
      income,
      household,
      urban,
      travel,
      owns,
      line,
      channel,
      broker: channel === 0 ? 0 : 1 + Math.floor(r() * 3),
      shop: Math.floor(r() * 4),
      value: 0.7 + r() * 0.6,
      sensitivity: (0.6 + r() * 0.8) * Math.sqrt(50000 / income),
      care: 0.8 + r() * 0.4,
      caught: 0,
      // Partner index + 1 when a partner holds or manages this household.
      agency: 0,
      owner: insured ? 1 + Math.floor(r() * 2) : -1,
      years: 0,
      history: 0,
      service: 0,
      premium: 0,
      count: 0,
      joined: 0,
      paid: 0,
      claims: 0,
      frauds: 0,
    };
  }).map((a) =>
    Object.assign(a, background(seed, a.id, a.care), {
      segment: segmentOf(seed, a.id, a.line),
    }),
  );
}
export type Person = ReturnType<typeof people>[number];
export const collectionFee = (a: Person, count: number) =>
  a.missed >= 2 ? 25 * count : 0;
export function quote(p: Params, x: Product, a: Person) {
  // Tariffs charge part of the settlement's risk basis for the line.
  const location = Math.max(0.3, 1 + p.locationRating * (a.ratings[a.line] - 1));
  return (
    (x.base + extraPrice(x)) *
    regionFactor(x, a.area) *
    location *
    (a.age < 25 ? p.younger : a.age > 69 ? p.older : 1) *
    (0.5 + 0.5 * a.value) *
    (a.history ? 1 + p.historyRate * Math.min(3, a.history) : 1 - p.noClaim) *
    (1 - p.excessDiscount * clamp(x.excess / p["sev" + a.line])) *
    (x.bundle && a.owns.filter(Boolean).length > 3 ? 1 - p.bundle : 1)
  );
}
export function hazard(
  p: Params,
  cover: number,
  excess: number,
  severity: number,
) {
  return cover === 0
    ? p.uninsured
    : 1 + p.mh * cover - p.deduct * (excess / severity);
}
// Tariff frequency remains available for price comparisons. Actual claims
// and forecasts apply a distinct location factor to each peril instead.
export function frequency(p: Params, a: Person, x: Product) {
  return baseFrequency(p, a, x) * a.ratings[a.line];
}
export function baseFrequency(p: Params, a: Person, x: Contract) {
  const l = a.line;
  return (
    claimFrequencyFactor(x.screening) *
    ((p["freq" + l] * Math.max(0, hazard(p, x.cover, x.excess, p["sev" + l]))) /
      a.care) *
    (l === 3 ? 0.6 + a.travel : 1) *
    (x.proof ? p.proofFactor : 1) *
    (x.frame && l === 2 ? p.frameFactor : 1)
  );
}
export function detection(
  p: Params,
  level: number,
  skill: number,
  handler = 3,
) {
  return clamp(
    p.detect + p.system * level + p.skill * skill + 0.01 * (handler - 3),
    0,
    p.cap,
  );
}
export const solvency = (capital: number, required: number) =>
  (100 * capital) / required;
export const nextStep = (s: number) => Math.min(world.steps.length - 1, s + 1);
// Standard normal CDF, Abramowitz & Stegun 26.2.17.
function cdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail =
    (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 +
      t *
        (-0.356563782 +
          t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z < 0 ? tail : 1 - tail;
}

// Probability that lognormal damage with this mean exceeds the deductible.
export function exceed(mean: number, excess: number, sigma: number) {
  if (mean <= 0) return 0;
  if (excess <= 0 || sigma <= 0) return mean > excess ? 1 : 0;
  return cdf((Math.log(mean / excess) - sigma ** 2 / 2) / sigma);
}
// Expected positive part of lognormal covered damage minus the deductible.
// This matches the loss distribution in tick, before rounding and claim review.
export function expectedPayout(
  meanCovered: number,
  excess: number,
  sigma: number,
) {
  if (meanCovered <= 0) return 0;
  if (excess <= 0) return meanCovered;
  if (sigma <= 0) return Math.max(0, meanCovered - excess);
  const d = Math.log(meanCovered / excess) / sigma + sigma / 2;
  return clamp(meanCovered * cdf(d) - excess * cdf(d - sigma), 0, meanCovered);
}
export function protection(
  p: Params,
  cover: number,
  excess: number,
  severity: number,
) {
  if (severity <= 0 || cover <= 0) return 0;
  if (excess <= 0) return cover;
  return expectedPayout(severity * cover, excess, p.sigma) / severity;
}
// Price the same risk against the national rival average. The reputation
// adjustment tapers to zero at a 15% gap on either side of the market.
export function comparePrice(
  p: Params,
  price: number,
  market: number,
  rep: number,
) {
  const gap = price / market - 1;
  // Keep the maximum price edge smaller than the window so cutting the
  // premium still helps even when it reduces the reputation advantage.
  const close = Math.max(0, 1 - Math.abs(price - market) / (0.15 * market));
  const edge = (p.reputationEdge * (rep - 50)) / 50;
  const perceived = price - market * edge * close;
  const willing =
    price >= 1.5 * market ? 0 : (1 - (Math.max(0, gap) / 0.5) ** 2) ** 2;
  return { perceived, willing };
}
export function demand(
  p: Params,
  price: number,
  market: number,
  rep: number,
  value: number,
  propensity = 0.4,
) {
  if (price <= 0 || market <= 0) return 0;
  const { perceived, willing } = comparePrice(p, price, market, rep);
  return (
    willing * baseDemand(p, perceived, market, value, propensity + 0.07)
  );
}
export function baseDemand(
  p: Params,
  price: number,
  market: number,
  value: number,
  propensity = 0.4,
) {
  if (price <= 0 || market <= 0 || value <= 0) return 0;
  // Compare against a full-cover market quote. Full protection preserves baseline demand.
  const comparable = price / market / Math.pow(value, 0.8 + p.quality);
  return clamp(propensity * Math.pow(comparable, p.elasticity));
}
export type Active = {
  kind: string;
  area: number;
  end: number;
  sites?: number[];
  power?: number;
  hazard?: number;
  reinforced?: boolean;
  incident?: string;
};
export type Claim = {
  legal?: {
    units: number;
    flag: boolean;
    share: number;
    route?: "Internal" | "External" | "Delegated";
  };
  instant?: boolean;
  investigated?: boolean;
  filed?: number;
  valuation?: {eligible:number; share:number; limit:number; excess:number; due:number};
  roof?: {limit:number;cover:number;excess:number;proof:boolean};
  allocation?: {main:string;extra?:string;base:number};
  coverageReason?: string;
  released?: number;
  treatyYear?: number;
  coveredShare?: number;
  id: number;
  hazard?: number;
  agent: number;
  area: number;
  site?: number;
  line: number;
  amount: number;
  paid?: number;
  score: number;
  day: number;
  status: string;
  fraud: string;
  shop: number;
  peril?: number;
  // Partner portfolio the claim belongs to; due is set when the partner settles it.
  partner?: number;
  due?: number;
};
export type Report = {
  year: number;
  premium: number;
  claims: number;
  paid: number;
  costs: number;
  investments: number;
  profit: number;
  combined: number | null;
  cash: number;
  solvency: number;
  reputation: number;
  share: number;
  fraud: number;
  step: number;
  complaints: number;
  capital: number;
  ending: string;
};
export type Card = {
  hazard?: number;
  id: number;
  type: number;
  title: string;
  day: number;
  due: number;
};
export type Action =
  | { kind: "prevent"; plan: import("./prevention").Plan }
  | { kind: "stopPrevention"; id: number }
  | { kind: "reinsurance"; year: number; choice: Election }
  | { kind: "office"; city: number }
  | { kind: "branch"; area: number; level: 1 | 2 }
  | { kind: "product"; line: number; value: Product | null }
  | { kind: "region"; line: number; area: number; value: number }
  | { kind: "rule"; key: string; value: number }
  | { kind: "staff"; team: number; delta: number }
  | { kind: "dismissResignation"; team: number; day: number }
  | { kind: "trade"; sector: number; amount: number }
  | { kind: "short"; sector: number; amount: number }
  // Backlog edits replace waiting work only. Roadmaps remain for old replays.
  | { kind: "sprintCapacity"; value: number }
  | { kind: "backlog"; projects: string[] }
  | { kind: "hotfix"; system: number }
  | { kind: "respond"; id: number; choice: number; remember?: boolean }
  | { kind: "forgetResponse"; type: number }
  | { kind: "reinforce"; id: number }
  | { kind: "decide"; id: number; accept: boolean; condition?: boolean }
  | { kind: "claim"; id: number; choice: string }
  | { kind: "assess"; id:number; ruling:import("./assessment").Ruling }
  | { kind: "askClaim"; id: number; question: string }
  | { kind: "extendClaim"; id: number }
  | { kind: "decideClaim"; id: number; verdict: "grant" | "reject"; citation?: string }
  | { kind: "analyse" | "decline" | "terminate"; id: number }
  | { kind: "reviewPartner"; id: number }
  | {
      kind: "counterPartner";
      id: number;
      cuts: import("./partnerDeals").BidCuts;
      services?: import("./partners").Services;
    }
  | { kind: "renewPartner"; id: number; measures?: string[] }
  | { kind: "adjustPartner"; id: number; plan: import("./partners").PartnerPlan }
  | {
      kind: "accept";
      id: number;
      services?: { accept: boolean; claims: boolean };
    }
  | {
      kind: "study";
      intro?: boolean;
      focus: Focus;
      metric: StudyMetric;
      from: number;
      to: number;
    }
  | { kind: "tune"; key: string; value: number };
export const ledger = () => ({
  premium: 0,
  claims: 0,
  reserveChange: 0,
  costs: 0,
  investments: 0,
  claimCount: 0,
  frauds: 0,
  // Cost categories (see engine/statement.ts); sums to costs.
  items: {} as Record<string, number>,
});
type Headline = { day: number; headline: string; interview?: number };
export type Campaign = {
  id: string;
  name: string;
  mode: "ranked" | "sandbox";
  years: number;
  started: number;
  finished?: number;
  // Missing from companies founded before logos were added.
  logo?: CompanyLogo;
};

export function create(seed: number, params = defaults) {
  const p = { ...params },
    rng = { rng: seed ^ 0x7d162e39 || 1 };
  const agents = people(seed, p),
    offers = createOffers(seed, p, agents);
  const news = [
    "Valdoria opens its insurance market to new carriers",
    "Central bank sets the opening rate at 2%",
    "Population census reaches 4.2 million",
  ];
  return {
    seed,
    journal: undefined as import("./journal").Journal | undefined,
    balanceVersion: String(balance.version),
    campaign: null as Campaign | null,
    prevention: [] as import("./prevention").Run[],
    awareness: undefined as import("./awareness").Awareness | undefined,
    recentLosses: [] as import("./prevention").Loss[],
    reinsurance: createReinsurance(),
    impact: impactHistory(0, p.reputation),
    p,
    initial: { ...p },
    rng: rng.rng,
    agents,
    office: -1,
    offices: world.cities.map((): Office => ({ level: 0, opens: 0 })),
    day: 0,
    cash: p.cash,
    rep: p.reputation,
    ethics: p.ethics,
    step: p.mood,
    audit: createAudit(seed),
    complaints: 0,
    press: 0,
    whistle: 0,
    cooldown: 0,
    suspended: 0,
    weak: 0,
    streak: 0,
    ending: "",
    rules: { min: 18, max: 90, strict: 50, training: 0 } as Params,
    rd: createSystems(seed),
    easy: 0,
    ring: false,
    products: world.lines.map(() => null as Product | null),
    rivals: [1.03, 0.97].map((m) =>
      world.lines.map((_, i) => marketBase(p, seed, i, 0) * m),
    ),
    rivalRatios: [0.96, 0.98],
    book: [] as number[],
    policies: 0,
    annual: 0,
    fees: 0,
    // Parts of fees that are not broker commission.
    feeSplit: { devices: 0, partners: 0 } as {
      devices: number;
      partners: number;
      unpaid?: number;
    },
    // Liability policy counts delegated for binding and settlement, then legal work units.
    legal: {
      bound: 0,
      delegated: 0,
      credit: 0,
      internal: 0,
      external: 0,
      partner: 0,
    },
    exposure: 0,
    teams: world.teams.map(() => ({
      count: 0,
      hired: [] as number[],
      onboarding: [] as number[],
      skill: 3,
      load: 0,
      sick: 0,
      over: 0,
    })),
    resignations: [] as {
      team: number;
      day: number;
      tenure: number;
      workload: number;
      satisfaction: number;
      reason: string;
      hrSkill: number;
    }[],
    allocation: newAllocation(),
    shortBook: newShortBook(),
    insideUsed: false,
    lastInsideDay: -1,
    consultantDays: [] as number[],
    marketNews: createMarketNews(seed),
    stocks: world.sectors.map(() => ({
      price: 100,
      units: 0,
      short: undefined as { units: number; entry: number } | undefined,
      history: [] as number[],
      nextDraw: undefined as number | undefined,
    })),
    offers,
    trends: createTrends(seed, p),
    flagged: [] as string[],
    studies: [] as Study[],
    unlocked: [] as string[],
    insights: 0,
    measureLog: [] as { day: number; line: number; id: string; on: boolean }[],
    coverageTotals:{} as Record<number,import("./moduleBook").CoverageTotal>,
    moduleRows:{} as Record<string,import("./moduleBook").ModuleRow>,
    cube: newCube(),
    month: newMonth(0),
    months: [] as Month[],
    // Events in progress. Hazards from the republic's calendar name their settlements.
    active: [] as Active[],
    queue: [] as Claim[],
    // Newest first. Offline trials can disable interviews for their control run.
    interviews: [] as import("./interviews").Interview[] | null,
    lastBacklogNotice: 0,
    // Claims settled by partners with delegated claims authority.
    partnerQueue: [] as Claim[],
    // Policies bound by partners and claim exposure settled by partners.
    delegated: [0, 0],
    // Annual commission run-rate per partner agreement.
    partnerFees: world.partners.map(() => 0),
    recent: [] as Claim[],
    serial: 0,
    cards: [] as Card[],
    standing: {} as Record<number, { choice: number; uses: number }>,
    nextCard: p.review,
    news,
    newsArchive: news.slice().reverse().map((headline): Headline => ({
      day: 0,
      headline,
    })),
    period: 0,
    desk: desk(),
    contracts: {} as Record<number, Contract>,
    lines: lineLedger(),
    lineHistory: [] as LineYear[],
    y: ledger(),
    last: ledger(),
    reports: [] as Report[],
    totalProfit: 0,
    buffered: true,
    shockYears: 0,
  };
}
export type Game = ReturnType<typeof create>;
export function openInterview(g: Game) {
  const c = g.interviews?.[0];
  return c && !c.result ? c : undefined;
}
export function interviewDue(g: Game) {
  const c = openInterview(g);
  return !!c && !c.refusal && !g.ending && !operationsPaused(g);
}
export function inHouseReserve(g: Game) {
  const c=openInterview(g);
  const remaining=(q:Claim)=>q.amount-(q.released??0);
  const pending=c?remaining(c.claim)+(c.assessment?.linked??[]).reduce((n,q)=>n+remaining(q),0):0;
  return g.queue.reduce((sum,q)=>sum+q.amount,pending);
}
export const longWaitDays = 30;
export function overdueClaims(g: Game, days = g.p.late) {
  // The direct queue is ordered by arrival date, including after manual reviews.
  let low = 0, high = g.queue.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (g.day - g.queue[mid].day > days) low = mid + 1;
    else high = mid;
  }
  return low;
}
// Public attention grows with the backlog but widespread delays cannot
// erase the company's entire reputation in a few days.
export const dailyReputationLoss = (longWaits: number) =>
  Math.min(0.5, 0.025 * Math.sqrt(longWaits));
export const invested = (g: Game) =>
  g.stocks.reduce((v, s) => v + s.units * s.price, 0);
export const capital = (g: Game) => g.cash + invested(g);
export const equityCap = 0.35;
export const sectorCap = 0.15;
export const bondCap = 0.4;
export const bonds = (g: Game) => g.stocks[0].price * g.stocks[0].units;
export const equities = (g: Game) =>
  g.stocks.reduce((sum, s, i) => i ? sum + s.price * s.units : sum, 0);
export const tradeFee = 0.004;
export const shortCap = 0.15,
  shortSectorCap = 0.1,
  shortWatch = 0.1;
export const shortMargin = 0.6,
  shortStop = 0.25;
export const newShortBook = () => ({ gross: 0, fees: 0, borrow: 0, calls: 0 });
export const shortValue = (s: Game["stocks"][number]) =>
  (s.short?.units ?? 0) * s.price;
export const shorts = (g: Game) =>
  g.stocks.reduce((n, s) => n + shortValue(s), 0);
export const shortWatchActive = (g: Game) =>
  shorts(g) >= Math.max(1, capital(g) * shortWatch - 1e-6);
export const bondWeight = 0.03;
export const equityWeight = (g: Game) =>
  g.campaign?.mode === "ranked" ? balance.rankedEquityWeight : 0.15;
const bondRisk = (g: Game) => bonds(g) * bondWeight;
const equityRisk = (g: Game) => equities(g) * equityWeight(g);
export const investmentReserve = (g: Game) =>
  bondRisk(g) + equityRisk(g) + shorts(g) * shortMargin;
export const allocationDays = 90;
export const newAllocation = () => ({
  traded: -allocationDays, trimmed: 0,
});
export const lockedDays = (g: Game) =>
  g.campaign?.mode === "ranked" && g.allocation.traded !== g.day
    ? Math.max(0, g.allocation.traded + allocationDays - g.day) : 0;
export const equityLimit = (g: Game) =>
  Math.max(0, capital(g) * equityCap);
export const buyLimit = (g: Game, i: number) => {
  if (lockedDays(g) || g.stocks[i].short) return 0;
  const s = g.stocks[i], cap = i === 0 ? bondCap : sectorCap;
  // Both the fee and the new risk charge reduce available cash.
  return Math.max(0, Math.min(
    i === 0 ? Infinity : (equityLimit(g) - equities(g) - shorts(g)) / (1 + equityCap * tradeFee),
    (capital(g) * cap - s.units * s.price) / (1 + cap * tradeFee),
    (g.cash - required(g)) / (1 + tradeFee + (i === 0 ? bondWeight : equityWeight(g))),
  ));
};
export function shortLimit(g: Game, i: number) {
  const s = g.stocks[i];
  if (!s || !i || s.units || lockedDays(g)) return 0;
  const assets = capital(g),
    held = shorts(g);
  return Math.max(
    0,
    Math.min(
      (assets * shortSectorCap - shortValue(s)) /
        (1 + shortSectorCap * tradeFee),
      (assets * shortCap - held) / (1 + shortCap * tradeFee),
      (equityLimit(g) - equities(g) - held) / (1 + equityCap * tradeFee),
      (g.cash - required(g)) / (shortMargin + tradeFee),
    ),
  );
}
export function capitalRequirements(g: Game) {
  const base = g.p.reserveBase;
  const reserveShare = g.rules.reserve ? g.p.reserveShare : 1;
  const premiums = g.annual * g.p.reserveRate * reserveShare;
  const claims = inHouseReserve(g);
  const partnerClaims = (g.partnerQueue ?? []).reduce((sum, q) => sum + q.amount, 0);
  const credit = g.reinsurance.credit;
  const bondCharge = bondRisk(g);
  const equityCharge = equityRisk(g);
  const shortCharge = shorts(g) * shortMargin;
  const total = bondCharge + equityCharge + shortCharge + base + premiums + claims + partnerClaims - credit;
  return { base, reserveShare, premiums, claims, partnerClaims, credit, bondCharge, equityCharge, shortCharge, total };
}
export const required = (g: Game) => capitalRequirements(g).total;
export const ratio = (g: Game) => solvency(capital(g), required(g));
export const incurred = (y: ReturnType<typeof ledger>) =>
  y.claims + (y.reserveChange ?? 0);
export const combined = (y: ReturnType<typeof ledger>) =>
  underwritingRatio(y.premium, incurred(y), y.costs);
export const mood = (g: Game) =>
  g.step >= 3
    ? "Investigating"
    : g.step || g.press > 1 || ratio(g) < g.p.warning || shortWatchActive(g)
      ? "Watching"
      : "Calm";
export const skill = (g: Game, i: number) => {
  const t = g.teams[i];
  return t.count ? (t.skill * (1 - t.sick)) / Math.max(1, t.load) : 0;
};
// Share of fraud caught before the strictness setting.
export const baseDetection = (g: Game) =>
  fraudDown(g) ? 0 : detection(g.p, fraudLevel(g), skill(g, 2), skill(g, 1));
export function claimDetection(g: Game, line?: number, adjustment = 0) {
  const { p } = g;
  // Without the fraud system, automatic checks stop altogether.
  if (fraudDown(g)) return 0;
  return clamp(
    baseDetection(g) +
      ((g.rules.strict - 50) / 100) * p.falsePressure +
      (line === undefined ? 0 : caseModifier(g, "detection", line)) + adjustment,
    0,
    p.cap,
  );
}
export const market = (g: Game, l: number) =>
  (g.rivals[0][l] + g.rivals[1][l]) / 2;
export const ageBand = (n: number) =>
  n < 25 ? "18–24" : n < 40 ? "25–39" : n < 60 ? "40–59" : "60+";
export const dimensions = [
  "Province",
  "Product",
  "Age group",
  "Channel",
  "Broker",
  "Repair shop",
  "Month",
];
export function split(a: Person, d: string) {
  return [
    world.cities[a.area].label,
    world.lines[a.line],
    ageBand(a.age),
    world.channels[a.channel],
    world.brokers[a.broker],
    world.shops[a.shop],
    [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ][
      new Date(
        Date.UTC(2025, 0, 1 + (Math.max(0, a.joined - 1) % 365)),
      ).getUTCMonth()
    ],
  ][dimensions.indexOf(d)];
}
