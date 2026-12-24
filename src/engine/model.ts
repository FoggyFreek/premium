import type { Office } from "./offices";
import type { CompanyLogo } from "../config/logos";
import type { Contract } from "./insuredValue";
import type { Module } from "./coverage";
import { lineLedger, type LineYear } from "./performance";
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
import { republic, siteOf } from "./republic";
import { createSystems } from "./systems";
import { createMarketNews } from "./marketNews";
import { createAudit } from "./audit";
import { impactHistory } from "./impact";
import { createReinsurance, type Election } from "./reinsurance";
import { balance, world, events, type Params, random, defaults } from "./core";
import type { Plan, Run, Loss } from "./prevention";
import type { Ruling } from "./assessment";
import type { BidCuts } from "./partnerDeals";
import type { Services } from "./partnerAgreements";
import type { PartnerPlan } from "./partnerReach";
import type { Journal } from "./journal";
import type { Awareness } from "./awareness";
import { marketBase } from "./formulas";
import { newAllocation, newShortBook, ledger } from "./state";
import type { CoverageTotal, ModuleRow } from "./moduleBook";
import type { Interview } from "./interviews";
export * from "./core";
export * from "./formulas";
export * from "./state";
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
  | { kind: "readPaper" | "closeAudit" }
  | { kind: "tune"; key: string; value: number };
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
