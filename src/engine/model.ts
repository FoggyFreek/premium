import type { CompanyLogo } from "../config/logos";
import { createAccounts } from "./accounts";
import {
  newCube,
  newMonth,
  type Focus,
  type Month,
  type StudyMetric,
} from "./analytics";
import type { Ruling } from "./assessment";
import type { Awareness } from "./awareness";
import { balance, defaults, random, world, type Params } from "./core";
import type { Module } from "./coverage";
import { marketBase } from "./formulas";
import { impactHistory } from "./impact";
import type { Contract } from "./insuredValue";
import type { Interview } from "./interviews";
import { createInvestments } from "./investments";
import type { Journal } from "./journal";
import type { CoverageTotal, ModuleRow } from "./moduleBook";
import type { Office } from "./offices";
import type { Services } from "./partnerAgreements";
import type { BidCuts } from "./partnerDeals";
import type { PartnerPlan } from "./partnerReach";
import { createOffers } from "./partners";
import { createPolicyBook } from "./policies";
import type { ProductLicence } from "./productLicences";
import type {
  Plan,
  Run as PreventionRun,
  Loss as RecentLoss,
} from "./prevention";
import { createRegulation } from "./regulation";
import { createReinsurance, type Election } from "./reinsurance";
import { republic, siteOf } from "./republic";
import type { RivalReview } from "./rivals";
import { newSeller } from "./rivalSales";
import { carriers } from "./rivals";
import { openingMarket } from "./rivalHistory";
import { createTrends, segmentOf } from "./risk";
import { bikeDetails } from "./bikes";
import { createStudies } from "./studies";
import { createSystems } from "./systems";
import { background, desk } from "./underwriting";
import { createWorkforce } from "./workforce";

export * from "./core";
export * from "./formulas";
export * from "./state";
export type LocalPrices = { city: number; towns: number };
export type Product = {
  modules?: Module[];
  declined?: string[];
  base: number;
  cover: number;
  excess: number;
  proof: boolean;
  frame: boolean;
  wait: boolean;
  measures?: string[];
  // Province slider, plus absolute factors for areas with separate prices.
  regions?: number[];
  localPrices?: Partial<Record<number, LocalPrices>>;
  // Partner portfolios: the partner's own terms, commission and delegated authority.
  partner?: number;
  commission?: number;
  bind?: boolean;
  settles?: boolean;
};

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
    // Historical risk comes from the household's settlement, one factor per line.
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
      city: rep.sites[site].kind === "city",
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
  }).map((a) => {
    const segment = segmentOf(seed, a.id, a.line);
    return Object.assign(a, background(seed, a.id, a.care), {
      segment,
      bike: a.line === 2 ? bikeDetails(seed, a.id, segment) : undefined,
    });
  });
}

export type Person = ReturnType<typeof people>[number];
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
  // For mass incidents, day is the report date and incidentDay is the loss date.
  incidentDay?: number;
  legal?: {
    units: number;
    flag: boolean;
    share: number;
    route?: "Internal" | "External" | "Delegated";
  };
  instant?: boolean;
  investigated?: boolean;
  filed?: number;
  // Direct policies without a module valuation.
  beforeDeductible?: number;
  valuation?: {
    eligible: number;
    share: number;
    limit: number;
    excess: number;
    due: number;
  };
  roof?: { limit: number; cover: number; excess: number; proof: boolean };
  allocation?: { main: string; extra?: string; base: number };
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
  // Closing unearned premium. Missing from years closed before it was recorded.
  unearned?: number;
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
  | { kind: "prevent"; plan: Plan }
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
  | { kind: "short"; sector: number; amount: number; stopPct?: number }
  // Backlog edits replace waiting work only. Roadmaps remain for old replays.
  | { kind: "sprintCapacity"; value: number }
  | { kind: "backlog"; projects: string[] }
  | { kind: "hotfix"; system: number }
  | { kind: "respond"; id: number; choice: number; remember?: boolean }
  | { kind: "forgetResponse"; type: number }
  | { kind: "reinforce"; id: number }
  | { kind: "decide"; id: number; accept: boolean; condition?: boolean }
  | { kind: "claim"; id: number; choice: string }
  | { kind: "assess"; id: number; ruling: Ruling }
  | { kind: "askClaim"; id: number; question: string }
  | { kind: "extendClaim"; id: number }
  | {
      kind: "decideClaim";
      id: number;
      verdict: "grant" | "reject";
      citation?: string;
    }
  | { kind: "analyse" | "decline" | "terminate"; id: number }
  | { kind: "reviewPartner"; id: number }
  | {
      kind: "counterPartner";
      id: number;
      cuts: BidCuts;
      services?: Services;
    }
  | { kind: "renewPartner"; id: number; measures?: string[] }
  | {
      kind: "adjustPartner";
      id: number;
      plan: PartnerPlan;
    }
  | {
      kind: "accept";
      id: number;
      services?: Services;
    }
  | {
      kind: "study";
      intro?: boolean;
      topic?: string;
      focus: Focus;
      metric: StudyMetric;
      from: number;
      to: number;
    }
  | { kind: "readPaper" | "closeAudit" }
  | { kind: "tune"; key: string; value: number };

export type ActionOf<K extends Action["kind"]> = Extract<Action, { kind: K }>;

type Headline = { day: number; headline: string; interview?: number };
type Campaign = {
  productLicences?: boolean;
  id: string;
  name: string;
  mode: "ranked" | "sandbox";
  years: number;
  started: number;
  finished?: number;
  // Missing from companies founded before logos were added.
  logo?: CompanyLogo;
};

// Domain factories create fresh state. Spreading them keeps the saved game
// and the shared Game type flat, including the fields used by older saves.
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
    journal: undefined as Journal | undefined,
    balanceVersion: String(balance.version),
    campaign: null as Campaign | null,
    prevention: [] as PreventionRun[],
    awareness: undefined as Awareness | undefined,
    recentLosses: [] as RecentLoss[],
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
    ...createRegulation(seed, p),
    streak: 0,
    ending: "",
    rules: { min: 18, max: 90, strict: 50, training: 0 } as Params,
    rd: createSystems(seed),
    easy: 0,
    ring: false,

    products: world.lines.map(() => null as Product | null),
    productLicence: undefined as ProductLicence | undefined,
    rivals: [1.03, 0.97].map((m) =>
      world.lines.map((_, i) => marketBase(p, seed, i, 0) * m),
    ),
    rivalRatios: [0.96, 0.98],
    rivalMarket: openingMarket(seed, p, agents),
    sellers: carriers.map(newSeller),
    rivalReview: null as RivalReview | null,
    ...createPolicyBook(),
    ...createWorkforce(),
    ...createInvestments(seed),
    offers,
    trends: createTrends(seed, p),

    ...createStudies(),
    coverageTotals: {} as Record<number, CoverageTotal>,
    moduleRows: {} as Record<string, ModuleRow>,
    cube: newCube(),
    month: newMonth(0),
    months: [] as Month[],

    // Events in progress. Hazards from the republic's calendar name their settlements.
    active: [] as Active[],
    incidentReports: [] as {
      claim: Claim;
      delegated: boolean;
      rng: number;
    }[],
    queue: [] as Claim[],
    // Newest first. Offline trials can disable interviews for their control run.
    interviews: [] as Interview[] | null,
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
    newsArchive: news
      .slice()
      .reverse()
      .map((headline): Headline => ({
        day: 0,
        headline,
      })),

    period: 0,
    desk: desk(),
    contracts: {} as Record<number, Contract>,
    ...createAccounts(),
    shockYears: 0,
  };
}

export type Game = ReturnType<typeof create>;
