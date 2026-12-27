import { CampaignEffects } from "../../components/CampaignEffects";
import { Layers, ArrowRight, Clock3 } from "lucide-react";
import { useGame } from "../../stores/game";
import { money, grouped } from "../../lib/format";
import type { Initiative } from "../../engine/initiatives";
import { familyInfo } from "../../engine/republic";
import {
  catalogueEstimate,
  defaultPlan,
  type Plan,
} from "../../engine/prevention";
import { lineIcons } from "../../components/lineIcons";
import { Category } from "./Category";
import { target } from "./labels";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

export function CampaignOption({
  x,
  line,
  edit,
}: {
  x: Initiative;
  line: number;
  edit: (plan: Plan) => void;
}) {
  const g = useGame();
  const plan = defaultPlan(g, x.id);
  if (line >= 0) plan.line = line;
  const Product = lineIcons[plan.line] ?? Layers;
  const estimate = catalogueEstimate(g, plan);
  return (
    <article className="box pvOption" data-campaign={x.id}>
      <div className="pvRow">
        <Category type={x.type} />
        <span className="pvHalf">
          <Clock3 size={14} />
          {grouped(Number(estimate.half.toFixed(1)))} {tr("wk half-life")}
        </span>
      </div>
      <h2>{tr(x.name)}</h2>
      <b className="pvProduct">
        <Product size={16} />
        {target(x, plan.line)}
      </b>
      <p>
        {x.statistic && <strong>{tr(familyInfo[x.statistic].label)} · </strong>}
        {tr(x.info)}
      </p>
      <b className="pvImpact">
        <CampaignEffects
          x={x}
          strength={estimate.count ? estimate.peak : 1}
          reputation={
            estimate.count
              ? x.rep * estimate.peak * Math.min(1, estimate.count / 1000)
              : x.rep
          }
        />
      </b>
      <div className="pvRow pvOptionFoot">
        {estimate.count ? (
          <span>
            {tr("Est. cost")} <strong>{money(estimate.total)}</strong>
          </span>
        ) : (
          <span>{tr("No eligible policies")}</span>
        )}
        <button className="secondary" onClick={() => edit(plan)}>
          {tr("Plan campaign")} <ArrowRight size={14} />
        </button>
      </div>
    </article>
  );
}
