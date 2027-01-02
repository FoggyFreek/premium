import { trackLapse } from "./analytics";
import { rivalOptions } from "./rivals";
import { misleadingSale } from "./conduct";
import { random, stream, world } from "./core";
import { historySeed } from "./eras";
import { quote } from "./formulas";
import type { Game, Person } from "./model";
import { marketAccess } from "./offices";
import { partnerTurn } from "./partners";
import { adjustBook, removeBookSlot, underwrite } from "./policies";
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
export { repriceRivals } from "./rivalReview";

// Most customers keep an eligible incumbent within their switching tolerance.
// The annual decision is independent of the player's reach and random streams.
function fallback(
  g: Game,
  a: Person,
  tolerance: number,
  options: ReturnType<typeof rivalOptions>,
) {
  const { competitor, incumbent, best } = options;
  if (!incumbent || incumbent > best * tolerance || competitor === a.owner)
    return competitor;
  const year = Math.floor(Math.max(0, g.day - 1) / 365);
  return historySeed(g.seed, "rival-lab/reshop/" + year, a.id) / 2 ** 32 < 0.12
    ? competitor
    : a.owner;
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
  if (!x || g.suspended > g.day || excluded(x, a)) {
    const options = rivalOptions(g, a);
    if (ours) {
      recordReview(
        g,
        l,
        expiring,
        !x ? "retired" : g.suspended > g.day ? "suspended" : "excluded",
      );
      trackLapse(g, a, a.count, via);
      adjustBook(g, a, -1);
      a.owner = options.competitor;
      a.years = 0;
      a.count = 0;
    } else a.owner = fallback(g, a, market.tolerance, options);
    return;
  }
  // A broken intake cannot quote: new customers go elsewhere, renewals still run.
  if (!ours && intakeDown(g)) {
    a.owner = fallback(g, a, market.tolerance, rivalOptions(g, a));
    return;
  }
  const condition = ours && g.contracts[a.id]?.screening?.condition;
  const { adjust, probability, terms, review, options } = buyer(
    g,
    a,
    x,
    market,
  );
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
      count: !ours
        ? newBusinessSize(g, l)
        : via >= 0 && !world.partners[via].rival
          ? batchSize(p)
          : a.count,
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
    a.owner = fallback(g, a, market.tolerance, options);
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
