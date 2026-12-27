import type { Game } from "./model";
import { countryStatistics } from "./awareness";
import { historySeries, comparison } from "./eraResearch";
import {
  familyInfo,
  lineFamilies,
  observedFactor,
  published,
  type Republic,
  yearLabel,
  type Family,
} from "./republic";
import { M, period, vectors } from "./analytics";
import { perils } from "./risk";
import { dataDown } from "./systemStatus";
import { world } from "./core";
import { market } from "./state";

// Same three published years and population weights as the Country panel.
export function settlementRisks(
  rep: Republic,
  line: number,
  area: number,
  cutoff: number,
) {
  const sites = rep.sites.filter((s) => s.area === area);
  const recent = (city: boolean) =>
    observedFactor(
      rep,
      sites.filter((s) => (s.kind === "city") === city).map((s) => s.id),
      line,
      cutoff - 3,
      cutoff - 1,
    );
  return { city: recent(true), towns: recent(false) };
}

// This projection is also the entire statistical input to the pricing trial.
// Never pass a Republic, Game, future dates or individual customers to a strategy.
export function productResearch(g: Game) {
  const rep = countryStatistics(g);
  const cutoff = published(g.period);
  const months = dataDown(g) ? [] : g.months.slice(-12);
  const analyst = g.teams[3].count > 0;
  function rates(f: Family, area: number) {
    const h = historySeries(rep, f, area, cutoff, cutoff - 6);
    const { recent, change, latest } = comparison(h);
    return {
      label: familyInfo[f].short,
      unit: familyInfo[f].unit,
      latest,
      recent,
      change: analyst ? change : null,
    };
  }
  const lines = world.lines.map((name, line) => {
    const families = lineFamilies[line].filter((f) => f !== "fraud" || analyst);
    const national = families.map((f) => rates(f, -1));
    function experience(dim: "peril" | "province" | "product", index: number) {
      const v = period(months, (m) => vectors(m, line, dim)[index]);
      const claims = v[M.claims],
        cost = v[M.claimed],
        earned = v[M.earned];
      return {
        claims,
        cost,
        earned,
        exposure: v[M.exposure],
        loss: earned > 0 ? cost / earned : null,
        average: claims > 0 ? cost / claims : null,
      };
    }
    return {
      name,
      line,
      market: market(g, line),
      national,
      book: experience("product", 0),
      provinces: world.cities.map((c, i) => ({
        name: c.label,
        localRisk: settlementRisks(rep, line, i, cutoff),
        rates: families.map((f) => rates(f, i)),
        ...experience("province", i),
      })),
      perils: perils[line].map((name, k) => ({
        name,
        ...experience("peril", k),
      })),
    };
  });
  return {
    detail: !dataDown(g),
    through: yearLabel(cutoff - 1),
    months: months.length,
    analyst,
    lines,
  };
}
export type Research = ReturnType<typeof productResearch>;
