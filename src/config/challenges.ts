export const horizons = [5, 10, 20] as const;
// A ranked board represents one reproducible world. Bump balance.version
// whenever the challenge or its simulation changes.
export const challenges = [
  {
    years: 5,
    seed: 36489,
    title: "The Founder",
    brief: "Keep early costs low as theft and travel claims rise.",
    target: 1000000,
  },
  {
    years: 10,
    seed: 91,
    title: "The CEO",
    brief: "Manage motor losses and storm exposure as you expand.",
    target: 7000000,
  },
  {
    years: 20,
    seed: 501,
    title: "The Tycoon",
    brief: "Protect decades of profit against repeated shocks.",
    target: 14000000,
  },
] as const;
export function rankedSeed(years: number) {
  const challenge = challenges.find((c) => c.years === years);
  if (!challenge) throw Error("Invalid ranked horizon");
  return challenge.seed;
}
