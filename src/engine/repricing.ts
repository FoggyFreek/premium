import type { Game } from "./model";
import { monthStarts } from "./seasonality";
import { buyer, competition } from "./underwriting";
import { directReach } from "./partnerReach";
import { quote } from "./formulas";

// Simulation days start at 1 and every year has the same 365 days.
function monthOf(day: number) {
  const offset = Math.max(0, day - 1);
  return (
    Math.floor(offset / 365) * 12 +
    monthStarts.findLastIndex((start) => start <= offset % 365)
  );
}

export function repricingSchedule(g: Game, line: number) {
  const product = g.products[line]!;
  const market = competition(g, line);
  const first = monthOf(g.day + 1);
  const buckets = Array.from(
    { length: monthOf(g.day + 365) - first + 1 },
    (_, i) => ({
      month: first + i,
      due: 0,
      starts: new Map<number, number>(),
      expiring: 0,
      newPremium: 0,
    }),
  );
  let current = 0,
    policies = 0;
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line !== line || !a.owns[line] || !directReach(g, a)) continue;
    // Use tick's actual anniversary even when the start date differs.
    const day = g.day + 1 + (((id % 365) - (g.day % 365) + 365) % 365);
    const row = buckets[monthOf(day) - first];
    const start = monthOf(a.joined);
    row.starts.set(start, (row.starts.get(start) ?? 0) + a.count);
    row.due += a.count;
    row.expiring += a.premium * a.count;
    policies += a.count;
    current += a.premium * a.count;
    // Requote the same policies without simulating acceptance or lapses.
    const { terms, adjust } = buyer(g, a, product, market);
    row.newPremium += a.count * quote(g.p, terms, a) * adjust;
  }
  let pending = current,
    repriced = 0,
    cumulative = 0;
  const renewals = buckets.map(
    ({ month, due, starts, expiring, newPremium }) => {
      cumulative += due;
      pending = cumulative === policies ? 0 : pending - expiring;
      repriced += newPremium;
      return {
        month,
        due,
        starts: [...starts].sort(([a], [b]) => a - b),
        cumulative,
        pending,
        repriced,
        after: pending + repriced,
      };
    },
  );
  return { policies, current, renewals };
}
