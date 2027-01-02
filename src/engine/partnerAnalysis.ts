import { runningStudies } from "./analytics";
import { clamp, normal, stream, world } from "./core";
import type { Game } from "./model";
import { active } from "./partnerReach";
import {
  completeReview,
  publishOffer,
  refreshOffers,
  reviewDue,
} from "./partners";
import { cost, news } from "./posting";
import { saleHeadline } from "./rivalSales";
import { skill } from "./state";
import { analysisPaused, dataDown } from "./systemStatus";
import { partnerWork, studySlots } from "./systems";

export function partnerAnalysisDays(
  g: Pick<Game, "offers" | "p" | "teams">,
  id: number,
) {
  const effort = g.offers[id].state === "signed" ? 4.5 : 3;
  return Math.ceil((g.p.analysisDays * effort) / Math.max(1, skill(g, 3)));
}

export function partnerAnalysisFee(g: Pick<Game, "offers" | "p">, id: number) {
  return g.offers[id]?.state === "signed"
    ? Math.round((g.p.analysisFee * 2) / 3)
    : g.p.analysisFee;
}

export function partnerAnalysisBlock(g: Game, id: number) {
  const o = g.offers[id];
  if (!o || o.arrives > g.day || (o.state !== "pending" && !active(g, id)))
    return "No eligible book";
  if (o.analysis) return "Analysis underway";
  if (o.state === "pending" && o.estimate) return "Already analysed";
  if (o.state === "signed" && g.day < reviewDue(o)) return "More time needed";
  if (!g.teams[3].count) return "Hire an analyst";
  if (dataDown(g)) return "Data warehouse offline";
  if (
    partnerWork(g) >= g.teams[3].count ||
    runningStudies(g).length >= studySlots(g)
  )
    return "All analysts busy";
  if (g.cash < partnerAnalysisFee(g, id)) return "Insufficient cash";
  return "";
}

export function finishAnalysis(g: Game, i: number) {
  const o = g.offers[i];
  stream(g, 14, i);
  o.estimate = clamp(
    o.loss + (normal(g) * g.p.diligence) / Math.max(1, skill(g, 3)),
    0.1,
    2,
  );
  news(g, world.partners[i].name + " · Analysis ready");
}

export function advanceOffers(g: Game) {
  refreshOffers(g);
  let available = analysisPaused(g) ? 0 : g.teams[3].count;
  for (const [i, o] of g.offers.entries()) {
    if (g.day === o.arrives && o.state === "pending") {
      publishOffer(g, i);
      const { name, rival } = world.partners[i];
      news(
        g,
        rival ? saleHeadline(g, i) : name + " offers a portfolio for sale",
      );
    }
    if (o.analysis && available-- > 0 && !--o.analysis) {
      if (o.state === "signed") completeReview(g, i);
      else finishAnalysis(g, i);
    }
  }
}

export function startPartnerAnalysis(g: Game, id: number) {
  if (partnerAnalysisBlock(g, id)) return false;
  cost(g, partnerAnalysisFee(g, id), "analysis");
  g.offers[id].analysis = partnerAnalysisDays(g, id);
  return true;
}
