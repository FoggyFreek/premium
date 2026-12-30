import type { Screening } from "./applicationRisk";
import type { Person, Product } from "./model";
import { limitOf } from "./coverage";
import { bikePrices, bikeValue } from "./bikes";

// Reporting estimates per policy in euros, in risks.json segment order.
// Bike theft also uses the value at issue as the gross loss.
const referenceValues = [
  [18000, 30000, 45000, 42000], // car
  [1800, 3200, 15000, 12500], // motorbike / moped
  bikePrices,
  [350, 1100, 1400, 1800], // travel per person
  [6500, 23000, 48000, 82000], // caravan / camper
  [180000, 260000, 450000, 195000], // buildings
  [12000, 35000, 75000, 120000], // contents
];

export const liabilityLine = 7;
export type Contract = Product & {
  // First direct term after migrating from a partner. The next anniversary
  // completes a full direct year, so later terms can use the original join date.
  directSince?: number;
  screening?: Screening;
  insuredValue?: number;
  travelValues?: { tripsPerYear: number; trip: number; baggage: number };
};

export function issueContract(a: Person, terms: Product): Contract {
  const contract: Contract = { ...terms };
  delete contract.screening;
  if (a.line === liabilityLine) return contract;
  if (a.line === 2) {
    contract.insuredValue = bikeValue(a, Math.max(0, a.years - 1));
    return contract;
  }
  const base = referenceValues[a.line][a.segment] * a.value;
  if (a.line !== 3) {
    contract.insuredValue = Math.round(base);
    return contract;
  }

  // Expected frequency is descriptive only. Value one trip at a time,
  // even when an annual policy covers several trips.
  const income = Math.sqrt(a.income / 50000);
  const party = 1 + 0.65 * (a.household - 1);
  const tripsPerYear =
    Math.round(100 * (0.6 + a.travel) * income * Math.sqrt(party)) / 100;
  const trip = limitOf(terms, 3, 1) ? Math.round(base * income * party) : 0;
  const baggage = limitOf(terms, 3, 2)
    ? Math.round(650 * a.value * income * party)
    : 0;
  contract.travelValues = { tripsPerYear, trip, baggage };
  if (trip + baggage > 0) contract.insuredValue = trip + baggage;
  return contract;
}
