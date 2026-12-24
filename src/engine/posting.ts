// The only ways to record news, reputation, money and complaints in a game.
import { type ComplaintSource, recordComplaint } from "./audit";
import { clamp } from "./core";
import type { Game } from "./model";
import { lastDay } from "./state";

export function recordInside(g: Game) {
  if (g.lastInsideDay === g.day) return;
  g.lastInsideDay = g.day;
  g.audit.evidence.insider++;
}
export const news = (g: Game, message: string, interview?: number) => {
  g.newsArchive.push({
    day: lastDay(g),
    headline: message,
    ...(interview !== undefined && { interview }),
  });
  g.news.unshift(message);
  g.news.length = Math.min(12, g.news.length);
};
export const reput = (g: Game, delta: number) => {
  // Only gains taper. Good service at 90 earns a fifth of the credit at 50.
  if (delta > 0 && g.rep > 50)
    delta *= clamp(
      (g.p.reputationMax - g.rep) / Math.max(1, g.p.reputationMax - 50),
    );
  g.rep = clamp(g.rep + delta, g.p.reputationMin, g.p.reputationMax);
};
// Item is a cost category from engine/statement.ts, or a split across several.
export const cost = (
  g: Game,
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
export function complain(g: Game, source: ComplaintSource) {
  recordComplaint(g, source);
  reput(g, g.p.complaint);
}
