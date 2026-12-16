import { money, pct, rounded } from "../../lib/format";
import { world } from "../../engine/model";
import { ALL, PORTFOLIOS, type Dim, type Metric } from "../../engine/analytics";

export const dimLabels: Record<Dim, string> = {
  product: "Product",
  province: "Province",
  channel: "Channel",
  age: "Age group",
  object: "Object type",
  peril: "Peril",
  partner: "Source book",
};

export function format(unit: Metric["unit"], n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (unit === "money") return money(n);
  if (unit === "pct") return pct(n);
  if (unit === "freq") return n.toFixed(1) + "%";
  return rounded(n);
}

export const scopeName = (scope: number) =>
  scope === ALL ? "All products" : scope === PORTFOLIOS ? "Partner portfolios" : world.lines[scope];
