import {
  partnerAnalysisBlock,
  partnerAnalysisDays,
} from "../../engine/actions";
import { dataDown } from "../../engine/systems";
import type { Game } from "../../engine/model";

export function partnerProgress(g: Game, id: number) {
  const o = g.offers[id];
  if (!o.analysis)
    return (
      partnerAnalysisBlock(g, id) ||
      partnerAnalysisDays(g, id) + " workdays · 1 analyst"
    );
  if (dataDown(g)) return "Paused · Data warehouse offline";
  if (!g.teams[3].count) return "Paused · Hire an analyst";
  if (
    g.offers.slice(0, id).filter((x) => x.analysis > 0).length >=
    g.teams[3].count
  )
    return "Waiting for an analyst";
  return o.analysis + " workdays left";
}
