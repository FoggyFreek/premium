import { initiative } from "../../engine/initiatives";
import type { Filters } from "../../engine/cohorts";
import type { Game } from "../../engine/model";
import { monthLabel, monthOf, type Month } from "../../engine/analytics";
import { measureById } from "../../engine/risk";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function markers(
  g: Game,
  line: number,
  months: Month[],
  filters: Filters = {},
) {
  const shown = new Set(months.map((m) => m.m));
  const byMonth = new Map<number, string[]>();
  for (const e of g.measureLog) {
    if (line >= 0 && e.line !== line) continue;
    const m = monthOf(Math.max(1, e.day));
    if (!shown.has(m)) continue;
    const name = measureById.get(e.id)?.name ?? e.id;
    byMonth.set(m, [
      ...(byMonth.get(m) ?? []),
      (e.on ? "+ " : "− ") + tr(name),
    ]);
  }
  for (const r of g.prevention) {
    const x = initiative[r.key];
    if (
      !r.launched ||
      (line >= 0 && (!x.targets[line] || (r.line >= 0 && r.line !== line)))
    )
      continue;
    if (
      filters.product?.length &&
      !filters.product.some((l) => x.targets[l] && (r.line < 0 || r.line === l))
    )
      continue;
    if (
      r.area >= 0 &&
      filters.province?.length &&
      !filters.province.includes(r.area)
    )
      continue;
    if (
      r.source >= 0 &&
      filters.partner?.length &&
      !filters.partner.includes(r.source)
    )
      continue;
    for (const day of r.finished ? [r.start, r.end] : [r.start]) {
      const m = monthOf(day);
      if (shown.has(m))
        byMonth.set(m, [
          ...(byMonth.get(m) ?? []),
          tr(day === r.start ? "Start " : "End ") + tr(x.name),
        ]);
    }
  }
  return [...byMonth].map(([m, names]) => ({
    x: monthLabel(m) + (months.find((row) => row.m === m)?.live ? " ·" : ""),
    names,
  }));
}
