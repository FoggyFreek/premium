import type { Month } from "./analytics";
import type { Claim } from "./model";

// Inclusive upper bounds in whole euros. Keep only populated bands by
// product and settlement month, regardless of how many claims were closed.
const ceilings = [100, 250, 500, 1000, 2500, Infinity];
export type ClaimSizes = Record<
  number,
  Record<number, [count: number, paid: number]>
>;

export function trackClaimSize(month: Month, q: Claim) {
  if (!month.sizes || q.partner !== undefined || q.fraud) return;
  const v = q.valuation;
  // A positive award already reflects rounding of the loss under the
  // original terms. Below the deductible, use the final assessed coverage.
  const covered = v
    ? v.due > 0
      ? v.due + v.excess
      : Math.round(Math.min(v.eligible * v.share, v.limit))
    : q.beforeDeductible;
  if (covered === undefined || covered <= 0) return;
  const bands = (month.sizes[q.line] ??= {});
  const index = ceilings.findIndex((max) => covered <= max);
  const band = (bands[index] ??= [0, 0]);
  band[0]++;
  band[1] += q.paid ?? 0;
}

export function claimDistribution(months: Month[], line: number) {
  let totalCount = 0,
    totalPaid = 0;
  const rows = ceilings.map((max, index) => {
    const min = index ? ceilings[index - 1] + 1 : 1;
    let count = 0,
      paid = 0;
    for (const month of months) {
      const band = month.sizes?.[line]?.[index];
      if (!band) continue;
      count += band[0];
      paid += band[1];
    }
    totalCount += count;
    totalPaid += paid;
    return { min, max, count, paid, cumulative: totalCount };
  });
  return { rows, totalCount, totalPaid };
}
