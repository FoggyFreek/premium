import {
  M,
  blank,
  causeMeasures,
  costs,
  diagnoseMonths,
  focusVec,
  lineTotal,
  needsMart,
  period,
  sameFocus,
  studyMetrics,
  test,
  type Focus,
  type Month,
  type Study,
  type StudyMetric,
  type Vec,
} from "./analytics";
import { unpackKey, visitGroups } from "./cohorts";
import type { Game } from "./model";
import { hasFeature, discoveriesNeeded } from "./systems";
import { lineMeasures, perils } from "./risk";
import { dataDown, projects } from "./systemStatus";
import { world } from "./core";
import { regionFactor } from "./formulas";
import { researchOptions } from "./studies";

const staffed = (g: Game) => g.teams[3].count > 0 && !dataDown(g);

// Only an object × peril is a terminal selection. Broader studies can still
// uncover another group, even when all their general terms are known.
export function riskProgress(g: Game, focus: Focus) {
  const { line, segment, peril } = focus;
  if (line < 0 || segment < 0 || peril < 0) return;
  const options = causeMeasures(line, segment, peril, "loss");
  const known = options.filter((m) => g.unlocked.includes(m.id));
  const applied = known.filter((m) =>
    g.products[line]?.measures?.includes(m.id),
  );
  return {
    known,
    applied,
    complete: options.length > 0 && known.length === options.length,
  };
}

// Keep the chart, highlighted recommendation and individual paid buttons in
// sync. A moving report window doesn't invalidate an existing discovery.
export function studyPlan(g: Game, focus: Focus, v: Vec, months: Month[]) {
  const mart = hasFeature(g, "mart");
  const risk = riskProgress(g, focus);
  const pending = g.studies.filter((s) => !s.done);
  const inProgress = risk && pending.find((s) => sameFocus(s.focus, focus));
  const covered = new Set<string>();
  let followUp: Study | undefined;
  if (risk && !risk.complete) {
    for (const study of g.studies) {
      if (!sameFocus(study.focus, focus)) continue;
      const options = researchOptions(g, study);
      if (options.length) followUp = study;
      for (const m of options) covered.add(m.id);
    }
  }
  const paid = new Set<StudyMetric>();
  let regional = false;
  const signals = studyMetrics
    .flatMap(({ id }) => {
      const signal = test(v, id);
      if (!signal?.significant) return [];
      const options = causeMeasures(focus.line, focus.segment, focus.peril, id);
      const actionable = options.some(
        (m) =>
          !g.unlocked.includes(m.id) &&
          (mart || !needsMart(m)) &&
          !covered.has(m.id) &&
          !pending.some((s) => s.topic === m.id),
      );
      if (risk) {
        if (!actionable || !months.length) return [];
        // A regional spike can pass the raw ratio test but fail the
        // independent evidence check. Never charge for repeating that result.
        const order = {
          focus,
          metric: id,
          from: months[0].m,
          to: months.at(-1)!.m,
        };
        const preview = diagnoseMonths(
          g,
          months,
          order,
          hasFeature(g, "segments"),
          mart,
        );
        if (preview.kind === "event") regional = true;
        if (!preview.measures.length) return [];
      }
      paid.add(id);
      return [{ ...signal, actionable }];
    })
    .sort(
      (a, b) =>
        Number(b.actionable) - Number(a.actionable) ||
        Number(a.metric === "loss") - Number(b.metric === "loss") ||
        b.ratio - a.ratio,
    );
  return { best: signals[0], paid, risk, followUp, inProgress, regional };
}

// One pass over published company months. The player's tariffs never apply
// to partner books. Keep the two halves separate to reject isolated spikes.
export function regionalAdvice(g: Game) {
  const months = g.months.slice(-12);
  if (
    !staffed(g) ||
    months.length < 6 ||
    months.some((m) => m.groups === undefined)
  )
    return [];
  const buckets = world.lines.map(() =>
    world.cities.map(() =>
      [0, 1].map(() => ({ earned: 0, loss: 0, claims: 0 })),
    ),
  );
  months.forEach((m, i) =>
    visitGroups(m.groups!, (key, v) => {
      const { partner, product, province } = unpackKey(key);
      if (partner) return;
      const part =
        buckets[product][province][i < Math.floor(months.length / 2) ? 0 : 1];
      part.earned += v[M.earned];
      part.loss += v[M.claimed];
      part.claims += v[M.claims];
    }),
  );
  const candidates = buckets.flatMap((areas, line) =>
    areas.flatMap((parts, area) => {
      const product = g.products[line];
      if (
        !product ||
        product.partner !== undefined ||
        parts.some(
          (p) => p.claims < 4 || p.earned <= 0 || p.loss / p.earned < 0.85,
        )
      )
        return [];
      const [a, b] = parts;
      const earned = a.earned + b.earned,
        loss = a.loss + b.loss,
        claims = a.claims + b.claims;
      if (claims < 20 || loss < earned * 0.95) return [];
      // An absolute target, capped at +20%. Reopening the report cannot
      // compound the adjustment while old policies are still renewing.
      const ratio = loss / earned;
      const target =
        ratio >= 1.4 ? 1.2 : ratio >= 1.2 ? 1.15 : ratio >= 1.05 ? 1.1 : 1.05;
      const current = regionFactor(product, area);
      if (current >= target) return [];
      return [
        {
          line,
          area,
          earned,
          loss,
          ratio,
          claims,
          current,
          target,
          months: months.length,
        },
      ];
    }),
  );
  return candidates.sort(
    (a, b) => b.loss - 0.85 * b.earned - (a.loss - 0.85 * a.earned),
  );
}

// A peril can be significant even when other claims mask it at line level.
// Use the very same window and tests as the analyst desk.
export function studyLeads(g: Game, months: Month[], selected: number) {
  if (!staffed(g)) return [];
  return world.lines
    .flatMap((_, line) => {
      if (!g.products[line] || (selected >= 0 && line !== selected)) return [];
      const mart = hasFeature(g, "mart");
      const remaining = lineMeasures(line).filter(
        (m) =>
          !m.project &&
          !m.exclude &&
          !g.unlocked.includes(m.id) &&
          (mart || !needsMart(m)),
      );
      return perils[line].flatMap((name, peril) => {
        if (!remaining.some((m) => m.peril === name)) return [];
        const focus = { ...blank(line), peril };
        const v = period(months, (m) => focusVec(m, focus));
        const signals = (["loss", "frequency", "severity"] as const)
          .filter((metric) =>
            remaining.some(
              (m) =>
                m.peril === name &&
                (metric === "loss" ||
                  (metric === "severity" ? m.sev : m.freq) < 1),
            ),
          )
          .map((metric) => test(v, metric))
          .filter((t) => t?.significant)
          .sort((a, b) => b!.z - a!.z);
        const best = signals[0];
        if (!best) return [];
        return [
          { focus, metric: best.metric, ratio: best.ratio, score: best.z },
        ];
      });
    })
    .sort((a, b) => b.score - a.score);
}

export function projectAdvice(g: Game) {
  if (!staffed(g)) return [];
  const months = g.months.slice(-12);
  // Low premiums can leave shared handling costs uncovered even with a
  // healthy loss ratio. Do not prescribe more claim controls in that case.
  const pressure = world.lines
    .flatMap((_, line) => {
      if (!g.products[line]) return [];
      const v = period(months, (m) => lineTotal(m, line));
      const earned = v[M.earned],
        loss = v[M.claimed];
      if (!earned || loss > earned * 0.75) return [];
      const expenses = months.reduce((sum, m) => sum + costs(m, line), 0);
      return expenses + loss > earned
        ? [{ line, shortfall: expenses + loss - earned }]
        : [];
    })
    .sort((a, b) => b.shortfall - a.shortfall)[0];
  const options = [
    {
      reason: "costs",
      ids: ["batch", "stp", "portal"],
      line: pressure?.line,
      enabled: !!pressure,
    },
    {
      reason: "queue",
      ids: ["tickets", "claimsapp", "coverage", "instant"],
      enabled: g.teams[1].load > g.p.load || g.queue.length > 0,
    },
    {
      reason: "fraud",
      ids: ["rules", "databank", "duplicate", "network"],
      enabled: g.policies > 0,
    },
    {
      reason: "studies",
      ids: ["mart", "segments", "archive", "radar", "selfservice"],
      enabled: g.policies > 0,
    },
    {
      reason: "services",
      ids: ["providers"],
      enabled: [0, 3, 5].some((l) => g.products[l]),
    },
  ] as const;
  return options.flatMap((o) => {
    if (!o.enabled) return [];
    for (const id of o.ids) {
      const project = projects.find((x) => x.id === id)!;
      if (
        g.rd.done[id] !== undefined ||
        g.rd.active?.id === id ||
        g.rd.backlog.includes(id) ||
        discoveriesNeeded(g, project)
      )
        continue;
      return [
        {
          project,
          reason: o.reason,
          line: o.reason === "costs" ? o.line : undefined,
        },
      ];
    }
    return [];
  });
}
