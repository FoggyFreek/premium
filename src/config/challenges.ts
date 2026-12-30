export const horizons = [3, 7, 15] as const;
// A ranked board represents one reproducible world. Bump balance.version
// whenever the challenge or its simulation changes.
export const challenges = [
  {
    years: 3,
    seed: 36489,
    title: "The Founder",
    brief: "Keep early costs low as theft and travel claims rise.",
    minPolicies: 1_000,
    alternative: { minPolicies: 501, profitAbove: 750_000 },
    target: null,
  },
  {
    years: 7,
    seed: 91,
    title: "The CEO",
    brief: "Manage motor losses and storm exposure as you expand.",
    minPolicies: 1,
    target: 12000000,
  },
  {
    years: 15,
    seed: 501,
    title: "The Tycoon",
    brief: "Protect long-term profits against repeated shocks.",
    minPolicies: 1,
    target: 90000000,
  },
] as const;
export function rankedChallenge(years: number) {
  const challenge = challenges.find((c) => c.years === years);
  if (!challenge) throw Error("Invalid ranked horizon");
  return challenge;
}
export function rankedSeed(years: number) {
  return rankedChallenge(years).seed;
}

// Use the two whole points players see, including on the replayed global board.
export function rankedScore(ethics: number, reputation: number) {
  return Math.round(ethics) + Math.round(reputation);
}

export function rankedBusinessReason(
  years: number,
  policies: number,
  underwriting: number,
) {
  const challenge = rankedChallenge(years);
  if (challenge.years === 3) {
    const { alternative } = challenge;
    if (policies < alternative.minPolicies)
      return "Fewer than 501 active policies at finish";
    if (
      policies < challenge.minPolicies &&
      !(underwriting > alternative.profitAbove)
    )
      return "Below 1,000 active policies, underwriting profit must exceed €750,000";
  } else if (policies < challenge.minPolicies)
    return "No active policies at finish";
  return underwriting > 0
    ? ""
    : "No underwriting profit before investment returns";
}
