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
  focusVec,
  period,
  test as signal,
} from "../src/engine/analytics";
import {
  measureById,
  measures,
  REGIONAL_PRICING,
  segments,
} from "../src/engine/risk";
import { pricingStudy } from "../src/engine/pricingResearch";
import { opportunity } from "../src/engine/underwriting";

export function researchRegions(g: Game) {
  if (g.unlocked.includes(REGIONAL_PRICING)) return true;
  if (g.day && g.day % 90 === 0 && g.teams[3].count) {
    const order = pricingStudy(g.months.slice(-12), blank());
    if (order) act(g, order);
  }
  return false;
}
// A profitable product can still have a costly group in the claims data mart.
// Review the last complete half-year, even if partner work delays the analyst.
function studyBikeRisks(g: Game) {
  if (!hasFeature(g, "mart") || g.months.length < 6) return;
  const end = g.months.length - (g.months.length % 6),
    months = g.months.slice(end - 6, end),
    from = months[0].m,
    to = months[5].m;
  for (const m of measures) {
    if (m.line !== 2 || !m.subset || g.unlocked.includes(m.id)) continue;
    const segment = segments[2].indexOf(m.segments[0]);
    if (
      g.studies.some(
        (s) =>
          s.focus.line === 2 && s.focus.segment === segment && s.to >= from,
      )
    )
      continue;
    const focus = { ...blank(2), segment };
    const v = period(months, (month) => focusVec(month, focus));
    for (const metric of ["frequency", "loss"] as const)
      if (
        signal(v, metric)?.significant &&
        act(g, { kind: "study", focus, metric, from, to })
      )
        return;
  }
}

const followed = new WeakMap<Game, Set<number>>();
export function research(g: Game, further = false, bikeExclusions = false) {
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
  // Use only discoveries and the same contribution preview as the editor.
  if (bikeExclusions && g.products[2] && !dataDown(g)) {
    for (const id of g.unlocked) {
      const m = measureById.get(id);
      const product = g.products[2]!;
      if (m?.line !== 2 || !m.subset || product.measures?.includes(id))
        continue;
      const draft = { ...product, measures: [...(product.measures ?? []), id] };
      if (
        opportunity(g, 2, draft).contribution >
        opportunity(g, 2, product).contribution
      )
        act(g, { kind: "product", line: 2, value: draft });
    }
  }
  if (
    (further || bikeExclusions) &&
    !dataDown(g) &&
    runningStudies(g).length < studySlots(g)
  ) {
    for (const s of g.studies) {
      const option = researchOptions(g, s).find(
        (m) =>
          ((further && !m.exclude) ||
            (bikeExclusions && m.line === 2 && m.subset && g.products[2])) &&
          (!needsMart(m) || hasFeature(g, "mart")),
      );
      if (option && act(g, researchOrder(s, option.id))) break;
    }
    if (
      bikeExclusions &&
      g.products[2] &&
      runningStudies(g).length < studySlots(g)
    )
      studyBikeRisks(g);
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
