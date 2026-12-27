import {
  filteredFocus,
  focusFilters,
  focusVec,
  M,
  metricById,
  period,
  studyMetrics,
  type Focus,
  type Month,
  type StudyMetric,
} from "./analytics";
import { world } from "./core";
import type { ActionOf } from "./model";

// Compare the same business and report months across provinces. One selected
// province is compared with its peers. A multi-selection limits both sides.
export function provinceGap(
  months: Month[],
  focus: Focus,
  metric?: StudyMetric,
) {
  if (focus.segment >= 0 || focus.peril >= 0 || !months.length) return;
  const filters = focusFilters(focus);
  const rows = world.cities.flatMap((_, area) => {
    if (
      filters.province &&
      filters.province.length > 1 &&
      !filters.province.includes(area)
    )
      return [];
    const local = filteredFocus({ ...filters, province: [area] });
    const v = period(months, (m) => focusVec(m, local));
    return v[M.claims] >= 8 ? [{ area, v }] : [];
  });
  for (const { id } of studyMetrics) {
    if (metric && id !== metric) continue;
    const { value } = metricById(id);
    for (const a of rows) {
      for (const b of rows) {
        if (focus.area >= 0 && a.area !== focus.area && b.area !== focus.area)
          continue;
        const high = value(a.v),
          low = value(b.v);
        if (high !== null && low !== null && high > 0 && high >= 1.2 * low)
          return {
            metric: id,
            high: a.area,
            low: b.area,
            excess: low > 0 ? Math.round((high / low - 1) * 100) : null,
          };
      }
    }
  }
}

export function pricingStudy(
  months: Month[],
  focus: Focus,
): ActionOf<"study"> | undefined {
  const gap = provinceGap(months, focus);
  if (!gap) return;
  return {
    kind: "study",
    focus: filteredFocus({
      ...focusFilters(focus),
      province: [gap.high, gap.low],
    }),
    metric: gap.metric,
    from: months[0].m,
    to: months.at(-1)!.m,
  };
}
