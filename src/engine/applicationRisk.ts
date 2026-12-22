import type { Person } from "./model";

// Each flag has its own remedy. This assessment is frozen at issue so that
// reporting a claim cannot change the terms in the middle of a policy year.
export const conditionFee = 12;
export const staffCheckFee = 4;
export const repeatFactor = 1.2;
export const valueFactor = 1.15;
export const unpaidShare = 0.25;
export function applicationFlags(a: Person) {
  return [
    a.verified || a.caught > 0,
    a.missed >= 2,
    a.prior + a.history >= 2,
    a.value > 1.2,
  ];
}
// An underwriter verifies that the agreed precautions are actually in place.
export const verifiedPrevention = 0.1;
export function applicationRisk(
  a: Person,
  condition: boolean,
  supervised = false,
) {
  const [fraud, arrears, repeat, valuable] = applicationFlags(a);
  if (!fraud && !arrears && !repeat && !valuable) return;
  return {
    fraud,
    arrears,
    repeat,
    valuable,
    condition,
    supervised: condition && supervised,
  };
}
export type Screening = ReturnType<typeof applicationRisk>;
export const claimFrequencyFactor = (s: Screening) =>
  s?.supervised
    ? 1 - verifiedPrevention
    : s?.repeat && !s.condition
      ? repeatFactor
      : 1;
export const claimValueFactor = (s: Screening) =>
  s?.valuable && !s.condition ? valueFactor : 1;
export const unpaidRate = (s: Screening) =>
  s?.arrears && !s.condition ? unpaidShare : 0;
export const fraudMultiplier = (a: Person, s: Screening) =>
  (a.verified || a.caught) && !(s?.condition && s.fraud) ? 2 : 1;
