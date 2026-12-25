export const horizons = [3, 7, 15] as const;
// A ranked board represents one reproducible world. Bump balance.version
// whenever the challenge or its simulation changes.
export const challenges = [
  {
    years: 3,
    seed: 36489,
    title: "The Founder",
    brief: "Keep early costs low as theft and travel claims rise.",
    target: 1000000,
  },
  {
    years: 7,
    seed: 91,
    title: "The CEO",
    brief: "Manage motor losses and storm exposure as you expand.",
    target: 12000000,
  },
  {
    years: 15,
    seed: 501,
    title: "The Tycoon",
    brief: "Protect long-term profits against repeated shocks.",
    target: 90000000,
  },
] as const;
export function rankedSeed(years: number) {
  const challenge = challenges.find((c) => c.years === years);
  if (!challenge) throw Error("Invalid ranked horizon");
  return challenge.seed;
}
