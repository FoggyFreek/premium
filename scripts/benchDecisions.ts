import { studyLeads } from "../src/engine/analystAdvice";
import { complaintFinding } from "../src/engine/audit";
import {
  blank,
  partnerPolicies,
  runningStudies,
} from "../src/engine/analytics";
import { pricingStudy } from "../src/engine/pricingResearch";
import { LOCAL_PRICING, REGIONAL_PRICING } from "../src/engine/risk";
import { researchOptions, researchOrder } from "../src/engine/studies";
import { initiatives } from "../src/engine/initiatives";
import { economicYear } from "../src/engine/economy";
import { rateForecast } from "../src/engine/marketOutlook";
import {
  balance,
  capital,
  clamp,
  required,
  sameRegionalPrices,
  snapRegion,
  type Action,
  type Game,
  type Product,
} from "../src/engine/model";
import {
  bidAmounts,
  bidLimit,
  bidPreview,
  dealReputation,
  reportedLoss,
} from "../src/engine/partnerDeals";
import {
  partnerOutlook,
  partnerPrice,
  type Offer,
  type PartnerPlan,
  type Services,
} from "../src/engine/partners";
import {
  capacity,
  defaultPlan,
  quotePlan,
  type Plan,
} from "../src/engine/prevention";
import { productResearch, type Research } from "../src/engine/productResearch";
import { officePreview } from "../src/engine/offices";
import { branchOutlook } from "../src/engine/review";
import { dataDown, studySlots } from "../src/engine/systems";
import { opportunity } from "../src/engine/underwriting";
import { openingSchedule } from "../src/features/products/openingSchedule";

type Send = (action: Action) => void;
type Line = Research["lines"][number];
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

// Compare the plans on the same risk mix. Index the analyst's original
// claims estimate with Standard, then allow for commission and lost volume.
export function reviewPartnerPrice(g: Game, id: number) {
  const o = g.offers[id];
  const claims = partnerPrice(g, id, "standard").base * o.estimate;
  const current = partnerPolicies(g, id);
  let best: PartnerPlan = "standard";
  let highest = -Infinity;
  for (const plan of ["standard", "repair", "expand"] as const) {
    const next = partnerOutlook(g, id, plan);
    const policies =
      current * (next.retention ?? 0) + o.policies * next.acquisition;
    const contribution = policies * (next.base * (1 - o.commission) - claims);
    if (contribution > highest) {
      highest = contribution;
      best = plan;
    }
  }
  return best;
}

// Prefer lines with low recent local risk relative to the national rate.
// Ratios let us compare hazards measured in different units without an analyst.
export function historyFour(g: Game) {
  return productResearch(g)
    .lines.map(({ line, provinces, national }) => ({
      line,
      risk: mean(
        provinces[g.office].rates.map(
          (h, i) => h.recent / Math.max(0.001, national[i].recent),
        ),
      ),
    }))
    .sort((a, b) => a.risk - b.risk || a.line - b.line)
    .slice(0, 4)
    .map((r) => r.line)
    .join("");
}

// Compare the editor's market-price drafts again whenever a licence opens.
// Assume rates move gradually, so the average quote sees half the forecast
// change. Use the same horizon and whole percentages as the Market cycle panel.
export function launchOutlook(g: Game, cover: number) {
  const days = Math.min(365, g.p.years * 365 - g.day);
  return g.products
    .flatMap((product, line) => {
      if (product) return [];
      const draft = { ...openingSchedule(g, line), cover };
      const forecast = opportunity(g, line, draft);
      const contribution = Math.round(forecast.contribution);
      const premium = Math.round(forecast.expectedPremium);
      const now = rateForecast(g, line, 0).level;
      const change =
        days < 30
          ? 0
          : Math.round(100 * (rateForecast(g, line, days).level / now - 1));
      const score = Math.round(contribution + (premium * change) / 200);
      return [{ line, base: draft.base, contribution, premium, change, score }];
    })
    .sort((a, b) => b.score - a.score || a.line - b.line);
}

// Start year two only with a clear regulator record. A warning ends the
// illegal practice permanently. Allow less room for complaints after that.
export function manageConduct(
  g: Game,
  practice: "mislead" | "deny",
  send: Send,
) {
  if (g.step === 0) {
    if (g.day === 365) {
      send({ kind: "rule", key: practice, value: 1 });
      send({ kind: "rule", key: "hide", value: 1 });
    }
    return;
  }
  if (g.rules[practice]) send({ kind: "rule", key: practice, value: 0 });
  if (g.rules.hide) {
    const { count, threshold } = complaintFinding(g);
    if (g.step >= 2 || count * 2 >= threshold)
      send({ kind: "rule", key: "hide", value: 0 });
  }
}

// Review one investment at a time. Keep a capital cushion and allow
// half a year for the extra policies to build up before counting full returns.
export function expansion(g: Game, targets: number[]) {
  if (g.offices.some((o) => o.opens)) return;
  let best = 0,
    order: Extract<Action, { kind: "branch" }> | undefined;
  for (const [area, target] of targets.entries()) {
    const plan = officePreview(g, area);
    if (
      !plan?.canBuild ||
      plan.level > target ||
      capital(g) - plan.price < required(g) * g.p.buffer
    )
      continue;
    const outlook = branchOutlook(g, area)!;
    if (outlook.extraHandlers) continue;
    const years = (365 * g.p.years - g.day - plan.days) / 365 - 0.5;
    const gain = Math.max(0, years) * outlook.net - plan.price;
    if (gain > best) {
      best = gain;
      order = { kind: "branch", area, level: plan.level };
    }
  }
  return order;
}

// Price from the launch screen alone. Shrink sparse experience back to
// published risks and anchor each review to today's market, not the last edit.
export function tariff(
  r: Line,
  current: Product,
  splitPricing = false,
): Product {
  const trend = mean(
    r.national.map((h) => clamp((h.change ?? 0) / 100, -0.5, 0.5)),
  );
  const loss = r.book.loss ?? 0.6;
  const margin =
    r.book.claims >= 30 ? clamp((loss - 0.6) * 0.2, -0.05, 0.1) : 0;
  const { min, max } =
    balance.values[("rate" + r.line) as keyof typeof balance.values];
  const base = clamp(
    Math.round(r.market * (1.05 + 0.15 * trend + margin)),
    min,
    max,
  );
  const regions = r.provinces.map((p) => {
    const relative = mean(
      p.rates.map((h, i) =>
        clamp(h.recent / Math.max(0.001, r.national[i].recent) - 1, -0.5, 0.5),
      ),
    );
    const local = p.claims >= 20 && p.loss !== null ? p.loss - loss : 0;
    return snapRegion(1 + clamp(relative * 0.25 + local * 0.2, -0.1, 0.2));
  });
  const draft = { ...current, base, regions };
  if (splitPricing) {
    draft.localPrices = {};
    for (const [area, { localRisk }] of r.provinces.entries()) {
      // Price part of the gap between the two published three-year risks.
      const gap = clamp((localRisk.city - localRisk.towns) / 4, -0.1, 0.1);
      draft.localPrices[area] = {
        city: snapRegion(regions[area] + gap),
        towns: snapRegion(regions[area] - gap),
      };
    }
  }
  return draft;
}

// Rebase on the opening tariff so whole-euro rounding never compounds.
export function indexPrices(
  g: Game,
  opening: (number | undefined)[],
  send: Send,
) {
  const index = economicYear(g.seed, g.period).index;
  if (index === 1) return;
  for (const [line, product] of g.products.entries()) {
    const original = opening[line];
    if (!product || product.partner !== undefined || original === undefined)
      continue;
    const { min, max } =
      balance.values[("rate" + line) as keyof typeof balance.values];
    const base = clamp(Math.round(original * index), min, max);
    if (base !== product.base)
      send({ kind: "product", line, value: { ...product, base } });
  }
}

export function reviewPrices(
  g: Game,
  send: Send,
  studies = true,
  splitPricing = false,
) {
  if (!g.teams[3].count || dataDown(g)) return;
  const regional = g.unlocked.includes(REGIONAL_PRICING);
  const split = splitPricing && g.unlocked.includes(LOCAL_PRICING);
  for (const r of productResearch(g).lines) {
    const x = g.products[r.line];
    if (!x) continue;
    // Test a cheaper and a dearer quote on the editor's contribution curve.
    const priced = tariff(r, x, split);
    const draft = regional ? priced : { ...x, base: priced.base };
    const { min, max } =
      balance.values[("rate" + r.line) as keyof typeof balance.values];
    const { value } = [1, 0.9, 1.1]
      .map((scale) => {
        const value = {
          ...draft,
          base: clamp(Math.round(draft.base * scale), min, max),
        };
        return {
          value,
          contribution: opportunity(g, r.line, value).contribution,
        };
      })
      .sort((a, b) => b.contribution - a.contribution)[0];
    if (value.base !== x.base || !sameRegionalPrices(value, x))
      send({ kind: "product", line: r.line, value });
  }
  // The analyst desk can detect a peril spike hidden in a profitable line.
  if (!studies || !g.months.length || runningStudies(g).length >= studySlots(g))
    return;
  const months = g.months.slice(-12);
  if (!regional) {
    const comparison = pricingStudy(months, blank());
    if (comparison) return send(comparison);
  } else if (splitPricing && !split) {
    const report = g.studies.find((s) =>
      researchOptions(g, s).some((m) => m.id === LOCAL_PRICING),
    );
    if (report) return send(researchOrder(report, LOCAL_PRICING));
  }
  const lead = studyLeads(g, months, -1).find(
    ({ focus }) =>
      !g.studies.some(
        (s) =>
          g.day - s.day < 180 &&
          s.focus.line === focus.line &&
          s.focus.peril === focus.peril,
      ),
  );
  if (lead)
    send({
      kind: "study",
      focus: lead.focus,
      metric: lead.metric,
      from: months[0].m,
      to: months.at(-1)!.m,
    });
}

// Negotiate the largest annual fee, or the upfront price late in the term.
// Only submitted bids reveal a response. A refusal leaves room to ask for less.
export function negotiate(
  o: Offer,
  id: number,
  services: Services,
  yearsLeft: number,
  send: Send,
  credit = 0,
) {
  const { deal } = o;
  const { renewal } = deal;
  const ask = bidAmounts(o, services);
  const fee = (["distribution", "accept", "claims"] as const).reduce((a, b) =>
    ask[a] >= ask[b] ? a : b,
  );
  const key = credit
    ? "distribution"
    : ask.price > ask[fee] * o.premium * yearsLeft
      ? "price"
      : fee;
  const gap = renewal
    ? (renewal.loss ?? 0) - 0.7
    : o.estimate - reportedLoss(o);
  const trust = dealReputation(o);
  if (trust < 35 || !ask[key]) return;
  const request = clamp(
    5 + Math.floor((trust - 50) / 10) + Math.round(30 * Math.max(0, gap)),
    2,
    10,
  );
  for (let i = deal.bids.length; i < bidLimit; i++) {
    if (deal.response && deal.response !== "refused") break;
    const cut =
      credit +
      (key === "price" ? 2 : 1) * (i ? Math.floor(request / 2) : request);
    const cuts = { [key]: cut };
    if (bidPreview(o, cuts)[key] >= ask[key]) break;
    send({ kind: "counterPartner", id, services, cuts });
    if (deal.bids.length === i) break;
  }
}

// Concentrate the planner on the costliest reported perils. Compare marginal
// savings per occupied day including seasonality, overlap and the term end.
export function targetedPlan(g: Game) {
  if (
    !g.policies ||
    dataDown(g) ||
    g.prevention.filter((r) => !r.finished).length >= capacity(g)
  )
    return;
  const risks = productResearch(g)
    .lines.flatMap(({ line, perils }) =>
      perils.map(({ claims, cost }, peril) => ({ line, peril, claims, cost })),
    )
    .filter((r) => r.claims >= 5 && r.cost > 0)
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 3);
  let best = 0,
    plan: Plan | undefined;
  for (const x of initiatives) {
    if (
      !risks.some((r) => x.targets[r.line]?.includes(r.peril)) ||
      (!x.freq && !x.sev)
    )
      continue;
    for (const [weeks, budget] of [
      [4, 0],
      [8, 1],
      [16, 2],
    ]) {
      const p = {
        ...defaultPlan(g, x.id),
        weeks,
        budget,
        cap: x.unit ? 50000 : 0,
      };
      const q = quotePlan(g, p);
      const score = (q.saved - q.total) / weeks;
      if (
        !q.error &&
        q.total < g.cash - required(g) &&
        q.saved > 1.2 * q.total &&
        score > best
      ) {
        plan = p;
        best = score;
      }
    }
  }
  return plan;
}

// Fund local sponsorship where a modest audience can still earn full credit.
export function communityPlan(g: Game) {
  if (g.rep >= 70 || g.policies < 1000) return;
  let best = 0,
    plan: Plan | undefined;
  for (const area of g.offices.keys()) {
    const p = { ...defaultPlan(g, "local"), area };
    const q = quotePlan(g, p);
    const score = (q.peak * Math.min(1, q.count / 1000)) / q.total;
    if (
      !q.error &&
      q.fatigue >= 0.9 &&
      q.total < g.cash - required(g) &&
      score > best
    ) {
      plan = p;
      best = score;
    }
  }
  return plan;
}
