import { trackLapse } from "./analytics";
import { rivalSavings } from "./awareness";
import { misleadingSale } from "./conduct";
import { clamp, random, stream, world } from "./core";
import { effectiveBase, marketBase, quote } from "./formulas";
import type { Game, Person } from "./model";
import { marketAccess } from "./offices";
import { partnerTurn } from "./partners";
import { adjustBook, removeBookSlot, underwrite } from "./policies";
import { news } from "./posting";
import { shoppingChance } from "./prevention";
import { recordReview } from "./renewalReviews";
import { excluded } from "./risk";
import { intakeDown, networkDown } from "./systemStatus";
import {
  batchSize,
  buyer,
  competition,
  newBusinessSize,
  type Request,
} from "./underwriting";

export function repriceRivals(g: Game) {
  const { p } = g;
  if (g.day % Math.round(p.reprice) !== 0) return;
  stream(g, 6);
  const savings = rivalSavings(g);
  let war = -1,
    strongest = 0.5;
  g.rivals.forEach((prices, j) => {
    const aggression = j ? p.harbour : p.veritas;
    let loss = 0;
    for (let l = 0; l < prices.length; l++) {
      const base = marketBase(p, g.seed, l, g.period, g.day),
        product = g.products[l],
        tariff = product ? effectiveBase(product, g.seed) : base,
        // A small carrier cannot pull the whole market up by raising its
        // asking price. A 5% market share restores the full rival response.
        // Rivals answer lower rates once they lose enough customers to them.
        influence =
          tariff > base
            ? clamp(g.policies / (0.05 * p.population))
            : clamp(
                g.lines[l].active / ((p.priceWar ?? 0) * p.population || 1),
              ),
        target = influence === 1 ? tariff : base + (tariff - base) * influence;
      // Report the hardest-fought product once rivals follow at least halfway.
      if (tariff < base * 0.97 && influence >= strongest) {
        war = l;
        strongest = influence;
      }
      const saved = savings?.[j][l] ?? 0;
      const rate =
        g.rivalRatios[j] > p.raise
          ? prices[l] * 1.04
          : (base * (1 - aggression) + target * aggression) * (1 - saved / 2);
      prices[l] = clamp(
        rate * (0.99 + 0.02 * random(g)),
        base * 0.8,
        base * 1.25,
      );
      loss += (0.96 * base * (1 - saved)) / prices[l];
    }
    g.rivalRatios[j] = loss / prices.length;
  });
  news(g, "Veritas and Harbour Mutual publish new rates");
  if (war >= 0)
    news(g, "Price war · Rivals answer your low rates for " + world.lines[war]);
}

// Each household revisits its main line on the anniversary of its first quote.
function renew(g: Game, a: Person) {
  const { p } = g,
    l = a.line,
    x = g.products[l];
  if (!a.owns[l]) return;
  // Partner books renew, migrate or grow through their partner first.
  if (partnerTurn(g, a)) return;
  const ours = a.owner === 0,
    via = g.contracts[a.id]?.partner ?? -1;
  const expiring = a.count;
  // Reuse the shopping draw to distinguish people who would have shopped anyway.
  const shoppingRoll = a.owner < 0 ? random(g) : 0;
  if (a.owner < 0 && shoppingRoll > shoppingChance(g, a)) return;
  const campaignShopper = shoppingRoll > p.populationGrowth;
  const market = competition(g, l);
  const { competitor, rival, tolerance } = market;
  if (a.owner > 0 && rival * tolerance < g.rivals[a.owner - 1][l])
    a.owner = competitor;
  if (!x || g.suspended > g.day || excluded(x, l, a.segment)) {
    if (ours) {
      recordReview(
        g,
        l,
        expiring,
        !x ? "retired" : g.suspended > g.day ? "suspended" : "excluded",
      );
      trackLapse(g, a, a.count, via);
      adjustBook(g, a, -1);
      a.owner = competitor;
      a.years = 0;
      a.count = 0;
    } else if (a.owner < 0) a.owner = competitor;
    return;
  }
  // A broken intake cannot quote: new customers go elsewhere, renewals still run.
  if (!ours && intakeDown(g)) {
    a.owner = competitor;
    return;
  }
  const condition = ours && g.contracts[a.id]?.screening?.condition;
  const { adjust, probability, terms, review } = buyer(g, a, x, market);
  // Thin new direct quotes using the same acceptance draw. Partners already
  // had their turn and expiring customers always get their renewal quote.
  const chance =
    probability(x.base, 0, campaignShopper) *
    (ours ? 1 : marketAccess(g, a.area) * (networkDown(g) ? 0.5 : 1));
  if (ours) adjustBook(g, a, -1);
  let issued = false;
  const roll = random(g);
  if (roll < chance) {
    const q: Request = {
      id: ++g.desk.serial,
      agent: a.id,
      day: g.day,
      // New distribution changes prospect volume, never the number of
      // existing direct customers renewing on a single anniversary.
      count: !ours ? newBusinessSize(g, l) : via >= 0 ? batchSize(p) : a.count,
      premium: quote(p, terms, a) * adjust,
      terms: terms.modules ? structuredClone(terms) : { ...terms },
      claims: a.prior + a.history,
      verified: a.verified || a.caught > 0,
      reason: "",
      renewal: ours,
      ...(condition && { condition }),
      decision: "Pending",
    };
    if (g.rules.mislead) misleadingSale(g, a.id, q.count);
    if (g.rules.bias && a.age > 55) g.audit.evidence.surcharge += q.count;
    issued = underwrite(g, a, q, ours);
    if (issued && via >= 0) g.contracts[a.id].directSince = g.day;
  }
  if (ours)
    recordReview(
      g,
      l,
      expiring,
      roll < chance && !issued ? "declined" : review(roll, chance),
    );
  if (!issued) {
    if (ours) trackLapse(g, a, a.count, via);
    a.owner = competitor;
    a.years = 0;
    a.count = 0;
  }
  a.service *= 0.5;
}

export function renewPolicies(g: Game, dayOfYear: number) {
  for (let i = dayOfYear; i < g.agents.length; i += 365) {
    const a = g.agents[i],
      old = a.owner;
    stream(g, 7, i);
    renew(g, a);
    if (old === 0 && a.owner !== 0) removeBookSlot(g, a);
  }
}
