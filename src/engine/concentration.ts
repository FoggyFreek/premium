import type { Game, Person } from "./model";
import { hazardPeril } from "./localRisk";
import { bikeTheft } from "./bikes";
import { objectRisk, perilShares } from "./risk";
import { protection } from "./prevention";
import { preventionEstimate } from "./impact";
import { yearOf, type Republic } from "./republic";
import { random, world, clamp } from "./core";
import { baseFrequency } from "./formulas";

const kinds = ["pileup", "spree", "epidemic"] as const;
type Kind = (typeof kinds)[number];
export type Incident = {
  kind: Kind;
  area: number;
  sites: number[];
  hazard: number;
  incident: string;
  end: number;
  share: number;
  damage: number;
};

// Separate calendar draws keep the dates independent of player decisions.
// Negative IDs cannot collide with the republic's nonnegative hazard IDs.
export function incidents(g: Game, rep: Republic) {
  const result: Incident[] = [];
  if (rep.steady) return result;
  for (const [i, kind] of kinds.entries()) {
    const chance = g.p[kind + "Chance"];
    if (!chance) continue;
    const rng = {
      rng:
        (g.seed ^
          Math.imul(g.period + 1, 0x9e3779b1) ^
          Math.imul(i + 1, 0x85ebca6b)) >>>
          0 || 1,
    };
    random(rng);
    const rows = rep.economy[yearOf(g.day)];
    const weights = rows.map(row => kind === "epidemic" ? row.epidemic :
      Math.exp(1.6 * (kind === "pileup" ? row.rates.collision : row.rates.theft)));
    const total = weights.reduce((n, w) => n + w, 0);
    const probability = chance >= 1 ? 1 : Math.min(1, chance * total / weights.length);
    if (
      random(rng) >= probability ||
      1 + Math.floor(random(rng) * 365) !== g.day - g.period * 365
    )
      continue;
    let draw = random(rng) * total;
    const area = weights.findIndex(w => (draw -= w) < 0);
    const size = random(rng);
    const sites = rep.sites
      .filter(
        (s) =>
          kind === "epidemic" ||
          (s.area === area && (kind !== "spree" || s.urban)),
      )
      .map((s) => s.id);
    const location = world.cities[area].label;
    result.push({
      kind,
      area,
      sites,
      hazard: -(g.period * 3 + i + 1),
      end: g.day + (kind === "epidemic" ? 30 : 7),
      incident:
        kind === "epidemic"
          ? "Epidemic · Mass travel cancellations"
          : (kind === "pileup"
              ? "Motorway pile-up · "
              : "Coordinated theft spree · ") + location,
      share:
        kind === "pileup"
          ? 0.012 + 0.022 * size
          : kind === "spree"
            ? 0.014 + 0.026 * size
            : 0.06 + 0.12 * size,
      damage:
        kind === "pileup"
          ? 3 + size * 2
          : kind === "spree"
            ? 1.5 + size
            : 1.6 + size,
    });
  }
  return result;
}

// Sample the existing contracts once, before today's sales. Each policy
// can be hit at most once. A pile-up has a finite number of vehicles.
export function incidentLosses(
  g: Game,
  e: Incident,
  report: (a: Person, peril: number, severity: number) => void,
) {
  const sites = new Set(e.sites);
  const vehicles: { a: Person; peril: number; severity: number }[] = [];
  let hits = 0;
  for (const id of g.book) {
    const a = g.agents[id],
      l = a.line,
      x = g.contracts[id];
    const k = hazardPeril(e.kind, l);
    if (
      k < 0 ||
      !sites.has(a.site) ||
      (x.wait && g.day - a.joined < g.p.waiting)
    )
      continue;
    const risk = objectRisk(x, a, g.trends, g.day);
    const unit = e.share / (g.p["freq" + l] * perilShares[l][k]);
    const probability = clamp(
      baseFrequency(g.p, a, x) * risk.weights[k] * unit,
    );
    if (x.measures?.length) {
      const local = risk.weights.map((_, j) => (j === k ? unit : 0));
      const hazards: number[] = [];
      hazards[k] = e.hazard;
      const damage: number[] = [];
      damage[k] = e.damage;
      preventionEstimate(g, a, x, risk, a.count, 0, local, hazards, damage);
    }
    const effect = protection(g, a, k, true, {
      weight: risk.weights[k] * unit,
      severity: risk.sev[k],
      damage: e.damage,
      fraud: 0,
      exposure: a.count,
    });
    // A theft spree cannot increase the insured value or undo GPS recovery.
    const severity = risk.sev[k] * (bikeTheft(l, k) ? 1 : e.damage) * effect.sev;
    for (let n = 0; n < a.count; n++) {
      if (random(g) >= probability*effect.freq) continue;
      if (e.kind !== "pileup") report(a, k, severity);
      else {
        // Uniform reservoir, independent of the order policies were acquired.
        const slot = hits < 40 ? hits : Math.floor(random(g) * (hits + 1));
        if (slot < 40) vehicles[slot] = { a, peril: k, severity };
        hits++;
      }
    }
  }
  for (const v of vehicles) report(v.a, v.peril, v.severity);
}
