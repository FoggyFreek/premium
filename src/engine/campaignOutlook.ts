import { initiative } from "./initiatives";
import type { Game } from "./model";
import { agreementTerms, partnerRenewal } from "./partners";
import {
  forecastStrength,
  matchesPlan,
  plannedRun,
  shoppingChance,
  type Plan,
  type quotePlan,
} from "./prevention";
import { excluded } from "./risk";
import { buyer, competition, newBusinessSize, screen } from "./underwriting";
import { world, clamp } from "./core";
import { active, fits, salesChance, directReach } from "./partnerReach";
import { reput } from "./posting";
import { quote } from "./formulas";

// Compare the same book and current prices with and without a single draft.
// Only the draft changes over time. Do not simulate future events or draw a
// response. Applications and renewals assume eligible referrals go through.
export function campaignOutlook(
  g: Game,
  p: Plan,
  q: ReturnType<typeof quotePlan>,
) {
  const x = initiative[p.key];
  if (!q.peak || !(x.interest || x.retention || x.acquisition || x.rep)) return;
  const draft = plannedRun(g, p, q);
  draft.launched = true;
  draft.exposures = q.exposures;
  const preview = { ...g, prevention: [...g.prevention, draft] };
  const markets = world.lines.map((_, l) => competition(g, l));
  const sizes = world.lines.map((_, l) => newBusinessSize(g, l));
  const partners = g.offers.map((_, i) =>
    active(g, i) ? agreementTerms(g, i) : null,
  );
  let canSell = false;
  let shoppers = 0,
    applications = 0,
    renewals = 0,
    premium = 0;
  const days = Math.min(365, g.p.years * 365 - p.start + 1);
  for (let d = 0; d < days; d++) {
    draft.strength = forecastStrength(draft, g.day, p.start + d);
    if (!draft.strength) continue;
    preview.rep = g.rep;
    reput(preview, x.rep * draft.strength * Math.min(1, q.count / 1000));
    for (let id = (p.start + d - 1) % 365; id < g.agents.length; id += 365) {
      const a = g.agents[id],
        l = a.line,
        ours = a.owner === 0;
      if (!a.owns[l] || !matchesPlan(p, a, p.source)) continue;
      // Allow several partners to compete for the same prospect in order.
      let before = 1,
        after = 1;
      for (let i = 0; i < partners.length; i++) {
        const terms = partners[i];
        if (!terms || (a.agency && a.agency !== i + 1) || (ours && !a.agency))
          continue;
        if (
          excluded(g.offers[i].deal, l, a.segment) ||
          (!ours && !fits(world.partners[i], a))
        )
          continue;
        if (!ours && g.offers[i].reach) canSell = true;
        const chance = (state: Game) =>
          ours
            ? clamp(partnerRenewal(state, a, i).chance)
            : salesChance(state, a, i);
        const old = chance(g),
          next = chance(preview);
        if (p.source < 0 || p.source === i + 1) {
          const extra =
            (after * next - before * old) *
            (ours ? a.count : g.offers[i].count);
          if (ours) renewals += extra;
          else applications += extra;
          premium += extra * quote(g.p, terms, a);
        }
        before *= 1 - old;
        after *= 1 - next;
      }
      if (p.source > 0) continue;
      const old = shoppingChance(g, a),
        next = shoppingChance(preview, a);
      if (a.owner < 0 && !a.agency)
        shoppers += (before * (next - old) * g.p.population) / g.agents.length;
      const product = g.products[l];
      if (
        !product ||
        screen(a, g.rules, ours).mode === 2 ||
        excluded(product, l, a.segment)
      )
        continue;
      const reach = directReach(g, a);
      if (!reach) continue;
      if (!ours) canSell = true;
      const base = buyer(g, a, product, markets[l]);
      const offer = buyer(preview, a, product, markets[l]);
      const extra =
        (ours ? a.count : sizes[l]) *
        (directReach(preview, a) * next * offer.probability(product.base) -
          reach * old * base.probability(product.base));
      if (ours) renewals += extra;
      else applications += extra;
      premium += extra * quote(g.p, offer.terms, a) * offer.adjust;
    }
  }
  return { shoppers, applications, renewals, premium, canSell };
}
