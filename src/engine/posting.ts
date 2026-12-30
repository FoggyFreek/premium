// The only ways to record news, reputation, money and complaints in a game.
import type { ComplaintSource } from "./audit";
import { clamp } from "./core";
import type { Game } from "./model";
import { lastDay } from "./state";

export function recordInside(g: Pick<Game, "day" | "lastInsideDay" | "audit">) {
  if (g.lastInsideDay === g.day) return;
  g.lastInsideDay = g.day;
  g.audit.evidence.insider++;
}
export const news = (
  g: Pick<Game, "day" | "ending" | "newsArchive" | "news">,
  message: string,
  interview?: number,
) => {
  g.newsArchive.push({
    day: lastDay(g),
    headline: message,
    ...(interview !== undefined && { interview }),
  });
  g.news.unshift(message);
  g.news.length = Math.min(12, g.news.length);
};
export const reput = (g: Pick<Game, "rep" | "p">, delta: number) => {
  // Only gains taper. Good service at 90 earns a fifth of the credit at 50.
  if (delta > 0 && g.rep > 50)
    delta *= clamp(
      (g.p.reputationMax - g.rep) / Math.max(1, g.p.reputationMax - 50),
    );
  g.rep = clamp(g.rep + delta, g.p.reputationMin, g.p.reputationMax);
};
// Item is a cost category from engine/statement.ts, or a split across several.
export const cost = (
  g: Pick<Game, "y" | "cash" | "month">,
  n: number,
  item: string | Record<string, number>,
) => {
  g.y.costs += n;
  g.cash -= n;
  if (g.month) g.month.c += n;
  const items = (g.y.items ??= {});
  if (typeof item === "string") items[item] = (items[item] ?? 0) + n;
  else for (const k in item) items[k] = (items[k] ?? 0) + item[k];
};
export function recordComplaint(g: Game, source: ComplaintSource) {
  g.complaints++;
  const stats = (g.audit.complaintStats ??= {
    counts: { service: 0, claims: 0, cyber: 0, partners: 0, conduct: 0 },
    unstaffed: 0,
  });
  stats.counts[source]++;
  if (source === "service" && !g.teams[4].count) {
    stats.unstaffed++;
    if (stats.unstaffed === 11) stats.noticeDay = g.day;
  }
}

export function complain(g: Game, source: ComplaintSource) {
  recordComplaint(g, source);
  reput(g, g.p.complaint);
}

export function collectPremiums(g: Pick<Game, "annual" | "y" | "cash">) {
  const revenue = g.annual / 365;
  g.y.premium += revenue;
  g.cash += revenue;
}

export function fadeReputation(
  g: Pick<Game, "rep" | "p" | "prevention" | "impact">,
) {
  if (g.rep > 50) {
    const before = g.rep;
    // Campaign credit already decays on its own schedule.
    const temporary = g.prevention.reduce((sum, r) => sum + r.credit, 0);
    reput(g, -Math.max(0, g.rep - temporary - 50) * g.p.reputationFade);
    g.impact.current.fading += before - g.rep;
  }
}

// Only realised gains or losses move cash. A long holding's revaluation
// is already reflected in the value of the stock.
export function postInvestmentIncome(
  g: Pick<Game, "cash" | "y">,
  amount: number,
) {
  g.cash += amount;
  g.y.investments += amount;
}
