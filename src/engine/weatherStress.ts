import { countryStatistics } from "./awareness";
import { damageFactor, hazardLift } from "./claims";
import { claimValueFactor } from "./applicationRisk";
import { expectedLoss } from "./coverage";
import { costPressure } from "./economy";
import { baseFrequency, solvency } from "./formulas";
import { hazardPeril } from "./localRisk";
import type { Game } from "./model";
import { published, yearLabel } from "./republic";
import { objectRisk } from "./risk";
import { bikeTheft, stolenValue } from "./bikes";
import { hazardDuration } from "./seasonality";
import { capital, required } from "./state";
import { regionalExposure, repairFactor } from "./weatherExposure";
import { eventRecovery, type quoteTreaty } from "./reinsurance";

// Replay published footprints on the historical risk basis, not the unreleased
// location factors or the coming year's calendar. No sampling or claims.
export function weatherStress(g: Game) {
  if (!g.book.length) return;
  const rep = countryStatistics(g);
  const cutoff = published(g.period);
  const sites = new Map<number, number[]>();
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line < 4 || a.line > 6) continue;
    if (!sites.has(a.site)) sites.set(a.site, []);
    sites.get(a.site)!.push(id);
  }
  if (!sites.size) return;
  const next = Math.ceil(g.day / 365) * 365 + 1;
  const inflation = g.lines.map((_, line) => 1 + costPressure(g, line) / 100);
  let worst:
    | {
        name: string;
        year: number;
        area: number;
        share: number;
        policies: number;
        claims: number;
        gross: number;
        surge: number;
      }
    | undefined;
  for (const h of rep.hazards) {
    if (h.t >= cutoff || h.kind === "theft") continue;
    const intensity = damageFactor(h.severity, g.p.catSeverity);
    const years = hazardDuration(g.p, h) / 365;
    let gross = 0,
      claims = 0,
      policies = 0,
      surge = 1,
      area = h.area;
    for (const site of h.sites) {
      const ids = sites.get(site);
      if (!ids) continue;
      const province = rep.sites[site].area;
      const repair = repairFactor(g, h.kind, province, h.severity, next);
      const factor = hazardLift(g, rep, h.kind, site, h.severity) * intensity;
      for (const id of ids) {
        const a = g.agents[id],
          l = a.line,
          x = g.contracts[id],
          k = hazardPeril(h.kind, l);
        if (k < 0) continue;
        const risk = objectRisk(x, a);
        const count =
          a.count *
          years *
          baseFrequency(g.p, a, x) *
          a.local.history[k] *
          risk.weights[k] *
          factor;
        const mean = bikeTheft(l, k)
          ? stolenValue(a, risk.sev[k], x.insuredValue) * x.cover
          : claimValueFactor(x.screening) *
            g.p["sev" + l] *
            inflation[l] *
            risk.sev[k] *
            a.local.severity[k] *
            x.cover *
            a.value *
            intensity *
            repair;
        const loss = count * expectedLoss(x, l, k, mean, g.p.sigma);
        if (!loss) continue;
        policies += a.count;
        gross += loss;
        claims += count * expectedLoss(x, l, k, mean, g.p.sigma, true);
        if (repair > surge || policies === a.count) {
          surge = repair;
          area = province;
        }
      }
    }
    if (gross > (worst?.gross ?? 0))
      worst = {
        name: h.name,
        year: yearLabel(h.t),
        area,
        share: regionalExposure(g, h.kind, area),
        policies,
        claims,
        gross,
        surge,
      };
  }
  return worst;
}

// Standalone event at inception, with no prior losses or used limits.
export function reserveStress(
  g: Game,
  gross: number,
  q: ReturnType<typeof quoteTreaty>,
) {
  const { xl, stop } = eventRecovery(q, gross);
  const assets = capital(g),
    need = required(g) + gross;
  return {
    xl,
    stop,
    bare: solvency(assets, need),
    covered: solvency(assets, need - xl - stop),
  };
}
