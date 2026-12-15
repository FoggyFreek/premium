import { introLine } from "../src/engine/growth";
import type { Game } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { dataDown, focusReady } from "../src/engine/systems";
import {
  openAlerts,
  runningStudies,
  monthOf,
  blank,
} from "../src/engine/analytics";
import { measureById } from "../src/engine/risk";
const followed = new WeakMap<Game, Set<number>>();
export function research(g: Game) {
  const to = monthOf(g.day),
    from = Math.max(0, to - 5),
    seen = followed.get(g) ?? new Set<number>();
  followed.set(g, seen);
  const line = introLine(g);
  if (line >= 0 && !dataDown(g))
    act(g, { kind: "study", intro: true, focus: blank(line), metric: "frequency", from, to });
  for (const s of g.studies) {
    if (!s.done || seen.has(s.id)) continue;
    const r = s.result!,
      product = g.products[s.focus.line];
    // Leads below product level wait for the claims data mart.
    if (r.next && !focusReady(g, r.next)) continue;
    seen.add(s.id);
    if (r.kind === "deeper" && r.next && !dataDown(g))
      act(g, { kind: "study", focus: r.next, metric: s.metric, from, to });
    const m = r.measures.find(
      (id) => !measureById.get(id)!.exclude && !product?.measures?.includes(id),
    );
    if ((r.kind === "cause" || r.kind === "intro") && m && product)
      act(g, {
        kind: "product",
        line: s.focus.line,
        value: { ...product, measures: [...(product.measures ?? []), m] },
      });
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
