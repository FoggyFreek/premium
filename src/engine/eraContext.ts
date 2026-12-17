import { historySeries, type PublicEra } from "./eraResearch";
import type { Family, Republic } from "./republic";

// Use only the published story and observed rates. These are hypotheses,
// never a readout of the simulated effect, its strength or its true start.
type Interpretation = {
  reason: string;
  question: string;
  bias?: string;
  hypothesis: Partial<Record<Family, 1 | -1>>;
};
export const interpretations: Record<string, Interpretation> = {
  "Investment boom": {
    hypothesis: { collision: 1 },
    reason:
      "New jobs put more commuters on the road. More holidays can increase total losses even if each trip is no riskier.",
    question: "Did collisions and incidents per trip rise together?",
  },
  "Credit squeeze": {
    hypothesis: { collision: -1, crime: 1, burglary: 1, fraud: 1, waterDamage: 1 },
    reason:
      "Financial pressure can increase theft while fewer commutes reduce collisions. Deferred repairs may take years to show up as leaks.",
    question: "Did burglary rise before water damage? Check collisions for a different pattern.",
  },
  "Jobs recovery": {
    hypothesis: { collision: 1, crime: -1 },
    reason:
      "Returning to work can raise traffic exposure while easing the financial pressure behind some crime.",
    question: "Did collisions rise as recorded crime fell, or did vandalism follow a different path?",
  },
  "Rush to the cities": {
    hypothesis: { theft: 1, collision: 1, propertyDamage: 1 },
    reason:
      "Crowded roads and shared parking may concentrate losses. A higher rate per household means more than population growth alone.",
    question: "Are theft and property damage rising in the same regions?",
  },
  "Small-town revival": {
    hypothesis: { collision: 1 },
    reason: "Longer journeys can increase road exposure even where streets are less crowded.",
    question: "Did collisions rise faster than personal accidents in quieter regions?",
  },
  "Retirement wave": {
    hypothesis: { personalAccident: 1, collision: -1 },
    reason:
      "Fewer commutes may reduce collisions while falls increase. Travel incidents measure risk per trip, not how often people travel.",
    question: "Did personal accidents and collisions move in opposite directions?",
  },
  "Organised theft": {
    hypothesis: { theft: 1, burglary: 1, crime: 1, fraud: 1 },
    reason:
      "Resale networks can make both vehicle theft and burglary more profitable. A rise confined to vehicles calls for a narrower explanation.",
    question: "Did burglary and recorded crime rise alongside theft?",
  },
  "Neighbourhood watch": {
    hypothesis: { theft: -1, burglary: -1 },
    reason: "Locks and patrols may deter opportunistic theft more effectively than vandalism.",
    question: "Did theft and burglary fall in several regions or just one?",
  },
  "Fraud inquiry": {
    hypothesis: { fraud: 1, crime: -1 },
    reason: "Investigators can uncover existing schemes while discouraging new attempts.",
    bias: "Better detection can raise recorded fraud even as attempts fall.",
    question: "Did fraud diverge from recorded crime? Check whether the gap lasted after the inquiry.",
  },
  "Safer roads": {
    hypothesis: { collision: -1, personalAccident: -1 },
    reason:
      "Safer junctions may reduce crashes and injuries together. Personal accidents also include injuries away from roads.",
    question: "Did collisions decline more consistently than personal accidents?",
  },
  "Cycling boom": {
    hypothesis: { theft: 1, personalAccident: 1 },
    reason:
      "More bikes competing for secure parking can raise theft per household even if each bike is no more likely to be stolen.",
    question: "Did personal accidents also rise where theft increased?",
  },
  "Car ownership boom": {
    hypothesis: { collision: 1 },
    reason:
      "More journeys can increase collision exposure. Accidental property damage includes incidents unrelated to driving.",
    question: "Did collisions and accidental damage move together?",
  },
  "Maintenance backlog": {
    hypothesis: { waterDamage: 1, fire: 1, flood: 1 },
    reason:
      "Pipes and wiring deteriorate gradually. A single flood can also cause a sudden jump in water damage.",
    question: "Did water damage remain high outside flood years, and did fires rise too?",
  },
  "Housing renewal": {
    hypothesis: { waterDamage: -1, fire: -1, propertyDamage: 1 },
    reason:
      "Renovations can cause short-term accidental damage while replacement pipes and wiring reduce later losses.",
    question: "Did water damage and fires ease after the work while accidental damage peaked earlier?",
  },
  "Building defects": {
    hypothesis: { waterDamage: 1, storm: 1 },
    reason:
      "Faulty construction can let water in even in ordinary weather. A severe storm offers a competing explanation.",
    question: "Did water damage remain elevated when storm damage subsided?",
  },
  "Years of rain": {
    hypothesis: { flood: 1, storm: 1, waterDamage: 1, hail: 1 },
    reason: "Saturated ground can magnify flood losses. One severe storm can dominate a multi-year average.",
    question: "Do flood peaks coincide with storm damage, or does water damage persist between storms?",
  },
  "Hard winters": {
    hypothesis: { waterDamage: 1, collision: 1, personalAccident: 1 },
    reason: "Ice can affect drivers and pedestrians at the same time that frozen pipes fail.",
    question: "Did water damage, collisions and personal accidents peak in the same years?",
  },
  "Prolonged drought": {
    hypothesis: { fire: 1, flood: -1, storm: -1 },
    reason:
      "Dry vegetation can increase fire exposure while lower water levels reduce flooding. One improving risk can conceal another worsening.",
    question: "Did fire and flood rates move apart in the same regions?",
  },
  "Package holiday boom": {
    hypothesis: { travelIncident: 1, travelDisruption: 1 },
    reason:
      "More passengers can strain baggage handling. Both travel rates are per trip, so passenger growth alone cannot explain a higher rate.",
    question: "Did disruptions rise faster than other travel incidents?",
  },
  "Travel health crisis": {
    hypothesis: { travelIncident: 1, travelDisruption: 1, collision: -1 },
    reason:
      "Fewer departures can coexist with more incidents per trip. Restrictions can also reduce road traffic.",
    question: "Did travel disruptions rise while collisions fell?",
  },
  "Routes reopen": {
    hypothesis: { travelDisruption: -1 },
    reason: "Restored capacity may ease disruption per trip even as more travellers buy cover.",
    question: "Did disruption rates settle faster than other travel incidents?",
  },
  "Compensation boom": {
    hypothesis: { personalAccident: 1, propertyDamage: 1, fraud: 1 },
    reason: "More households may pursue compensation for injuries and damage that previously went unclaimed.",
    bias: "More losses may be reported even if incidents stay level.",
    question: "Did injury and damage reports rise together, or did fraud move separately?",
  },
  "Loss of trust": {
    hypothesis: { fraud: -1, propertyDamage: -1, crime: -1 },
    reason: "Disputes can weaken demand for insurance and discourage households from reporting losses.",
    bias: "Fewer reports can hide losses or leave fraud undetected.",
    question: "Did recorded crime and property damage move in the same direction as fraud?",
  },
  "Digital claims": {
    hypothesis: { fraud: 1, propertyDamage: 1 },
    reason:
      "Online forms make smaller losses easier to report. Automated checks may also uncover previously missed fraud.",
    bias: "Easier reporting and better detection can raise case counts.",
    question: "Did fraud and property damage reports increase together or at different times?",
  },
};

// Compare the same periods with one observation removed. A sign reversal is
// a reason for caution, not a significance test. Check both sides of the comparison.
const average = (xs: number[]) => (xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : null);
export function sensitivity(prior: number[], recent: number[]) {
  const a = average(prior),
    b = average(recent);
  if (a === null || b === null || a <= 0 || Math.abs(b / a - 1) < 0.0005) return null;
  for (const values of [recent, prior]) {
    if (values.length < 2) continue;
    for (let i = values.length - 1; i >= 0; i--) {
      const reduced = average(values.filter((_, k) => k !== i))!;
      const base = values === prior ? reduced : a;
      const rate = values === recent ? reduced : b;
      if (base <= 0) continue;
      const change = 100 * (rate / base - 1);
      if (Math.abs(change) >= 0.05 && Math.sign(change) !== Math.sign(b - a))
        return { offset: values === prior ? i - prior.length : i, change };
    }
  }
  return null;
}

// All intervals are half-open. Never read a subsequent year until the player
// has moved the analysis date forward to include it.
export function eraEvidence(rep: Republic, era: PublicEra, family: Family, area: number, through: number) {
  const end = Math.min(era.end ?? through + 1, through + 1);
  const start = Math.max(0, era.start - 3);
  const prior = historySeries(rep, family, area, Math.min(era.start, through + 1), start);
  const recent = historySeries(rep, family, area, end, era.start);
  const before = average(prior);
  const during = average(recent);
  const after = average(historySeries(rep, family, area, Math.min(end + 3, through + 1), end));
  const change = before && during !== null ? 100 * (during / before - 1) : null;
  const flip = sensitivity(prior, recent);
  return {
    before,
    during,
    after,
    change,
    start,
    end,
    reversal: flip && { year: era.start + flip.offset, change: flip.change },
  };
}

// Describe agreement across regions without inferring which one caused the national change.
export function soleRegion<T extends { change: number | null }>(national: number | null, rows: T[]) {
  if (national === null || Math.abs(national) < 0.05 || rows.some((r) => r.change === null)) return null;
  const matches = rows.filter((r) => Math.sign(r.change!) === Math.sign(national));
  return matches.length === 1 && Math.abs(matches[0].change!) >= 0.05 ? matches[0] : null;
}
