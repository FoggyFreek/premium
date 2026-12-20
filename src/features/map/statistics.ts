import {
  familyInfo,
  familyIndex,
  HISTORY,
  hazardDay,
  nationalRate,
  provinceRate,
  type Family,
  type Republic,
  type Hazard,
  type Site,
} from "../../engine/republic";

export type Stat = "population" | Family;
export const stats: { id: Stat; unlock: number }[] = [
  { id: "population", unlock: 0 },
  { id: "theft", unlock: 0 },
  { id: "burglary", unlock: 0 },
  { id: "collision", unlock: 0 },
  { id: "crime", unlock: 0 },
  { id: "vandalism", unlock: 0 },
  { id: "personalAccident", unlock: 0 },
  { id: "propertyDamage", unlock: 0 },
  { id: "fire", unlock: 0 },
  { id: "waterDamage", unlock: 0 },
  { id: "flood", unlock: 0 },
  { id: "storm", unlock: 0 },
  { id: "hail", unlock: 0 },
  { id: "travelIncident", unlock: 0 },
  { id: "travelDisruption", unlock: 0 },
  { id: "fraud", unlock: 1 },
];
export const extras = [
  { id: "plains", label: "Flood plains", unlock: 0 },
  { id: "tracks", label: "Storm tracks", unlock: 0 },
  { id: "hazards", label: "Floods, fires & theft waves", unlock: 0 },
  { id: "book", label: "Your policies", unlock: 0 },
  { id: "rivals", label: "Competitor share", unlock: 1 },
  { id: "fraudsters", label: "Fraud signals", unlock: 3 },
] as const;
export type Extra = (typeof extras)[number]["id"];
export const statLabel = (s: Stat) => (s === "population" ? "Population" : familyInfo[s].label);
export const statShort = (s: Stat) => (s === "population" ? "Population" : familyInfo[s].short);
export const statUnit = (s: Stat) => (s === "population" ? "residents" : familyInfo[s].unit);
// Diverging scale against a reference: national rate (year view) or own 30-year average (trend view).
export const diverge = ["#1f5fa8", "#7aa9d6", "#bdb39c", "#e0877a", "#b3261e"];
// Population changes over a decade have a narrower range than incident rates.
export const thresholds = (stat: Stat) => stat === "population" ? [90, 97, 103, 110] : [67, 87, 115, 150];
export const bin = (r: number, stat: Stat) => {
  if (!Number.isFinite(r)) return 2;
  const i = thresholds(stat).findIndex((c) => r < c / 100);
  return i < 0 ? 4 : i;
};
export const hex = (c: string) => parseInt(c.slice(1, 7), 16);
export const footprint = (s: Site) => 4 + 3 * Math.sqrt(s.pop / 10000);

export const riskStroke = 3.63;
export const neutralRing = "#50565b";
// Keep the pin clearance fixed in pixels. Reduce crowding when the atlas shrinks.
export function populationRadius(residents: number, scale: number) {
  return 8 + 26 * Math.min(1, scale) * Math.sqrt(residents / 1_000_000);
}

export function pulseGeometry(inner: number, width: number, phase: number) {
  const stroke = Math.min(width, inner * 0.25);
  return { width: stroke, radius: inner * (0.65 + 0.35 * phase) - stroke / 2 };
}

// A settlement ID or an entire province. Pool exposure before comparing rates.
export type Scope = number | { province: number };

export function total(rep: Republic, stat: Stat, scope: Scope, t: number) {
  const counts = stat === "population" ? null : rep.counts[familyIndex[stat]];
  const count = (id: number) => (counts ? counts[id][t] : rep.popAt(id, t));
  if (typeof scope === "number") return count(scope);
  return rep.sites.reduce(
    (n, site) => (site.area === scope.province ? n + count(site.id) : n),
    0,
  );
}

export function value(rep: Republic, stat: Stat, scope: Scope, t: number) {
  if (stat === "population") return total(rep, stat, scope, t);
  const f = familyIndex[stat];
  return typeof scope === "number"
    ? rep.rates[f][scope][t]
    : provinceRate(rep, f, scope.province, t);
}
export function nationalValue(rep: Republic, stat: Stat, t: number) {
  return stat === "population"
    ? rep.sites.reduce((n, s) => n + rep.popAt(s.id, t), 0)
    : nationalRate(rep, familyIndex[stat], t);
}
// Compare the same geography in every year, including early, shorter windows.
export function trendOf(rep: Republic, stat: Stat, scope: Scope, t: number) {
  if (stat === "population")
    return (
      value(rep, stat, scope, t) /
      value(rep, stat, scope, Math.max(0, t - 10))
    );
  let recent = 0,
    long = 0;
  const from = Math.max(0, t - 2);
  const start = Math.max(0, t - 29);
  for (let k = start; k <= t; k++) {
    const rate = value(rep, stat, scope, k);
    if (k >= from) recent += rate / (t - from + 1);
    long += rate / (t - start + 1);
  }
  return long > 0 ? recent / long : NaN;
}

// A hazard is known once it has happened: in the history or earlier in play.
export const known = (h: Hazard, pub: number, day: number) =>
  h.t < pub || (h.t >= HISTORY && hazardDay(h) <= day);

export type Look = {
  demographic?: import("./demographics").DemographicData;
  stat: Stat;
  mode: "year" | "trend";
  t: number;
  extra: Record<Extra, boolean>;
  selected: Scope;
};
