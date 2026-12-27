import { introLine } from "../src/engine/growth";
import type { Game } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { researchOptions, researchOrder } from "../src/engine/studies";
import {
  dataDown,
  focusReady,
  hasFeature,
  studySlots,
} from "../src/engine/systems";
import {
  needsMart,
  openAlerts,
  runningStudies,
  monthOf,
  blank,
} from "../src/engine/analytics";
import { measureById, REGIONAL_PRICING } from "../src/engine/risk";
import { pricingStudy } from "../src/engine/pricingResearch";

export function researchRegions(g: Game) {
  if (g.unlocked.includes(REGIONAL_PRICING)) return true;
  if (g.day && g.day % 90 === 0 && g.teams[3].count) {
    const order = pricingStudy(g.months.slice(-12), blank());
    if (order) act(g, order);
  }
  return false;
}
const followed = new WeakMap<Game, Set<number>>();
export function research(g: Game, further = false) {
  const to = monthOf(g.day),
    from = Math.max(0, to - 5),
    seen = followed.get(g) ?? new Set<number>();
  followed.set(g, seen);
  const line = introLine(g);
  if (line >= 0 && !dataDown(g))
    act(g, {
      kind: "study",
      intro: true,
      focus: blank(line),
      metric: "frequency",
      from,
      to,
    });
  for (const s of g.studies) {
    if (!s.done || seen.has(s.id)) continue;
    const r = s.result!,
      product = g.products[s.focus.line];
    // Leads below product level wait for the claims data mart.
    if (r.next && !focusReady(g, r.next)) continue;
    seen.add(s.id);
    if (r.kind === "deeper" && r.next && !dataDown(g))
      act(g, {
        kind: "study",
        focus: r.next,
        metric: s.metric,
        from: s.from,
        to: s.to,
      });
    const m = r.measures.find(
      (id) =>
        measureById.get(id)!.line >= 0 &&
        !measureById.get(id)!.exclude &&
        !product?.measures?.includes(id),
    );
    if (m && product)
      act(g, {
        kind: "product",
        line: s.focus.line,
        value: { ...product, measures: [...(product.measures ?? []), m] },
      });
  }
  if (further && !dataDown(g) && runningStudies(g).length < studySlots(g)) {
    for (const s of g.studies) {
      const option = researchOptions(g, s).find(
        (m) => !m.exclude && (!needsMart(m) || hasFeature(g, "mart")),
      );
      if (option && act(g, researchOrder(s, option.id))) break;
    }
  }
  for (const a of openAlerts(g))
    if (!runningStudies(g).some((s) => s.focus.line === a.line))
      act(g, {
        kind: "study",
        focus: blank(a.line),
        metric: a.metric,
        from,
        to,
      });
}
