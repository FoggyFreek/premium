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
      partnerAnalysisDays(g, id) + " workdays with 1 analyst"
    );
  if (dataDown(g)) return "Paused (data warehouse offline)";
  if (!g.teams[3].count) return "Hire an analyst to resume";
  if (
    g.offers.slice(0, id).filter((x) => x.analysis > 0).length >=
    g.teams[3].count
  )
    return "Waiting for an analyst";
  return o.analysis + " workdays left";
}
