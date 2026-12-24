import {
  M,
  blank,
  costs,
  focusVec,
  lineTotal,
  period,
  test,
  type Month,
} from "./analytics";
import { unpackKey, visitGroups } from "./cohorts";
import type { Game } from "./model";
import { hasFeature, discoveriesNeeded } from "./systems";
import { lineMeasures, perils } from "./risk";
import { dataDown, projects } from "./systemStatus";
import { world } from "./core";
import { regionFactor } from "./formulas";

const staffed = (g: Game) => g.teams[3].count > 0 && !dataDown(g);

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
          (mart || (!m.segments.length && m.kind !== "Device")),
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
