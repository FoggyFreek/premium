import { streamSeed } from "./core";
import type { Person } from "./model";

// Keep the four reporting groups. Fatbikes are a subset of e-bikes, and the
// cargo group represents electric cargo bikes. Regenerate both facts on load.
export function bikeDetails(
  seed: number,
  id: number,
  segment: number,
): { age: number; fatbike: boolean } {
  const draw = streamSeed({ seed, day: 0 }, 125, id + 1) >>> 0;
  return {
    age: draw % 3,
    fatbike: segment === 1 && Math.floor(draw / 3) % 4 === 0,
  };
}

export const bikePrices = [650, 2500, 4500, 3800];
const purchasePrice = (a: Person) =>
  Math.round(bikePrices[a.segment] * a.value);

// At quote a.years counts completed terms. Issue increments it before
// recording the value, which stays fixed until the next anniversary.
export function bikeValue(a: Person, renewals = a.years) {
  const age = (a.bike?.age ?? 0) + renewals;
  return Math.round(purchasePrice(a) * (1 - 0.1 * Math.min(age, 4)));
}

export function bikeGroup(a: Person) {
  if (a.line !== 2) return;
  if (a.segment === 1 && a.bike?.fatbike) return "bike-fatbike";
  if (a.segment === 3 && purchasePrice(a) >= 4000) return "bike-cargo";
}

export function theftFactor(a: Person, value = bikeValue(a)) {
  const firstYear = value === purchasePrice(a);
  return (firstYear ? 2 : 1) * (bikeGroup(a) ? 3 : 1);
}

export const bikeTheft = (line: number, peril: number) =>
  line === 2 && peril === 0;

// A total theft loses the insured value. Recovery (e.g. a tracker) reduces
// the loss. Repair inflation, fraud and incident size cannot increase it.
export const stolenValue = (
  a: Person,
  severity: number,
  value = bikeValue(a),
) => value * Math.min(1, severity);
