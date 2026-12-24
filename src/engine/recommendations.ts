import type { Game } from "./model";
import {
  alerts,
  blank,
  partnerVec,
  period,
  radar,
  test,
  timeline,
  type Focus,
  type StudyMetric,
} from "./analytics";
import { initiatives } from "./initiatives";
import { defaultPlan, quotePlan, type Plan } from "./prevention";
import { hasFeature } from "./systems";
import { trendTemplates } from "./risk";
import { dataDown, bonus } from "./systemStatus";
import { world } from "./core";

export function suggest(g: Game, focus: Focus, metric: StudyMetric) {
  const l = focus.line,
    k = focus.peril;
  const score = (x: (typeof initiatives)[number]) =>
    metric === "frequency"
      ? x.freq
      : metric === "severity"
        ? x.sev
        : x.freq + x.sev;
  const candidates = initiatives.filter(
    (x) =>
      Object.keys(x.targets).length === 1 &&
      x.targets[l] &&
      (k < 0 || x.targets[l].includes(k)) &&
      (x.segment === undefined ||
        focus.segment < 0 ||
        focus.segment === x.segment),
  );
  // Compare incremental savings on this book. A high percentage on a rare
  // peril may be worth less than a modest improvement on common claims.
  const options = candidates.map((x) => {
    const plan = {
      ...defaultPlan(g, x.id),
      area: focus.area,
      source: focus.partner ?? -1,
      segment: x.segment ?? focus.segment,
      cap: x.unit ? Number.MAX_SAFE_INTEGER : 0,
    };
    const q = quotePlan(g, plan);
    plan.cap = Math.ceil(1.2 * q.demand) * q.unit;
    return {
      plan,
      available: !q.error,
      relevant: score(x) > 0,
      net: q.saved - q.total,
    };
  });
  return options.sort(
    (a, b) =>
      Number(b.available) - Number(a.available) ||
      Number(b.relevant) - Number(a.relevant) ||
      b.net - a.net,
  )[0]?.plan;
}
export function recommendations(g: Game) {
  const list: { reason: string; plan: Plan; net: number }[] = [];
  if (!g.teams[3].count || dataDown(g)) return list;
  const add = (reason: string, focus: Focus, metric: StudyMetric) => {
    const plan = suggest(g, focus, metric);
    if (
      plan &&
      g.lines[plan.line].active &&
      !list.some(
        (x) =>
          x.plan.key === plan.key &&
          x.plan.source === plan.source &&
          x.plan.segment === plan.segment &&
          x.plan.area === plan.area,
      )
    ) {
      const q = quotePlan(g, plan);
      if (q.count) list.push({ reason, plan, net: q.saved - q.total });
    }
  };
  for (const t of g.trends) {
    if (
      !t.announced &&
      (!bonus(g, "predict") || t.start > g.day + bonus(g, "predict"))
    )
      continue;
    add(
      (t.announced ? "Market news · " : "Early warning · ") +
        trendTemplates[t.template].title,
      { ...blank(t.line), segment: t.segment, peril: t.peril },
      "frequency",
    );
  }
  const months = timeline(g).slice(-6);
  for (const [i, p] of world.partners.entries()) {
    const v = period(months, (m) => partnerVec(m, i));
    for (const metric of ["frequency", "severity"] as const) {
      const t = test(v, metric);
      if (t?.significant)
        add(
          p.name +
            " · " +
            metric +
            " at " +
            t.ratio.toFixed(2) +
            "× pricing basis",
          {
            ...blank(p.line),
            partner: i + 1,
            area: p.area,
            segment: p.segment,
          },
          metric,
        );
    }
  }
  if (hasFeature(g, "radar"))
    for (const entry of radar(g, months))
      add(
        "Trend radar · " + entry.ratio.toFixed(2) + "× expected frequency",
        entry.focus,
        entry.metric,
      );
  for (const t of alerts(g, months))
    add(
      "Six months · " +
        t.metric +
        " at " +
        t.ratio.toFixed(2) +
        "× pricing basis",
      blank(t.line),
      t.metric,
    );
  return list.sort((a, b) => b.net - a.net);
}
