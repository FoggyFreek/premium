import { expectation, partnerVec, M } from "./analytics";
import { clamp, world } from "./core";
import { costPressure } from "./economy";
import { marketBase, marketFrequency, quote, standard } from "./formulas";
import type { Game, Person } from "./model";
import type { Offer } from "./partnerReach";
import { news } from "./posting";
import { foundations } from "./rivalHistory";
import { entryThresholds, rivalBooks } from "./rivalMarket";
import { carriers, rivalStrategy, saleTerms, type Strategy } from "./rivals";

export type SaleReason = "loss" | "concentration" | "share" | "risk" | "prices";
export const saleReasons: Record<SaleReason, string> = {
  loss: "Expected losses",
  concentration: "Excess exposure",
  share: "Falling market share",
  risk: "Risk mix",
  prices: "Price cuts",
};
export type Sale = {
  area: number;
  cause: SaleReason;
  ids: number[];
  repeat: number;
  proof: number;
  regionalLoss: number;
  retry: { price: number; policies: number } | null;
  outcome: null | "player" | "rival" | "unsold";
  entry: boolean;
  until: number;
  newsDay: number;
  retryDay: number;
};

export function newSeller() {
  return {
    reviewed: 0,
    shares: [] as number[],
    pressure: 0,
    streak: 0,
    ready: 0,
    listed: [] as number[],
  };
}

const expenses = 0.13;
const regions = world.cities.length;
const sum = (values: number[]) => values.reduce((n, x) => n + x, 0);

// The seller has no player ledger. Value the current policies using published
// frequency, current costs and the tariff actually in force at this review.
function forecast(g: Game, j: number, line: number, people: Person[]) {
  const base = g.rivals[j][line];
  const terms = { ...standard(g.p, line), base };
  let premium = 0,
    claims = 0,
    repeat = 0,
    proof = 0;
  for (const a of people) {
    premium += quote(g.p, terms, a);
    claims += sum(expectation(g.p, a, terms).cost);
    if (a.history + a.prior >= 2) repeat++;
    if (a.value > 1.2) proof++;
  }
  const factor =
    marketFrequency(g.seed, line, g.period) * (1 + costPressure(g, line) / 100);
  const count = Math.max(1, Math.round(g.p.population / g.agents.length));
  return {
    base,
    count,
    premium: premium * count,
    loss: (claims * factor) / premium,
    repeat: repeat / people.length,
    proof: proof / people.length,
  };
}

function pressure(
  s: Strategy,
  combined: number,
  top: number,
  slide: number,
  risky: number,
  cut: boolean,
) {
  const reasons: Record<SaleReason, number> = {
    loss:
      combined -
      (1.024 + 0.06 * s.appetite + 0.03 * s.ambition - 0.066 * s.margin),
    concentration:
      (top - (0.386 + 0.13 * s.appetite + 0.045 * s.ambition)) * 0.53,
    share: (slide - 0.028 - 0.042 * s.ambition) * 0.95,
    risk: (risky - 0.33 + 0.152 * s.prevention - 0.05 * s.appetite) * 0.62,
    prices: cut && combined > 1 ? 0.045 : 0,
  };
  const causes = Object.keys(reasons) as SaleReason[];
  const cause = causes.reduce((a, b) => (reasons[b] > reasons[a] ? b : a));
  const stress = clamp(
    reasons[cause] + 0.25 * sum(causes.map((k) => Math.max(0, reasons[k]))),
    0,
    0.115,
  );
  return { cause, stress };
}

type Lot = {
  key: number;
  line: number;
  area: number;
  people: Person[];
  values: ReturnType<typeof forecast>;
};

// Prefer a viable regional book that frees the exposure causing the pressure.
// Avoid dumping only uninsurable risks or sacrificing a core market first.
function rank(
  lot: Lot,
  s: Strategy,
  cause: SaleReason,
  home: number,
  exclusive: boolean,
  weight: number,
  skew: number,
) {
  const { area, people, values } = lot;
  const risk = (values.repeat + 0.3 * values.proof) * s.prevention;
  const focus =
    cause === "concentration"
      ? 0.54 * weight
      : cause === "risk"
        ? 0.42 * risk
        : cause === "share"
          ? -0.3 * weight
          : 0.095 * risk;
  const fit =
    -1.85 *
    Math.abs(values.loss - (0.798 + 0.052 * s.appetite + 0.036 * s.margin));
  return (
    fit +
    focus -
    (area === home ? 0.06 : 0) -
    (exclusive ? 0.04 * s.ambition : 0) +
    skew * 1.1 +
    Math.min(0.09, 0.00065 * people.length)
  );
}

function list(
  g: Game,
  j: number,
  lot: Lot,
  people: Person[],
  cause: SaleReason,
  prior?: Offer,
) {
  const { area, line } = lot;
  const { repeat, proof, ...book } = forecast(g, j, line, people);
  const rate = clamp(
    0.16 * saleTerms(g.seed, j + 1).price - 0.3 * Math.max(0, book.loss - 0.87),
    0.065,
    0.24,
  );
  const policies = book.count * people.length;
  let price = Math.round(rate * book.premium);
  if (prior)
    price = Math.floor(
      0.75 *
        Math.min(
          price,
          (prior.price * policies) / prior.policies,
          (prior.price * book.premium) / prior.premium,
        ),
    );
  const sale: Sale = {
    area,
    cause,
    ids: people.map((a) => a.id),
    repeat,
    proof,
    regionalLoss: lot.values.loss,
    retry: prior ? { price: prior.price, policies: prior.policies } : null,
    outcome: null,
    entry: false,
    until: 0,
    newsDay: g.day,
    retryDay: 0,
  };
  for (const a of people) a.agency = carriers[j].partner + 1;
  return {
    ...book,
    partner: carriers[j].partner,
    line,
    policies,
    members: people.length,
    price,
    sale,
  };
}

export function reviewSales(g: Game) {
  const pending = new Set(g.desk.pending.map((q) => q.agent));
  const cells = carriers.map(() =>
    Array.from({ length: world.lines.length * regions }, (): Person[] => []),
  );
  const volume = world.lines.map(() => 0),
    areaSize = world.cities.map(() => 0),
    size = carriers.map(() => 0);
  for (const a of g.agents) {
    if (a.owner <= 0 || !a.owns[a.line]) continue;
    size[a.owner - 1]++;
    areaSize[a.area]++;
    volume[a.line]++;
    if (!a.agency && !pending.has(a.id))
      cells[a.owner - 1][a.line * regions + a.area].push(a);
  }
  const total = sum(size),
    home = foundations(g.seed);
  const proposals: ReturnType<typeof list>[] = [];
  const days = Math.round(g.p.reprice);
  for (const [j, { rival, partner }] of carriers.entries()) {
    const seller = g.sellers[j],
      o = g.offers[partner],
      old = o.sale;
    if (seller.reviewed === g.day) continue;
    seller.reviewed = g.day;
    const s = rivalStrategy(g.seed, rival);
    const share = total ? size[j] / total : 0;
    seller.shares.push(share);
    if (seller.shares.length > 5) seller.shares.shift();
    const slide = Math.max(0, seller.shares[0] - share);
    const byLine = world.lines.map(() => 0);
    const lots: Lot[] = [];
    let claims = 0,
      repeats = 0;
    for (const [key, people] of cells[j].entries()) {
      if (!people.length) continue;
      const line = Math.floor(key / regions),
        area = key % regions;
      const values = forecast(g, j, line, people);
      byLine[line] += values.premium;
      claims += values.premium * values.loss;
      repeats += values.premium * values.repeat;
      lots.push({ line, area, key, people, values });
    }
    const premium = sum(byLine);
    const cut = g.rivalReview?.moves.some(
      (m) => m.rival === rival && ["war", "challenge", "cut"].includes(m.kind),
    );
    const { stress, cause } = pressure(
      s,
      expenses + claims / (premium || 1),
      Math.max(...byLine) / (premium || 1),
      slide,
      repeats / (premium || 1),
      !!cut,
    );
    seller.pressure = stress > 0 ? 0.9 * seller.pressure + stress : 0;
    seller.streak = stress > 0 ? seller.streak + 1 : 0;
    if (!premium || o.state === "pending" || (old && old.until >= g.day))
      continue;

    const other = g.offers[carriers[1 - j].partner];
    const overlaps = (l: Lot) =>
      proposals.some((p) => p.line === l.line && p.sale.area === l.area) ||
      (other.line === l.line &&
        other.sale?.area === l.area &&
        (other.state === "pending" || other.sale.until >= g.day));
    // Retry once, on the third review after listing. Never replace departed members.
    if (old?.retryDay) {
      if (g.day < old.retryDay) continue;
      old.retryDay = 0;
      const lot = lots.find((l) => l.line === o.line && l.area === old.area);
      if (lot && !overlaps(lot)) {
        const ids = new Set(old.ids);
        const remaining = lot.people.filter((a) => ids.has(a.id));
        if (
          remaining.length >= Math.max(4, 0.4 * old.ids.length) &&
          (stress > 0 || forecast(g, j, o.line, remaining).loss + expenses > 1)
        ) {
          proposals.push(list(g, j, lot, remaining, old.cause, o));
          continue;
        }
      }
    }
    if (
      g.day < seller.ready ||
      seller.streak < 2 ||
      seller.pressure <
        0.12 + 0.05 * s.ambition + 0.03 * s.appetite - 0.035 * s.margin
    )
      continue;
    if (
      o.signed &&
      (partnerVec(g.month, partner)[M.earned] > 0 ||
        g.book.some((id) => g.contracts[id]?.partner === partner))
    )
      continue;
    let best: Lot | undefined,
      score = -Infinity;
    for (const lot of lots) {
      const { line, area, key, people } = lot,
        sole = g.rivalMarket.sole[line];
      if (
        people.length < 20 ||
        seller.listed.includes(key) ||
        (sole && sole !== rival) ||
        overlaps(lot)
      )
        continue;
      if (
        g.rivalMarket.launches.some(
          (x) => x.line === line && g.day / days - x.review < 3,
        )
      )
        continue;
      const skew =
        people.length / size[j] - (volume[line] * areaSize[area]) / total ** 2;
      const value = rank(
        lot,
        s,
        cause,
        home[j].home,
        sole === rival,
        byLine[line] / premium,
        skew,
      );
      if (value > score) {
        best = lot;
        score = value;
      }
    }
    if (!best) continue;
    const { people, values } = best;
    const target = Math.min(
      0.32 * people.length,
      0.007 * size[j],
      (2e6 * people.length) / values.premium,
    );
    const n = clamp(Math.round(target * saleTerms(g.seed, rival).size), 5, 36);
    const sample = Array.from(
      { length: n },
      (_, i) => people[Math.floor(((i + 0.5) * people.length) / n)],
    );
    proposals.push(list(g, j, best, sample, cause));
    seller.ready = g.day + 360;
    seller.listed.push(best.key);
    seller.pressure = seller.streak = 0;
  }
  return proposals;
}

// The outside bidder prices the first term at the seller's tariff and the
// renewal at its own rate. It cannot buy its way past the seller's entry limit.
function bid(g: Game, id: number, loss: number) {
  const o = g.offers[id],
    sale = o.sale!,
    seller = world.partners[id].rival;
  const j = 2 - seller,
    s = rivalStrategy(g.seed, j + 1);
  const books = rivalBooks(g.agents),
    volume = sum(books.volume),
    size = sum(books.counts[j]);
  const limit = entryThresholds(rivalStrategy(g.seed, seller)).share;
  if (!volume || (size + sale.ids.length) / volume > limit) return false;
  const entry = g.rivalMarket.sole[o.line] === seller;
  const base = marketBase(g.p, g.seed, o.line, g.period, g.day);
  const renewal = entry ? base : g.rivals[j][o.line];
  const target = clamp(
    Math.max(renewal, base * (0.99 + 0.12 * s.margin)),
    0.86 * o.base,
    1.22 * o.base,
  );
  const appeal =
    0.075 * s.ambition +
    0.06 * s.appetite -
    0.085 * s.margin -
    0.15 * s.prevention * (sale.repeat + 0.3 * sale.proof);
  const gap = clamp((0.55 - size / volume) * 0.55, -0.075, 0.13);
  const ceiling =
    1 -
    expenses -
    loss +
    1.55 * (((1 - expenses) * target) / o.base - loss) +
    appeal +
    gap +
    (entry ? 0.08 + 0.1 * s.ambition : 0);
  return ceiling >= o.price / o.premium;
}

// Only staffed, completed research can form a view, using the analyst's
// estimate rather than disclosing the bidder's actual decision.
export function rivalInterest(g: Game, id: number) {
  const o = g.offers[id];
  if (
    !o.sale ||
    o.state !== "pending" ||
    !o.estimate ||
    !g.teams[3].count ||
    (g.rivalReview?.observations ?? 0) < 4
  )
    return null;
  return bid(g, id, o.estimate);
}

export function saleHeadline(g: Game, id: number) {
  const { name, rival } = world.partners[id],
    o = g.offers[id],
    sale = o.sale!;
  const line = world.lines[o.line],
    region = world.cities[sale.area].name;
  if (sale.outcome === "unsold")
    return `${name} keeps its ${line} policies in ${region} after both buyers pass`;
  if (sale.outcome === "player")
    return `Your company buys ${line} policies from ${name} in ${region}`;
  if (sale.outcome === "rival") {
    const buyer = carriers[2 - rival].name;
    return sale.entry
      ? `${buyer} enters ${line} by buying from ${name} in ${region}`
      : `${buyer} buys ${line} policies from ${name} in ${region}`;
  }
  return sale.retry
    ? `${name} cuts the asking price for ${line} policies in ${region}`
    : `${name} offers first refusal on ${line} policies in ${region}`;
}

// All exits from the exclusive window converge here, including a seller
// walking away from a counterbid. A failed transfer never closes quotes.
export function settleSale(g: Game, id: number, player: boolean) {
  const o = g.offers[id],
    sale = o.sale;
  if (!sale || sale.outcome) return;
  const { name, rival } = world.partners[id];
  const buyer = 3 - rival;
  const acquired = !player && bid(g, id, o.loss);
  sale.outcome = player ? "player" : acquired ? "rival" : "unsold";
  sale.newsDay = g.day;
  if (sale.outcome === "unsold" && !sale.retry) {
    // Leave at least two full quarters to run off after a late answer.
    sale.retryDay = Math.max(o.arrives + 270, g.day + 180);
  }
  if (acquired) {
    const m = g.rivalMarket,
      line = o.line;
    if (m.sole[line] === rival) {
      const review = Math.floor(g.day / Math.round(g.p.reprice));
      m.sole[line] = 0;
      m.priceStreak[line] = 0;
      m.lastLaunch[buyer - 1] = review;
      m.launches.push({ line, rival: buyer, review, reason: "acquisition" });
      g.rivals[buyer - 1][line] = marketBase(
        g.p,
        g.seed,
        line,
        g.period,
        g.day,
      );
      sale.entry = true;
    }
    for (const agent of sale.ids) g.agents[agent].owner = buyer;
  }
  news(g, saleHeadline(g, id));
  if (player || acquired) {
    sale.until = g.day + saleTerms(g.seed, rival).days - 1;
    news(
      g,
      `${name} suspends ${world.lines[o.line]} quotes in ${world.cities[sale.area].name}`,
    );
  }
}
