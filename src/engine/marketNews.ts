import { postInvestmentIncome } from "./posting";
import world from "../config/world.json";
import type { Game } from "./model";
import { economicYear } from "./economy";
import { cyberOutage } from "./systemStatus";
import { lastDay } from "./state";
import { regulatorFine } from "./formulas";

// Immediate moves in percentage points. The first pair is good news for
// the featured sector, the second pair bad. Secondary moves can diverge.
type Sector =
  | "Bonds"
  | "Green"
  | "Fossil"
  | "Defence"
  | "Tech"
  | "Energy"
  | "Health"
  | "Real estate";
type Story = [string, Partial<Record<Sector, number>>];
const stories: Record<Sector, [Story, Story, Story, Story]> = {
  Bonds: [
    [
      "Pension funds step up bond purchases",
      { Bonds: 1.2, "Real estate": 3, Tech: 1.6, Green: 1 },
    ],
    [
      "Lower freight costs ease pressure on importers",
      { Bonds: 0.9, Energy: 1.4, Fossil: -1.6 },
    ],
    [
      "Weak bond auction rattles lenders",
      { Bonds: -1.2, "Real estate": -3.2, Green: -2, Tech: -1.5 },
    ],
    [
      "Heavy government borrowing lifts yields",
      { Bonds: -0.9, Energy: -1.3, "Real estate": -1.8 },
    ],
  ],
  Green: [
    [
      "Offshore wind auction draws record bids",
      { Green: 4, Fossil: -1.8, Energy: 1 },
    ],
    [
      "Cheaper batteries unlock solar projects",
      { Green: 3.5, Tech: 1.6, Fossil: -1 },
    ],
    [
      "Wind farm permits face long delays",
      { Green: -3.5, Fossil: 1.5, Energy: -1 },
    ],
    ["Solar subsidies expire early", { Green: -4, Fossil: 1.2 }],
  ],
  Fossil: [
    [
      "Export limits lift crude prices",
      { Fossil: 4, Energy: -1.6, Green: 1.3 },
    ],
    ["Gas producers secure overseas contracts", { Fossil: 3, Energy: -1 }],
    [
      "New production floods the oil market",
      { Fossil: -4, Energy: 1.8, Green: -1 },
    ],
    ["Carbon levy hits refineries", { Fossil: -3.5, Green: 2, Energy: -1 }],
  ],
  Defence: [
    [
      "Parliament approves fleet renewal",
      { Defence: 3.5, Tech: 1, Bonds: -0.4 },
    ],
    ["Aerospace firms win export orders", { Defence: 3, Tech: 1.5 }],
    [
      "Peace accord prompts budget cuts",
      { Defence: -3.5, Tech: 1, "Real estate": 1 },
    ],
    ["Procurement audit freezes contracts", { Defence: -3, Tech: -0.8 }],
  ],
  Tech: [
    [
      "Chip makers expand local production",
      { Tech: 4, Energy: 1.3, "Real estate": 1 },
    ],
    ["Cloud providers land major contracts", { Tech: 3.5, Energy: 1.4 }],
    [
      "Chip shortage delays factory orders",
      { Tech: -4, Defence: -1.5, Green: -1.2 },
    ],
    [
      "Data centre plans shelved as demand slows",
      { Tech: -3.5, Energy: -1.4, "Real estate": -1 },
    ],
  ],
  Energy: [
    [
      "Grid operators win investment incentives",
      { Energy: 2.8, Green: 1.8, Tech: 1 },
    ],
    [
      "Regulator approves higher power tariffs",
      { Energy: 2.4, Tech: -1, "Real estate": -1 },
    ],
    ["Price cap squeezes utilities", { Energy: -2.6, Tech: 1, Health: 0.8 }],
    [
      "Grid failures trigger compensation claims",
      { Energy: -3, Green: 1.2, Tech: -1 },
    ],
  ],
  Health: [
    ["New treatment clears clinical trials", { Health: 3, Tech: 0.8 }],
    [
      "Hospital expansion receives funding",
      { Health: 2.6, "Real estate": 1.2, Bonds: -0.3 },
    ],
    ["Medicine price controls tighten", { Health: -2.8, Bonds: 0.3 }],
    ["Hospital equipment orders postponed", { Health: -2.5, Tech: -1 }],
  ],
  "Real estate": [
    [
      "Mortgage approvals surge",
      { "Real estate": 3.2, Energy: 1, Bonds: -0.4 },
    ],
    [
      "New rail links lift suburban land values",
      { "Real estate": 2.8, Green: 1, Fossil: -0.8 },
    ],
    [
      "Office vacancies reach a record high",
      { "Real estate": -3, Energy: -1, Bonds: 0.5 },
    ],
    [
      "Construction costs stall housing projects",
      { "Real estate": -3.2, Bonds: -0.5, Energy: -1 },
    ],
  ],
};

const sectors = world.sectors as Sector[];
// Independent stream so hiring, purchases and claims cannot reroll the news.
function draw(state: { rng: number }) {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let x = Math.imul(state.rng ^ (state.rng >>> 15), 1 | state.rng);
  x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

export function createMarketNews(seed: number, day = 0) {
  const state = { rng: seed };
  const leader = Math.floor(draw(state) * sectors.length);
  const impulse = sectors.map(() => 0);
  return {
    leader,
    impulse,
    reportImpulse: [...impulse],
    next: day + 14 + Math.floor(draw(state) * 14),
    ...state,
    deck: [] as number[],
    previous: sectors.map(() => -1),
    readDay: -1,
    headlines: [] as {
      day: number;
      title: string;
      moves: string;
      article?: string;
      gain: number;
    }[],
  };
}

export const impulseDecay = 0.5 ** (1 / 120);
export function openingTrend(g: Game, i: number, day: number) {
  return g.marketNews.leader === i
    ? Math.min(0.3, 1.6 * g.p["vol" + i]) * 0.5 ** (day / 365)
    : 0;
}

export function cyberReport(g: Game) {
  const outage = cyberOutage(g);
  return outage?.start === g.day && outage.impact ? outage : null;
}

// A warning can change the regulator's level without an intervention. Read
// the actual announcement, including when a later audit changes the level again.
export function regulatorNews(g: Game) {
  const solvency =
    g.solvencyReview?.day === g.day ? g.solvencyReview : undefined;
  const latest = g.audit.reports.at(-1);
  const audit = latest?.day === g.day ? latest : undefined;
  const prefix = "Regulator · ";
  const end = lastDay(g);
  let intervention: { outcome: string; fine: number } | undefined;
  for (let i = g.newsArchive.length - 1; i >= 0; i--) {
    const { day, headline } = g.newsArchive[i];
    if (day < end) break;
    if (!headline.startsWith(prefix)) continue;
    const outcome = headline.slice(prefix.length);
    // Revocation ends play before its headline is posted.
    if (day === (outcome === "Licence revoked" ? end : g.day)) {
      intervention = {
        outcome,
        fine: regulatorFine(g, world.steps.indexOf(outcome)),
      };
      break;
    }
  }
  return audit || intervention || solvency
    ? { audit, intervention, solvency }
    : undefined;
}

export function paperDue(g: Game) {
  return (
    g.audit.pending ||
    g.offers.some((o) => o.sale?.newsDay === g.day) ||
    (g.marketNews.readDay !== g.day &&
      (regulatorNews(g) !== undefined ||
        (g.rivalReview?.day === g.day && g.rivalReview.moves.length > 0) ||
        g.audit.column?.day === g.day ||
        g.audit.complaintStats?.noticeDay === g.day ||
        cyberReport(g) !== null ||
        g.marketNews.headlines.some(
          (item) => item.day === g.day && item.article,
        ) ||
        g.rd.history.some((item) => item.day === g.day && !item.delay)))
  );
}

// Settle price changes directly into cash. Opening a short never creates spendable proceeds.
export function movePrice(
  g: Game,
  stock: Game["stocks"][number],
  move: number,
) {
  g.y.investments += stock.price * stock.units * move;
  if (stock.short) {
    const pnl = -stock.price * stock.short.units * move;
    g.shortBook.gross += pnl;
    postInvestmentIncome(g, pnl);
  }
  stock.price *= 1 + move;
}
export function marketImpact(
  g: Game,
  title: string,
  moves: number[],
  article?: string,
) {
  const state = g.marketNews;
  const before = g.y.investments;
  const labels: string[] = [];
  moves.forEach((move, i) => {
    if (!move) return;
    const stock = g.stocks[i];
    movePrice(g, stock, move);
    const cap = Math.min(0.22, g.p["vol" + i]);
    state.impulse[i] = Math.max(
      -cap,
      Math.min(cap, state.impulse[i] + 1.5 * move),
    );
    labels.push(
      sectors[i] + " " + (move > 0 ? "+" : "") + (100 * move).toFixed(1) + "%",
    );
  });
  const summary = labels.join(" · ");
  state.headlines.unshift({
    day: g.day,
    title,
    moves: summary,
    article,
    gain: g.y.investments - before,
  });
  state.headlines.length = Math.min(12, state.headlines.length);
  // Give existing world events room before the next routine story.
  state.next = Math.max(state.next, g.day + 14);
}

export function marketBulletin(g: Game) {
  const state = g.marketNews;
  if (g.day < state.next) return;
  if (!state.deck.length) state.deck = sectors.map((_, i) => i);
  const [i] = state.deck.splice(Math.floor(draw(state) * state.deck.length), 1);
  // A strong industry attracts more orders, but reversals remain possible.
  const bias =
    openingTrend(g, i, g.day) +
    state.impulse[i] +
    economicYear(g.seed, g.period).returns[i];
  const positive = draw(state) < 0.5 + 0.25 * Math.tanh(bias / g.p["vol" + i]);
  let pick = (positive ? 0 : 2) + Math.floor(draw(state) * 2);
  if (pick === state.previous[i]) pick ^= 1;
  state.previous[i] = pick;
  const [title, changes] = stories[sectors[i]][pick];
  const scale = (0.7 + 0.6 * draw(state)) / 100;
  state.next = g.day + 26 + Math.floor(draw(state) * 13);
  marketImpact(
    g,
    title,
    sectors.map((s) => (changes[s] ?? 0) * scale),
  );
}
