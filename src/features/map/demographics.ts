import { ageBand, world, type Game } from "../../engine/model";
import type { Republic } from "../../engine/republic";

export const metrics = {
  population: "Population",
  income: "Average income",
  age: "Age group",
  size: "Household size",
  uninsured: "Uninsured market",
};
export const ages = [18, 25, 40, 60].map(ageBand);
export type DemographicFilter = {
  metric: keyof typeof metrics;
  mode: "density" | "concentration";
  age: ReturnType<typeof ageBand>;
  size: number;
  line: number;
};

const empty = () => ({ amount: 0, sample: 0 });
type Row = ReturnType<typeof empty>;
export const concentration = ({ amount, sample }: Row) =>
  sample ? amount / sample : NaN;

// Each observation is one representative household, regardless of how many
// policies we issued to it. Only the main product has an insurer on record.
export function demographicData(
  agents: Game["agents"],
  rep: Republic,
  t: number,
  filter: DemographicFilter,
) {
  const { metric, line, age, size } = filter;
  const sites = rep.sites.map(empty);
  const provinces = world.cities.map(empty);
  const national = empty();
  if (metric === "population") {
    for (const s of rep.sites) sites[s.id].amount = rep.popAt(s.id, t);
  } else {
    for (const a of agents) {
      if (metric === "uninsured" && (a.line !== line || !a.owns[line]))
        continue;
      const row = sites[a.site];
      row.sample++;
      switch (metric) {
        case "income":
          row.amount += a.income;
          break;
        case "age":
          row.amount += Number(ageBand(a.age) === age);
          break;
        case "size":
          row.amount += Number(a.household === size);
          break;
        case "uninsured":
          row.amount += Number(a.owner < 0);
          break;
      }
    }
  }
  for (const s of rep.sites) {
    const row = sites[s.id];
    for (const total of [provinces[s.area], national]) {
      total.amount += row.amount;
      total.sample += row.sample;
    }
  }
  // Population has no subgroup. Compare each place with its parent region.
  if (metric === "population") {
    for (const s of rep.sites) sites[s.id].sample = provinces[s.area].amount;
    for (const p of provinces) p.sample = national.amount;
    national.sample = national.amount;
  }
  const values = sites.map(concentration).filter(Number.isFinite);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  return { filter, sites, provinces, national, min, max };
}
export type DemographicData = ReturnType<typeof demographicData>;
export const smallSample = (sample: number) => sample > 0 && sample < 10;

// Equal-size patches keep small places readable. Use a square-root scale
// for population shares so the capitals don't wash out every other place.
export const shareColours = [
  "#9be9cb",
  "#24b9bb",
  "#1476ae",
  "#403897",
  "#48125f",
];
export function siteColour(data: DemographicData, id: number) {
  const { min, max, sites, filter } = data;
  const value = concentration(sites[id]);
  if (!Number.isFinite(value)) return null;
  if (max === min) return shareColours[2];
  const linear = (value - min) / (max - min);
  const fraction = filter.metric === "population" ? Math.sqrt(linear) : linear;
  return shareColours[Math.round(fraction * (shareColours.length - 1))];
}
