import { money, pct, rounded, decimal } from "../../lib/format";
import { world } from "../../engine/model";
import {
  ALL,
  PORTFOLIOS,
  buckets,
  focusFilters,
  focusLabel,
  type Focus,
  type Dim,
  type Metric,
} from "../../engine/analytics";
import { filterDims } from "../../engine/cohorts";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

// A product name can contain " / ", the same separator used between
// selections. Translate individual buckets before joining a multi-selection.
export function selectionLabel(focus: Focus) {
  if (!focus.multi)
    return focusLabel(focus)
      .split(" › ")
      .map((label) => tr(label))
      .join(" › ");
  const filters = focusFilters(focus);
  return filterDims
    .flatMap((dim) => {
      const values = filters[dim];
      if (!values?.length) return dim === "product" ? [tr("All products")] : [];
      const names = buckets(ALL, dim);
      return [values.map((i) => tr(names[i].label)).join(" / ")];
    })
    .join(" › ");
}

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
  if (unit === "freq") return decimal(n, 1) + "%";
  return rounded(n);
}

export const scopeName = (scope: number) =>
  scope === ALL
    ? "All products"
    : scope === PORTFOLIOS
      ? "Partner portfolios"
      : world.lines[scope];
