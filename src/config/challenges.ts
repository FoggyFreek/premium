export const horizons = [3, 7, 15] as const;
// A ranked board represents one reproducible world. Bump balance.version
// whenever the challenge or its simulation changes.
export const challenges = [
  {
    years: 3,
    seed: 36489,
    title: "The Founder",
    subtitle: "Build an insurer people trust",
    brief: "Keep early costs low as theft and travel claims rise.",
    minShare: 0.025,
  },
  {
    years: 7,
    seed: 91,
    title: "The Challenger",
    subtitle: "Make cover affordable for more people",
    brief: "Manage motor losses and storm exposure as you expand.",
    minShare: 1,
  },
  {
    years: 15,
    seed: 501,
    title: "The Guardian",
    subtitle: "Keep people insured through hard times",
    brief: "Keep coverage affordable through repeated shocks.",
    minShare: 1.5,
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

export function marketShare(policies: number, population: number) {
  return (100 * policies) / population;
}

export function rankedBusinessReason({
  years,
  marketShare,
  cumulativeCOR,
}: {
  years: number;
  marketShare: number;
  cumulativeCOR: number | null;
}) {
  if (!(marketShare >= rankedChallenge(years).minShare))
    return "Market share below target at finish";
  return cumulativeCOR !== null && cumulativeCOR < 100
    ? ""
    : "Cumulative COR must be below 100%";
}
