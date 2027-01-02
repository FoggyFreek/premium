import { clamp, world, type Params } from "./core";
import { economicHistory } from "./economy";
import { historySeed } from "./eras";
import { marketFrequency, marketRate } from "./formulas";
import { marketLevel } from "./marketCycle";
import type { Person } from "./model";
import {
  families,
  HISTORY,
  lineWeights,
  nationalRate,
  provinceRate,
  republic,
  yearLabel,
} from "./republic";
import { newRivalMarket, reviewEntries } from "./rivalMarket";
import { requirement, rivalTariff } from "./rivalReview";
import { carriers, rivalStrategy } from "./rivals";

function distinct(seed: number, channel: string, size: number) {
  const first = Math.floor((historySeed(seed, channel, 1) * size) / 2 ** 32);
  const second = Math.floor(
    (historySeed(seed, channel, 2) * (size - 1)) / 2 ** 32,
  );
  return [first, second + Number(second >= first)];
}
export function foundations(seed: number) {
  const starts = distinct(seed, "rival-lab/start", HISTORY - 15 + 1);
  const homes = distinct(seed, "rival-lab/home", world.cities.length);
  return starts.map((start, j) => ({
    start,
    year: yearLabel(start),
    home: homes[j],
  }));
}

// Use the launch population as weights. Within each region and product,
// repeat claims and high values distinguish four underwriting cohorts.
const cohort = (a: Person) =>
  4 * (world.lines.length * a.area + a.line) +
  2 * Number(a.prior >= 2) +
  Number(a.value > 1.2);
const product = (k: number) => Math.floor(k / 4) % world.lines.length;
const weights = lineWeights.map((w) => families.map((f) => w[f] ?? 0));

export function openingMarket(seed: number, p: Params, agents: Person[]) {
  const market = newRivalMarket(seed);
  const rep = republic(seed),
    past = economicHistory(rep, 0);
  const firms = foundations(seed),
    first = Math.min(...firms.map((f) => f.start)),
    later = Math.max(...firms.map((f) => f.start));
  const strategies = carriers.map((c) => rivalStrategy(seed, c.rival));
  const size = world.cities.length * world.lines.length * 4;
  const volume = world.lines.map(() => 0),
    customers = new Float64Array(size);
  let reserved = 0,
    total = 0;
  for (const a of agents) {
    if (a.owner <= 0 || !a.owns[a.line]) continue;
    volume[a.line]++;
    total++;
    if (a.agency) {
      // Reserve the original seller's book even if a challenger subsequently enters.
      a.owner = market.sole[a.line] || a.owner;
      if (a.owner === 1) reserved++;
    } else customers[cohort(a)]++;
  }
  const share = Float64Array.from(customers, (_, k) => {
    const sole = market.sole[product(k)];
    return sole ? Number(sole === 1) : Number(firms[0].start === first);
  });
  const prior = carriers.map(() => world.lines.map(() => 0)),
    ratio = [0.96, 0.98];
  const jan = new Float64Array(size),
    reach = carriers.map(() => new Float64Array(size)),
    shop = new Float64Array(size);
  for (let t = first; t < HISTORY; t++) {
    const year = past[t],
      period = t - HISTORY;
    const costs = world.lines.map((_, line) => {
      // Use neutral frequency for years before the first published statistics.
      const frequency =
        t >= 3
          ? marketFrequency(seed, line, period)
          : [0.5, 0.3, 0.2].reduce(
              (n, w, i) => n + w * (rep.national[t - 1 - i]?.[line] ?? 1),
              0,
            );
      return marketRate(p, line, frequency) * year.index;
    });
    jan.set(share);
    if (t >= later) {
      const national = families.map((_, f) => nationalRate(rep, f, t - 1) || 1);
      for (const [area] of world.cities.entries()) {
        let now = 0,
          previous = 0;
        for (const site of rep.sites)
          if (site.area === area) {
            now += rep.popAt(site.id, t);
            previous += rep.popAt(site.id, t - 1);
          }
        const local = national.map((n, f) =>
          clamp(provinceRate(rep, f, area, t - 1) / n, 0.2, 3),
        );
        for (const [line, w] of weights.entries()) {
          const demand = year.demand * rep.economy[t][area].demand[line];
          const risk = 1 + w.reduce((n, v, f) => n + v * (local[f] - 1), 0);
          const pressure = year.pressure.lines.includes(line)
            ? year.pressure.points / 100
            : 0;
          const strain = clamp(
            Math.log(
              (risk * (1 + pressure)) /
                marketLevel(p, seed, line, period * 365 + 182),
            ),
            -0.55,
            0.55,
          );
          for (const [j, s] of strategies.entries()) {
            const maturity = 1 - Math.exp(-(t - firms[j].start + 1) / 3);
            const sales =
              maturity *
              (0.6 + 0.8 * s.ambition) *
              Math.exp(1.5 * (s.appetite - s.margin) * strain) *
              (firms[j].home === area ? 1.75 : 1);
            for (let b = 0; b < 4; b++) {
              const k = 4 * (area * world.lines.length + line) + b;
              shop[k] = clamp(
                1 - ((1 - 0.12 * demand) * previous) / now,
                0.01,
                0.5,
              );
              reach[j][k] =
                sales *
                Math.exp(
                  (b >= 2 ? 0.65 : 0) * (s.appetite - 0.5) +
                    (b % 2 ? 0.35 : 0) * (0.5 - s.prevention),
                );
            }
          }
        }
      }
    }
    for (let q = 0; q < 4; q++) {
      const day = period * 365 + q * 91;
      const bases = costs.map((v, l) => v * marketLevel(p, seed, l, day));
      const premiums = carriers.map(() => world.lines.map(() => 0));
      const bids = strategies.map((s, j) => {
        if (t < firms[j].start) return [];
        const restore = ratio[j] > p.raise + 0.08 * (0.5 - s.margin);
        let loss = 0;
        const terms = bases.map((base, l) => {
          const before = prior[j][l] || base;
          const rule = requirement(s, costs[l] / before - 1);
          const noise =
            historySeed(seed, "rival-lab/rates/" + j + "/" + l, day) / 2 ** 32;
          const price = rivalTariff(s, base, base, before, restore, 0, noise);
          prior[j][l] = price;
          premiums[j][l] = price / costs[l] - 1;
          loss += (0.96 * base) / price;
          return {
            rule,
            weight: Math.pow(price / base, p.elasticity * year.sensitivity),
          };
        });
        ratio[j] = loss / bases.length;
        return terms;
      });
      if (t < later) continue;
      // Each quarter gets a different quarter of the year's shoppers. A launch
      // changes the next round of bids, never the existing book in one step.
      let veritas = reserved;
      for (let k = 0; k < size; k++) {
        if (!customers[k]) continue;
        const l = product(k);
        if (!market.sole[l]) {
          const bid = (j: number) => {
            const { rule, weight } = bids[j][l];
            if (rule === "repeat" && k % 4 >= 2) return 0;
            return reach[j][k] * weight * (rule === "proof" && k % 2 ? 0.8 : 1);
          };
          const v = bid(0),
            h = bid(1);
          if (v + h > 0) share[k] += 0.25 * shop[k] * (v / (v + h) - jan[k]);
        }
        veritas += customers[k] * share[k];
      }
      if (t >= later + 10 && total)
        reviewEntries(
          market,
          seed,
          period * 4 + q + 1,
          veritas / total,
          volume,
          premiums,
        );
    }
  }
  // Reuse the original carrier draw as the first bit of a stable quantile.
  // This preserves the household stream, insured sample and partner contracts.
  for (const a of agents) {
    // Historical carrier cohorts anchor the opening split only. They are
    // immediately free to renew and are never reserved for a future sale.
    if (a.agency && world.partners[a.agency - 1].rival) {
      a.agency = 0;
      continue;
    }
    if (a.agency || a.owner <= 0 || !a.owns[a.line]) continue;
    const draw =
      (a.owner - 1 + historySeed(seed, "rival-lab/owner", a.id) / 2 ** 32) / 2;
    a.owner = draw < share[cohort(a)] ? 1 : 2;
  }
  return market;
}
