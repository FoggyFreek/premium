// Reconstruct the seller's book before any player decisions. Only customers
// still insured in the final year are reserved for the portfolio transfer.
import { expectation } from "./analytics";
import { clamp, normal, random, streamSeed, world, type Params } from "./core";
import {
  type economicHistory,
  economicYear,
  yearCostPressure,
} from "./economy";
import { marketFrequency, marketRate, quote } from "./formulas";
import { marketLevel } from "./marketCycle";
import type { Person, Product } from "./model";
import {
  fits,
  partnerDemand,
  renewalProbability,
  saleProbability,
} from "./partnerReach";
import { HISTORY, republic, yearLabel } from "./republic";
import { saleTerms } from "./rivals";

// Careful households with a clean record score high.
const quality = (a: Person) =>
  (a.care - 1) / 0.2 -
  0.6 * a.prior -
  (a.missed >= 2 ? 0.5 : 0) -
  (a.verified ? 1 : 0);

// Split small differences with competitors. As the cost-based target moves
// further away, pass on less of the gap, approaching a 25% premium/discount.
function sellerTariff(target: number, market: number) {
  const gap = target / market - 1;
  return market * (1 + gap / (2 + 4 * Math.abs(gap)));
}

// Every world has its own version of each seller. One prices boldly and buys
// growth at a loss, another asks more than its risks need. The habit stays the
// same for every offer in that world, so the track record gives it away.
function pricingHabit(seed: number, i: number) {
  const rng = { rng: streamSeed({ seed, day: 0 }, 18, i) };
  const habit = Math.exp(0.2 * clamp(normal(rng), -1.5, 1.5));
  return (target: number, market: number) => {
    const ratio = (habit * sellerTariff(target, market)) / market;
    // Above 10% over the market, price rises level off towards 30%. Even an
    // expensive seller keeps enough customers for a book and follows its costs.
    return (
      market * (ratio > 1.1 ? 1.3 - 0.2 * Math.exp((1.1 - ratio) / 0.2) : ratio)
    );
  };
}

export function sellerBook(
  rng: { rng: number },
  seed: number,
  p: Params,
  agents: Person[],
  i: number,
  arrives: number,
  unit: Product,
  archive: ReturnType<typeof economicHistory>,
  sole = 0,
) {
  const info = world.partners[i],
    line = info.line;
  const rep = republic(seed);
  const tariff = pricingHabit(seed, i);
  const sales = { rng: streamSeed({ seed, day: arrives }, 16, i) };
  // Sample a wider audience than the normal book, so discounts can win
  // extra customers. Selection still favours the partner's preferred risks.
  const pool = agents.filter(
    (a) => !a.agency && a.owner !== 0 && fits(info, a),
  );
  const n = Math.min(
    pool.length,
    Math.max(1, Math.round(info.share * pool.length)),
  );
  const audience = pool
    .map((a) => ({
      a,
      k: Math.log(random(rng)) / Math.exp(1.5 * info.selection * quality(a)),
    }))
    .sort((x, y) => y.k - x.k)
    .slice(0, 2 * n)
    .map(({ a }, j) => {
      // Keep the original n carrier draws. Extra leads and customer choices
      // cannot reroll the seller's target, history noise or the next partner.
      const owner =
        info.rival || 1 + Math.floor(random(j < n ? rng : sales) * 2);
      const e = expectation(p, a, unit);
      return {
        a,
        owner,
        insured: false,
        quote: quote(p, unit, a),
        cost: e.cost.reduce((sum, v) => sum + v, 0),
        claims: e.claims.reduce((sum, v) => sum + v, 0),
      };
    });
  const target = clamp(info.target + 0.14 * normal(rng), 0.26, 1.2);
  const size =
    p.partnerBook *
    info.size *
    (info.rival ? saleTerms(seed, info.rival).size : 1) *
    (info.migration ? 1 : 1.75) *
    (0.85 + 0.3 * random(rng));
  const quoted = audience.reduce((sum, h) => sum + h.quote, 0);
  const cost = audience.reduce((sum, h) => sum + h.cost, 0);
  const period = archive.length - HISTORY;
  const national = marketFrequency(seed, line, period);
  const rate = marketRate(p, line, national);
  // Calibrate group size once at market parity, before any sales. Lost
  // customers must not increase the weight of the surviving households.
  const parity = (rate * quoted * n) / Math.max(1, audience.length);
  const count = clamp(
    Math.round(size / Math.max(1, parity)),
    1,
    Math.floor(p.population / p.samples),
  );
  // Run-off sellers replace departures before sale, then stop distributing.
  const retention = info.migration ? p.retention : info.retention;
  const growth = info.migration ? 1 : retention + info.growth;
  const last = Math.min(period, Math.floor((arrives - 1) / 365) - 1);
  let prior = 0,
    members = 0,
    units = 0,
    expected = 0;
  const history = Array.from({ length: info.years }, (_, y) => {
    const remaining = info.years - 1 - y;
    const t = last - remaining;
    const slot = HISTORY + t;
    // Some opening offers arrive in year two. For 2025 use the known
    // launch conditions only, never the unpublished regional outcomes.
    const year = archive[slot] ?? economicYear(seed, 0);
    const risk = marketFrequency(seed, line, t);
    const severity = 1 + yearCostPressure(year, line) / 100;
    const average =
      marketRate(p, line, risk) *
      year.index *
      marketLevel(p, seed, line, t * 365);
    const desired = quoted
      ? (cost * risk * severity) / (target * quoted)
      : average;
    const price = partnerDemand(
      p,
      tariff(desired, average),
      average,
      year.sensitivity,
    );
    // Calibrate leads, not sales. At parity, survivors and new buyers would
    // build up to the normal market share over this seller's track record.
    const normalBook = n / growth ** remaining;
    const reach =
      (normalBook - retention * prior) / Math.max(1, audience.length - prior);
    prior = normalBook;
    members = units = expected = 0;
    let claims = 0;
    for (const h of audience) {
      const regional =
        slot < archive.length ? rep.economy[slot][h.a.area].demand[line] : 1;
      const chance = h.insured
        ? renewalProbability(price, h.a, retention)
        : saleProbability(price, h.a, reach * year.demand * regional);
      h.insured = random(sales) < chance;
      if (!h.insured) continue;
      members++;
      units += h.quote;
      expected += h.cost;
      claims += h.claims;
    }
    const premium = Math.round(count * units * price.base);
    const noise = 2.2 / Math.sqrt(Math.max(4, count * claims * risk));
    const loss = units
      ? (expected * risk * severity) / (units * price.base)
      : 0;
    return {
      year: yearLabel(slot),
      policies: count * members,
      tariffRatio: price.ratio,
      premium,
      claims: Math.round(
        premium *
          clamp(loss * (1 - info.flatter) * (1 + noise * normal(rng)), 0.1, 2),
      ),
    };
  });
  for (const h of audience) {
    if (!h.insured) continue;
    h.a.agency = i + 1;
    h.a.owner = sole || h.owner;
  }
  // Offer amounts are in launch euros until publication. Price the actual
  // survivors and expose any shortfall against the seller's target to diligence.
  const pure = units ? (expected * national) / units : 0;
  const base = units ? tariff(pure / target, rate) : rate;
  return {
    base,
    count,
    members,
    policies: count * members,
    premium: count * units * base,
    loss: pure / base,
    history,
  };
}
