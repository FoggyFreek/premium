import { balance, type Params } from "./core";
import type { ModuleSpec } from "./coverage";
import { lossShares, perilShares } from "./risk";

// Keep the editor controls and the ranked decision checker on the same tariff.
export function productLimits(line: number) {
  const specs: Record<string, { min: number; max: number }> = balance.values;
  return { rate: specs["rate" + line], excess: specs["excess" + line] };
}

export function modulePriceMax(p: Params, line: number, spec: ModuleSpec) {
  // Riders cover only part of a peril, so use their own tariff.
  const annualLoss =
    spec.kind === "main"
      ? p["freq" + line] * p["sev" + line] * lossShares[line][spec.peril]
      : 0;
  return 10 * Math.ceil((3 * Math.max(spec.price, annualLoss)) / 10);
}

// The editor can extend the range for a saved or draft limit. A submitted
// value must never be used to extend its own range during verification.
export function moduleLimitRange(
  p: Params,
  line: number,
  spec: ModuleSpec,
  ...limits: number[]
) {
  // Loss share divided by incident share gives the peril's relative mean.
  // Use roughly P10–P99 of gross damage, with room above high catalogue limits.
  const mean =
    (p["sev" + line] * lossShares[line][spec.peril]) /
    perilShares[line][spec.peril];
  const damage = (z: number) => mean * Math.exp(z * p.sigma - p.sigma ** 2 / 2);
  const upper = Math.max(damage(2.33), spec.limit * 1.5);
  const round = 10 ** (Math.floor(Math.log10(upper)) - 1);
  const tick = Math.max(1, round / 10);
  const lower = Math.min(damage(-1.28), spec.limit / 2);
  return {
    min: Math.min(...limits, Math.max(tick, Math.floor(lower / tick) * tick)),
    max: Math.max(...limits, Math.ceil(upper / round) * round),
    step: limits.every((limit) => limit % tick === 0) ? tick : 1,
  };
}
