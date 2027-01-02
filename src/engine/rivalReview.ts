import { costs as lineCosts, lineTotal, M } from "./analytics";
import { rivalSavings } from "./awareness";
import { clamp, random, stream, world, type Params } from "./core";
import { effectiveBase, marketBase } from "./formulas";
import { marketLevel } from "./marketCycle";
import type { Game } from "./model";
import { news } from "./posting";
import { reviewEntries, rivalBooks } from "./rivalMarket";
import {
  carriers,
  rivalStrategy,
  rivalTerms,
  type Requirement,
  type RivalMove,
  type Strategy,
} from "./rivals";
import { analysisPaused } from "./systemStatus";

// Half the response is the point at which a discount risks a price war.
export const warThreshold = (p: Params, ambition: number) =>
  Math.max(
    1,
    Math.ceil(0.5 * p.population * (p.priceWar ?? 0) * (1.3 - 0.6 * ambition)),
  );

// A soft market puts pressure on margins. A cautious insurer may refuse
// repeat claimants, while a prevention-minded one prefers documentation.
export function requirement(s: Strategy, pressure: number): Requirement {
  const refuse = 0.12 * (1 - s.appetite) + 0.04 * s.margin;
  const proof = 0.14 * s.prevention;
  if (pressure + Math.max(refuse, proof) < 0.17 + 0.04 * s.ambition)
    return "open";
  return refuse > proof ? "repeat" : "proof";
}

export function rivalTariff(
  s: Strategy,
  base: number,
  target: number,
  before: number,
  restore: boolean,
  saved: number,
  draw: number,
) {
  const rate = restore
    ? before * (1.02 + 0.04 * s.margin)
    : target * (1 + 0.02 * (s.margin - s.ambition) + 0.01 * (0.5 - s.appetite));
  return clamp(
    rate * (1 - saved * (0.25 + 0.5 * s.prevention)) * (0.99 + 0.02 * draw),
    base * 0.8,
    base * 1.25,
  );
}

export function rivalHeadline(move: RivalMove) {
  const name = carriers[move.rival - 1].name;
  const line = world.lines[move.line];
  switch (move.kind) {
    case "enterProfit":
      return `${name} enters ${line} after two profitable quarters for you`;
    case "enterPrice":
      return `${name} enters ${line} after sustained high prices`;
    case "enterShare":
      return `${name} launches ${line} to challenge the market leader`;
    case "challenge":
      return `${name} cuts ${line} prices to win back market share`;
    case "watch":
      return `${name} starts matching discounts for ${line}`;
    case "war":
      return `Price war as ${name} targets ${line}`;
    case "raise":
      return `${name} raises rates for ${line}`;
    case "cut":
      return `${name} cuts rates for ${line}`;
    case "repeat":
      return `${name} turns away repeat claimants for ${line}`;
    case "proof":
      return `${name} requires proof of purchase for high-value ${line} policies`;
  }
}

// Compare issued policies with the same weighted rival sample as the map.
// Use closed Data room months so one lucky quarter cannot justify entry.
function entryProfit(g: Game, volume: number[]) {
  if (g.months.length < 6) return [];
  const weight = g.p.population / Math.max(1, g.agents.length);
  return volume.map((count, line) => {
    const active = g.lines[line].active;
    if (
      !g.rivalMarket.sole[line] ||
      !g.products[line] ||
      !active ||
      active < 0.05 * (active + count * weight)
    )
      return 0;
    let profit = 0;
    for (const offset of [6, 3]) {
      let earned = 0,
        expenses = 0;
      const start = g.months.length - offset;
      for (let i = start; i < start + 3; i++) {
        const month = g.months[i];
        const row = lineTotal(month, line);
        earned += row[M.earned];
        expenses += row[M.claimed] + lineCosts(month, line);
      }
      if (earned <= 0 || expenses > 0.95 * earned) return 0;
      profit += earned - expenses;
    }
    return profit;
  });
}

export function repriceRivals(g: Game) {
  const { p } = g;
  if (g.day % Math.round(p.reprice) !== 0) return;
  stream(g, 6);
  const savings = rivalSavings(g);
  const review = g.day / Math.round(p.reprice);
  const market = g.rivalMarket;
  const books = rivalBooks(g.agents);
  const bases = world.lines.map((_, line) =>
    marketBase(p, g.seed, line, g.period, g.day),
  );
  const costs = bases.map((base, l) => base / marketLevel(p, g.seed, l, g.day));
  const priorPrices = g.rivals.map((row) => row.slice());
  const restoring = g.rivals.map(
    (_, j) =>
      g.rivalRatios[j] >
      p.raise + 0.08 * (0.5 - rivalStrategy(g.seed, j + 1).margin),
  );
  const rules: Requirement[][] = [];
  let pricing: RivalMove | undefined;
  let contest: RivalMove | undefined;
  let tightening: RivalMove | undefined;
  let biggest = 0.1,
    strongest = 0,
    tightest = -Infinity;
  g.rivals.forEach((prices, j) => {
    const rival = j + 1;
    const s = rivalStrategy(g.seed, rival);
    const aggression = clamp(
      (j ? p.harbour : p.veritas) * (0.65 + 0.7 * s.ambition),
    );
    const threshold = warThreshold(p, s.ambition);
    const restore = restoring[j];
    rules[j] = [];
    for (let line = 0; line < prices.length; line++) {
      const base = bases[line];
      const before = prices[line];
      const product = g.products[line];
      const tariff = product ? effectiveBase(product, g.seed) : base;
      // Small carriers cannot pull the whole market up by raising prices.
      const influence =
        tariff > base
          ? clamp(g.policies / (0.05 * p.population))
          : clamp(g.lines[line].active / (2 * threshold));
      const saved = savings?.[j][line] ?? 0;
      const pressure = (costs[line] * (1 - saved)) / before - 1;
      const rule = requirement(s, pressure);
      rules[j].push(rule);
      const target = base + (tariff - base) * influence * aggression;
      // Preserve channel 6's one draw per carrier and product.
      const after = rivalTariff(
        s,
        base,
        target,
        before,
        restore,
        saved,
        random(g),
      );
      const prior = rivalTerms(g, rival, line);
      // Dormant lines retain the public index for demand calculations only.
      prices[line] = prior.offered ? after : base;
      if (!prior.offered) continue;
      if (prior.until && prior.area < 0) continue;
      const move = { rival, line, before, after };
      const change = Math.abs(after / before - 1);
      const response = (1 - tariff / base) * influence * aggression;
      if (
        !restore &&
        tariff < base * 0.97 &&
        influence >= 0.25 &&
        response > 0 &&
        after < base
      ) {
        const kind = influence >= 0.5 ? "war" : "watch";
        // A price war takes precedence over an early warning on another line.
        if (
          !contest ||
          (kind === contest.kind ? response > strongest : kind === "war")
        ) {
          strongest = response;
          contest = { ...move, kind };
        }
      }
      if (change >= biggest) {
        biggest = change;
        pricing = { ...move, kind: after > before ? "raise" : "cut" };
      }
      if (rule !== "open" && rule !== prior.rule && pressure > tightest) {
        tightest = pressure;
        tightening = { ...move, kind: rule };
      }
    }
  });
  const moves: RivalMove[] = [];
  const premiums = g.rivals.map((row) =>
    row.map((price, l) => price / costs[l] - 1),
  );
  const launches = reviewEntries(
    market,
    g.seed,
    review,
    books.veritasShare,
    books.volume,
    premiums,
    entryProfit(g, books.volume),
  );
  for (const [j, prices] of g.rivals.entries()) {
    const rival = j + 1,
      other = 1 - j,
      s = rivalStrategy(g.seed, rival);
    const launch = launches.find((e) => e.rival === rival);
    // When the leader has no exclusive line left, contest its largest
    // advantage instead. Never start a second fight during margin repair.
    let target = launch?.line ?? -1;
    if (
      !launch &&
      !restoring[j] &&
      market.shareStreak[j] === 2 &&
      !market.sole.includes(other + 1) &&
      review - market.lastAttack[j] >= 4
    ) {
      let largest = 0;
      for (const [l, count] of books.counts[other].entries()) {
        if (
          market.sole[l] ||
          rivalTerms(g, rival, l).until ||
          rivalTerms(g, other + 1, l).until
        )
          continue;
        const gap = count - books.counts[j][l];
        if (gap > largest) {
          target = l;
          largest = gap;
        }
      }
    }
    if (target >= 0) {
      const before = priorPrices[j][target];
      const rivalPrice = g.rivals[other][target];
      // Enter at a modest discount. A challenger already selling every
      // competing line can cross the switching tolerance for one quarter.
      const discount = launch
        ? 0.04 + 0.02 * s.ambition + 0.01 * s.appetite - 0.01 * s.margin
        : 0.07 + 0.03 * s.ambition + 0.02 * s.appetite - 0.01 * s.margin;
      const floor = launch
        ? Math.max(0.88 * bases[target], 0.9 * costs[target])
        : Math.max(0.85 * bases[target], 0.84 * costs[target]);
      const offer = Math.max(floor, rivalPrice * (1 - discount));
      const standard = prices[target];
      if (!restoring[j]) prices[target] = Math.min(standard, offer);
      const after = prices[target];
      if (launch || after < standard) market.lastAttack[j] = review;
      if (
        launch ||
        (after < standard && after < before * 0.98 && after < rivalPrice)
      ) {
        moves.push({
          rival,
          line: target,
          kind: launch
            ? launch.reason === "price"
              ? "enterPrice"
              : launch.reason === "profit"
                ? "enterProfit"
                : "enterShare"
            : "challenge",
          before: launch ? rivalPrice : before,
          after,
        });
      }
    }
    let loss = 0,
      active = 0;
    for (const [l, price] of prices.entries()) {
      if (market.sole[l] && market.sole[l] !== rival) continue;
      loss += (0.96 * bases[l] * (1 - (savings?.[j][l] ?? 0))) / price;
      active++;
    }
    g.rivalRatios[j] = loss / active;
  }
  const previous = g.rivalReview?.contest;
  if (
    contest &&
    (contest.kind !== previous?.kind ||
      contest.rival !== previous.rival ||
      contest.line !== previous.line)
  )
    pricing = contest;
  if (pricing) {
    const story = pricing;
    if (!moves.some((m) => m.rival === story.rival && m.line === story.line)) {
      story.after = g.rivals[story.rival - 1][story.line];
      if (
        story.kind === "watch" ||
        story.kind === "war" ||
        Math.abs(story.after / story.before - 1) >= 0.1
      )
        moves.push(story);
    }
  }
  if (tightening) moves.push(tightening);
  const staffed = g.teams[3].count > 0 && !analysisPaused(g);
  const observations = Math.min(
    4,
    (g.rivalReview?.observations ?? 0) + Number(staffed),
  );
  g.rivalReview = { day: g.day, observations, rules, moves, contest };
  for (const move of moves) news(g, rivalHeadline(move));
}
