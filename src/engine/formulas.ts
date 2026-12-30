// Pricing, demand and claims formulas. They read parameters and history and
// never change the game.
import world from "../config/world.json";
import { claimFrequencyFactor } from "./applicationRisk";
import { type Params, clamp } from "./core";
import { economicYear } from "./economy";
import type { Contract } from "./insuredValue";
import { bikeValue } from "./bikes";
import { marketLevel } from "./marketCycle";
import type { Product, Game, Person, LocalPrices } from "./model";
import { republic, published, yearOf } from "./republic";

export function standard(p: Params, line: number): Product {
  return {
    base: p["rate" + line],
    cover: 1,
    excess: p["excess" + line] ?? 0,
    proof: false,
    frame: false,
    wait: false,
    measures: [],
  };
}
// Regional pricing: a factor per province on top of the tariff, in 5% steps.
export const REGION_MIN = 0.7,
  REGION_MAX = 1.5,
  REGION_STEP = 0.05;
export const regionFactor = (
  x: Product,
  area: number,
  zone?: keyof LocalPrices,
) => (zone && x.localPrices?.[area]?.[zone]) ?? x.regions?.[area] ?? 1;
export const householdFactor = (x: Product, a: Person) =>
  regionFactor(x, a.area, a.city ? "city" : "towns");
export const sameRegionalPrices = (x: Product, y: Product) =>
  world.cities.every(
    (_, i) =>
      regionFactor(x, i) === regionFactor(y, i) &&
      regionFactor(x, i, "city") === regionFactor(y, i, "city") &&
      regionFactor(x, i, "towns") === regionFactor(y, i, "towns"),
  );
export const snapRegion = (v: number) =>
  Number.isFinite(v)
    ? clamp(
        Math.round(v / REGION_STEP) / Math.round(1 / REGION_STEP),
        REGION_MIN,
        REGION_MAX,
      )
    : 1;
export function validLocalPrices(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([area, prices]) =>
      world.cities.some((_, i) => String(i) === area) &&
      prices &&
      typeof prices === "object" &&
      !Array.isArray(prices) &&
      Object.keys(prices).length === 2 &&
      snapRegion(prices.city) === prices.city &&
      snapRegion(prices.towns) === prices.towns,
  );
}

// A local edit leaves the other price alone. A province edit moves both
// by the same number of percentage points, up to each tariff limit.
export function changeRegion(
  x: Product,
  area: number,
  value: number,
  zone?: keyof LocalPrices,
): Pick<Product, "regions" | "localPrices"> {
  const before = regionFactor(x, area);
  const target = snapRegion(value);
  const anchor = zone ? before : target;
  const regions = world.cities.map((_, i) =>
    i === area ? anchor : regionFactor(x, i),
  );
  const localPrices = { ...x.localPrices };
  function price(key: keyof LocalPrices) {
    const current = regionFactor(x, area, key);
    if (zone) return key === zone ? target : current;
    return snapRegion(current + (target - before));
  }
  const city = price("city"),
    towns = price("towns");
  if (city === anchor && towns === anchor) delete localPrices[area];
  else localPrices[area] = { city, towns };
  return {
    regions: regions.some((v) => v !== 1) ? regions : undefined,
    localPrices: Object.keys(localPrices).length ? localPrices : undefined,
  };
}

// Rivals see the population-weighted tariff, including any local splits.
export const effectiveBase = (x: Product, seed: number) =>
  x.base *
  world.cities.reduce((n, c, i) => {
    const prices = x.localPrices?.[i];
    if (!prices) return n + c.share * regionFactor(x, i);
    let total = 0,
      city = 0;
    for (const site of republic(seed).sites) {
      if (site.area !== i) continue;
      total += site.pop;
      if (site.kind === "city") city += site.pop;
    }
    return (
      n +
      (c.share * (prices.city * city + prices.towns * (total - city))) / total
    );
  }, 0);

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
export function marketRate(p: Params, line: number, risk: number) {
  return p["rate" + line] * clamp(1 + 0.65 * (risk - 1), 0.88, 1.18);
}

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
    marketRate(p, line, risk) *
    economicYear(seed, period).index *
    marketLevel(p, seed, line, day)
  );
}

export function marketDemand(g: Game, a: Person) {
  return (
    republic(g.seed).economy[yearOf(g.day)][a.area].demand[a.line] *
    economicYear(g.seed, g.period).demand
  );
}
export const collectionFee = (a: Person, count: number) =>
  a.missed >= 2 ? 25 * count : 0;
export function quote(p: Params, x: Product, a: Person) {
  // Only the player's regional rates vary the premium by location.
  return (
    (x.base + extraPrice(x)) *
    householdFactor(x, a) *
    (a.age < 25 ? p.younger : a.age > 69 ? p.older : 1) *
    (a.line === 2 ? 0.45 + bikeValue(a) / 2500 : 0.5 + 0.5 * a.value) *
    (a.history ? 1 + p.historyRate * Math.min(3, a.history) : 1 - p.noClaim) *
    (1 - p.excessDiscount * clamp(x.excess / p["sev" + a.line]))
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
// Historical frequency remains available for risk comparisons. Actual claims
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
  capital === required ? 100 : (100 * capital) / required;
export const nextStep = (s: number) => Math.min(world.steps.length - 1, s + 1);
export const regulatorFine = ({ annual, p }: Game, step: number) =>
  annual * Math.min(p.fineHigh, p.fineLow * (step - 1));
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
  return willing * baseDemand(p, perceived, market, value, propensity + 0.07);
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
export const extraPrice = (x: Product) =>
  x.modules?.reduce((n, m) => n + (m.mode === "optional" ? m.price : 0), 0) ??
  0;
