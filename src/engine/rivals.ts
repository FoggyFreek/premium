import { random, streamSeed, world } from "./core";
import type { Game, Person } from "./model";

// Carrier IDs are household owners (1-based), not partner indices. Recreate
// the same four draws for every tender, review and report, including on reload.
export const carriers = world.partners
  .map((info, partner) => ({ ...info, partner }))
  .filter((info) => info.rival)
  .sort((a, b) => a.rival - b.rival);

export function rivalStrategy(seed: number, rival: number) {
  const rng = { rng: streamSeed({ seed, day: 0 }, 21, rival) };
  return {
    ambition: random(rng),
    margin: random(rng),
    appetite: random(rng),
    prevention: random(rng),
  };
}
export type Strategy = ReturnType<typeof rivalStrategy>;
export type Requirement = "open" | "repeat" | "proof";
export type RivalMove = {
  rival: number;
  line: number;
  kind:
    | "watch"
    | "war"
    | "raise"
    | "cut"
    | "repeat"
    | "proof"
    | "enterPrice"
    | "enterProfit"
    | "enterShare"
    | "challenge";
  before: number;
  after: number;
};
export type RivalReview = {
  day: number;
  observations: number;
  rules: Requirement[][];
  moves: RivalMove[];
  contest?: RivalMove;
};

// Only report preferences learned at staffed reviews. Published terms and
// price moves are public even if the player has never hired an analyst.
export function rivalReport(g: Game, rival: number) {
  const observed = g.rivalReview?.observations ?? 0;
  const s = rivalStrategy(g.seed, rival);
  return {
    ambition: observed >= 1 ? s.ambition : null,
    margin: observed >= 2 ? s.margin : null,
    appetite: observed >= 3 ? s.appetite : null,
    prevention: observed >= 4 ? s.prevention : null,
  };
}

// Carriers keen to shed exposure sell a larger book at a lower asking
// price and pause local quotes for longer after transferring it.
export function saleTerms(seed: number, rival: number) {
  const s = rivalStrategy(seed, rival);
  const urgency = (s.margin + s.prevention + 2 - s.ambition - s.appetite) / 4;
  return {
    size: 0.65 + 0.7 * urgency,
    price: 1.4 - 0.8 * urgency,
    days: Math.round(60 + 240 * urgency),
  };
}

// Only a completed transfer suspends quotes, in the sold region alone.
export function withdrawal(g: Game, rival: number) {
  const sale = g.offers[carriers[rival - 1].partner].sale;
  return sale?.until && g.day <= sale.until ? sale.until : undefined;
}

export function rivalTerms(g: Game, rival: number, line: number) {
  const o = g.offers[carriers[rival - 1].partner];
  const until = o.line === line ? withdrawal(g, rival) : undefined;
  const rule = g.rivalReview?.rules[rival - 1][line] ?? "open";
  const sole = g.rivalMarket.sole[line];
  return {
    rule,
    until,
    area: o.sale?.area ?? -1,
    offered: !sole || sole === rival,
  };
}

function quoteStatus(g: Game, a: Person, rival: number) {
  const { rule, until, area, offered } = rivalTerms(g, rival, a.line);
  if (!offered) return "closed";
  if (until && (area < 0 || a.area === area)) return "closed";
  if (rule === "repeat" && a.prior + a.history >= 2) return "closed";
  if (rule === "proof" && a.value > 1.2) return "proof";
  return "open";
}

// An unavailable carrier cannot win a lapse. If both turn the household
// away, it stays uninsured. A receipt is a burden, not an outright refusal.
export function rivalOptions(g: Game, a: Person) {
  const v = quoteStatus(g, a, 1);
  const h = quoteStatus(g, a, 2);
  const first = v === "closed" ? Infinity : g.rivals[0][a.line];
  const second = h === "closed" ? Infinity : g.rivals[1][a.line];
  const closed = Number(v === "closed") + Number(h === "closed");
  const competitor = closed === 2 ? -1 : first * 0.99 < second ? 1 : 2;
  const incumbent = a.owner === 1 ? first : a.owner === 2 ? second : 0;
  return {
    competitor,
    best: competitor === 1 ? first : second,
    incumbent: Number.isFinite(incumbent) ? incumbent : 0,
    closed,
    proof: Number(v === "proof") + Number(h === "proof"),
  };
}
