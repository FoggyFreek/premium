import type { Person } from "./model";
import { world } from "./core";
import { historySeed } from "./eras";
import { carriers, rivalStrategy, type Strategy } from "./rivals";

// A zero means both quote. Otherwise the value is the sole carrier's owner ID.
// Both established lines start shared in the historical market.
export function initialCatalogue(seed: number) {
  const count =
    2 + Math.floor((3 * historySeed(seed, "rival-lab/number", 1)) / 2 ** 32);
  const extra = historySeed(seed, "rival-lab/extra", 1) / 2 ** 32 > 0.5;
  const first = extra ? Math.ceil(count / 2) : Math.floor(count / 2);
  const order = world.lines
    .map((_, line) => line)
    .filter((line) => !carriers.some((c) => c.line === line))
    .sort(
      (a, b) =>
        historySeed(seed, "rival-lab/catalogue", a) -
        historySeed(seed, "rival-lab/catalogue", b),
    );
  const sole = world.lines.map(() => 0);
  order.slice(0, count).forEach((line, i) => {
    sole[line] = i < first ? 1 : 2;
  });
  return sole;
}

export function entryThresholds(s: Strategy) {
  const caution =
    0.35 * (1 - s.ambition) +
    0.3 * s.margin +
    0.25 * (1 - s.appetite) +
    0.1 * s.prevention;
  return { share: 0.6 + 0.1 * caution, premium: 0.125 + 0.08 * caution };
}

export type Launch = {
  rival: number;
  line: number;
  review: number;
  reason: "price" | "share" | "profit" | "acquisition";
};
export function newRivalMarket(seed: number) {
  return {
    sole: initialCatalogue(seed),
    shareStreak: [0, 0],
    priceStreak: world.lines.map(() => 0),
    lastLaunch: carriers.map((): number | null => null),
    lastAttack: [-4, -4],
    launches: [] as Launch[],
  };
}
export type RivalMarket = ReturnType<typeof newRivalMarket>;

// Both the historical and live markets use the same review clock. Review 0 is
// the last historical quarter. One-off price spikes never trigger a launch.
export function reviewEntries(
  market: RivalMarket,
  seed: number,
  review: number,
  veritasShare: number,
  volume: number[],
  premiums: number[][],
  playerProfit: number[] = [],
) {
  const launches: Launch[] = [];
  const { sole, shareStreak, priceStreak, lastLaunch } = market;
  for (const j of [0, 1]) {
    const rival = j + 1,
      other = 1 - j;
    const limits = entryThresholds(rivalStrategy(seed, rival));
    const share = j === 0 ? 1 - veritasShare : veritasShare;
    shareStreak[j] =
      share >= limits.share ? Math.min(2, shareStreak[j] + 1) : 0;
    let expensive = -1,
      profitable = -1,
      largest = -1;
    for (let line = 0; line < sole.length; line++) {
      if (sole[line] !== other + 1) continue;
      if (playerProfit[line] > (playerProfit[profitable] ?? 0))
        profitable = line;
      const price = premiums[other][line];
      priceStreak[line] =
        price >= limits.premium ? Math.min(2, priceStreak[line] + 1) : 0;
      if (
        priceStreak[line] === 2 &&
        share >= 0.45 &&
        (expensive < 0 || price > premiums[other][expensive])
      )
        expensive = line;
      if (
        shareStreak[j] === 2 &&
        (largest < 0 || volume[line] > volume[largest])
      )
        largest = line;
    }
    const line =
      expensive >= 0 ? expensive : profitable >= 0 ? profitable : largest;
    const previous = lastLaunch[j];
    if (line < 0 || (previous !== null && review - previous < 4)) continue;
    const entry: Launch = {
      rival,
      line,
      review,
      reason: expensive >= 0 ? "price" : profitable >= 0 ? "profit" : "share",
    };
    sole[line] = 0;
    priceStreak[line] = 0;
    lastLaunch[j] = review;
    market.launches.push(entry);
    launches.push(entry);
  }
  return launches;
}

export function rivalBooks(agents: Person[]) {
  const counts = carriers.map(() => world.lines.map(() => 0));
  for (const a of agents)
    if (a.owner > 0 && a.owns[a.line]) counts[a.owner - 1][a.line]++;
  const volume = counts[0].map((n, l) => n + counts[1][l]);
  const total = volume.reduce((sum, n) => sum + n, 0);
  return {
    counts,
    volume,
    veritasShare: total
      ? counts[0].reduce((sum, n) => sum + n, 0) / total
      : 0.5,
  };
}
