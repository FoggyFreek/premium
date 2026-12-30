import type { Product, Person } from "./model";
import { bikeTheft, stolenValue } from "./bikes";
import type { Contract } from "./insuredValue";
import { perils, objectRisk } from "./risk";
import type { Params } from "./core";
import {
  standard,
  exceed,
  expectedPayout,
  baseFrequency,
  householdFactor,
  validLocalPrices,
} from "./formulas";

export type Module = {
  id: string;
  mode: "included" | "optional";
  limit: number;
  price: number;
  byObject?: number[];
};
export type ModuleSpec = {
  id: string;
  name: string;
  peril: number;
  limit: number;
  price: number;
  kind: "main" | "raise" | "item";
  note: string;
};
const maxima = [
  [20000, 1000, 15000],
  [7500, 10000, 1000],
  [2000, 2500, 500],
  [25000, 2500, 1000],
  [10000, 20000, 20000],
  [10000, 30000, 150000],
  [15000, 10000, 30000],
  [25000, 100000, 10000],
];
// Stable IDs, independent of display order. Extensions insure a subset of
// the parent peril's incidents, never a second claim on the same event.
const extras: [string, string, number, number, number, string, boolean?][][] = [
  [
    [
      "auto-plus",
      "Theft Plus",
      2,
      35000,
      30,
      "Higher limit for stolen vehicles.",
      true,
    ],
  ],
  [
    [
      "gear",
      "Rider gear",
      0,
      1000,
      9,
      "Helmets and clothing damaged in an accident.",
    ],
  ],
  [
    [
      "bike-plus",
      "Theft Plus",
      0,
      5000,
      30,
      "Higher theft limit for the insured bicycle.",
      true,
    ],
  ],
  [
    [
      "winter",
      "Winter sports",
      0,
      10000,
      14,
      "Medical treatment after a skiing accident.",
    ],
    [
      "electronics",
      "Electronics",
      2,
      1200,
      8,
      "Raises the €500 phone limit within baggage.",
    ],
    [
      "hire",
      "Car hire excess",
      1,
      1000,
      8,
      "Non-refundable rental excess on cancellation.",
    ],
    [
      "bag-plus",
      "Baggage Plus",
      2,
      2500,
      8,
      "Raises the baggage limit and phone sublimit to €1,200.",
      true,
    ],
  ],
  [
    [
      "contents",
      "Camper contents",
      2,
      1500,
      12,
      "Portable inventory stolen from the vehicle.",
    ],
  ],
  [
    [
      "ground",
      "Groundwater",
      0,
      5000,
      24,
      "Rising groundwater within water damage.",
    ],
  ],
  [
    [
      "jewels",
      "Valuables",
      0,
      5000,
      18,
      "Raises the €1,000 jewellery limit within burglary.",
    ],
  ],
  [
    [
      "loan",
      "Borrowed goods",
      0,
      2500,
      8,
      "Accidental damage to borrowed property.",
    ],
  ],
];
export const catalogue: ModuleSpec[][] = perils.map((names, line) => [
  ...names.map((name, k): ModuleSpec => ({
    id: "p" + k,
    name,
    peril: k,
    limit: maxima[line][k],
    price: [
      [80, 18, 40],
      [55, 38, 12],
      [48, 27, 9],
      [60, 18, 12],
      [45, 65, 58],
      [38, 52, 115],
      [33, 24, 52],
      [18, 26, 10],
    ][line][k],
    kind: "main",
    note:
      line === 3 && k === 2
        ? "Personal belongings only. Phones up to €500."
        : line === 6 && k === 0
          ? "Jewellery up to €1,000."
          : "Maximum per incident before excess.",
  })),
  ...extras[line].map(
    ([id, name, peril, limit, price, note, raise]): ModuleSpec => ({
      id,
      name,
      peril,
      limit,
      price,
      note,
      kind: raise ? "raise" : "item",
    }),
  ),
]);
export const moduleOf = (
  s: ModuleSpec,
  mode: Module["mode"] = "included",
): Module => ({ id: s.id, mode, limit: s.limit, price: s.price });
export function schedule(p: Params, line: number) {
  return {
    ...standard(p, line),
    modules: catalogue[line].slice(0, 3).map((s) => moduleOf(s)),
  };
}
export function validSchedule(line: number, x: Product) {
  const ms = x.modules;
  if (
    !catalogue[line] ||
    (x.regions !== undefined &&
      (!Array.isArray(x.regions) || !x.regions.every(Number.isFinite))) ||
    (x.localPrices !== undefined && !validLocalPrices(x.localPrices)) ||
    (x.measures !== undefined && !Array.isArray(x.measures)) ||
    !Array.isArray(ms) ||
    !ms.length ||
    new Set(ms.map((m) => m?.id)).size !== ms.length ||
    !Number.isFinite(x.base) ||
    x.base < 1 ||
    x.base > 1e6 ||
    !Number.isFinite(x.cover) ||
    x.cover < 0.1 ||
    x.cover > 1 ||
    !Number.isInteger(x.excess) ||
    x.excess < 0 ||
    x.partner !== undefined ||
    x.settles ||
    x.bind ||
    !ms.some((m) => m?.mode === "included")
  )
    return false;
  return ms.every((m) => {
    const s = catalogue[line].find((s) => s.id === m?.id);
    if (
      !s ||
      !["included", "optional"].includes(m.mode) ||
      !Number.isInteger(m.limit) ||
      m.limit <= x.excess ||
      m.limit > 10000000 ||
      !Number.isInteger(m.price) ||
      m.price < 1 ||
      m.price > 100000
    )
      return false;
    if (
      m.byObject !== undefined &&
      (!Array.isArray(m.byObject) ||
        m.byObject.length !== 4 ||
        !m.byObject.every((v) => Number.isInteger(v) && v > 0 && v <= 100000))
    )
      return false;
    if (s.kind === "main") return true;
    const parent = ms.find((v) => v.id === "p" + s.peril);
    if (!parent || (parent.mode === "optional" && m.mode === "included"))
      return false;
    if (
      (m.id === "electronics" && ms.some((v) => v.id === "bag-plus")) ||
      (m.id === "ground" && x.measures?.includes("home-ground"))
    )
      return false;
    return s.kind === "raise"
      ? m.limit > parent.limit
      : m.limit <= parent.limit &&
          m.limit * x.cover > x.excess &&
          m.limit > defaultItem(line, s.peril);
  });
}
const defaultItem = (l: number, k: number) =>
  l === 3 && k === 2 ? 500 : l === 6 && k === 0 ? 1000 : 0;
export const itemName = (line: number, k: number) =>
  line === 3 && k === 2
    ? "phone"
    : catalogue[line].find((s) => s.kind === "item" && s.peril === k)?.id;
export function limitOf(x: Product, l: number, k: number, item?: string) {
  if (!x.modules) return Infinity;
  const base = x.modules.find((m) => m.id === "p" + k);
  if (!base) return 0;
  const ext = x.modules.find((m) =>
    catalogue[l].some(
      (s) => s.id === m.id && s.kind !== "main" && s.peril === k,
    ),
  );
  const raised =
    ext && catalogue[l].some((s) => s.id === ext.id && s.kind === "raise");
  const limit = raised ? ext!.limit : base.limit;
  if (!item) return limit;
  const sub =
    ext?.id === "bag-plus"
      ? 1200
      : ext && !raised
        ? ext.limit
        : defaultItem(l, k);
  // Item limits precede reimbursement. The incident maximum follows it.
  return Math.min(limit, sub * x.cover);
}
export function settleLoss(
  x: Product,
  l: number,
  k: number,
  gross: number,
  item?: string,
) {
  return Math.round(
    Math.max(0, Math.min(gross * x.cover, limitOf(x, l, k, item)) - x.excess),
  );
}
// Mean already includes reimbursement. A bounded stop loss is the
// difference of the two unlimited stop losses at the excess and limit.
export function expectedLoss(
  x: Product,
  l: number,
  k: number,
  mean: number,
  sigma: number,
  count = false,
) {
  if (bikeTheft(l, k)) {
    const payout = Math.round(
      Math.max(0, Math.min(mean, limitOf(x, l, k)) - x.excess),
    );
    return count ? Number(payout > 0) : payout;
  }
  const tail = count ? exceed : expectedPayout;
  if (!x.modules) return tail(mean, x.excess, sigma);
  const layer = (limit: number) =>
    limit <= x.excess
      ? 0
      : Math.max(
          0,
          tail(mean, x.excess, sigma) -
            (count ? 0 : expectedPayout(mean, limit, sigma)),
        );
  const base = layer(limitOf(x, l, k));
  const item = itemName(l, k);
  return item ? 0.8 * base + 0.2 * layer(limitOf(x, l, k, item)) : base;
}
function grossLoss(
  p: Params,
  x: Contract,
  a: Person,
  k: number,
  severity: number,
) {
  return bikeTheft(a.line, k)
    ? stolenValue(a, severity, x.insuredValue)
    : p["sev" + a.line] * a.value * a.local.severity[k] * severity;
}
function annualCost(
  p: Params,
  x: Product,
  a: Person,
  k: number,
  risk: ReturnType<typeof objectRisk>,
) {
  const l = a.line,
    mean = grossLoss(p, x, a, k, risk.sev[k]) * x.cover;
  return (
    risk.weights[k] * a.local.history[k] * expectedLoss(x, l, k, mean, p.sigma)
  );
}
// Buyers value each benefit using historical risk. No live hazards,
// future trends, or additional random draws.
export function selectTerms(p: Params, x: Product, a: Person): Product {
  if (!x.modules) return x;
  const modules = x.modules.filter((m) => m.mode === "included");
  const terms: Product = { ...x, modules };
  const risk = objectRisk(x, a);
  for (const s of catalogue[a.line]) {
    const m = x.modules.find((m) => m.id === s.id && m.mode === "optional");
    if (
      !m ||
      (s.kind !== "main" && !modules.some((v) => v.id === "p" + s.peril))
    )
      continue;
    const old = annualCost(p, terms, a, s.peril, risk);
    const price = m.byObject?.[a.segment] ?? m.price;
    modules.push({ id: m.id, limit: m.limit, mode: m.mode, price });
    const change = annualCost(p, terms, a, s.peril, risk) - old;
    const willingness =
      ((change * p["freq" + a.line] * 1.8) / a.care) *
        (a.line === 3 ? 0.6 + a.travel : 1) +
      s.price * 0.35;
    if (willingness < price * householdFactor(x, a) * a.sensitivity)
      modules.pop();
  }
  terms.declined = x.modules
    .filter(
      (m) => m.mode === "optional" && !modules.some((held) => held.id === m.id),
    )
    .map((m) => m.id);
  return terms;
}
// Historical pure cost, excluding fraud and current events. Attribute only the
// marginal cost of a rider to it, so each peril contributes once to the total.
export function moduleEstimate(p: Params, x: Product, a: Person, m: Module) {
  const spec = catalogue[a.line].find((s) => s.id === m.id)!;
  const k = spec.peril;
  const risk = objectRisk(x, a);
  const cost = (terms: Product) =>
    baseFrequency(p, a, terms) * annualCost(p, terms, a, k, risk);
  const basic = cost({
    ...x,
    modules: x.modules!.filter((t) => t.id === "p" + k),
  });
  return spec.kind === "main" ? basic : Math.max(0, cost(x) - basic);
}
export function protectionShare(p: Params, x: Product, a: Person) {
  const risk = objectRisk(x, a);
  let full = 0,
    net = 0;
  for (let k = 0; k < 3; k++) {
    full +=
      risk.weights[k] * a.local.history[k] * grossLoss(p, x, a, k, risk.sev[k]);
    net += annualCost(p, x, a, k, risk);
  }
  return full ? Math.min(1, net / full) : 0;
}
