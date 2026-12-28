import { decimal, grouped, money } from "../../lib/format";
import type { Metric } from "../../lib/tutorial/metrics";

export function metricText(m: Metric, v: number) {
  if (m.format) return m.format(v);
  if (m.unit === "money") return money(v, true);
  if (m.unit === "percent") return grouped(Math.round(v)) + "%";
  return Math.abs(v) < 10 && !Number.isInteger(v)
    ? decimal(v, 1)
    : grouped(Math.round(v));
}
