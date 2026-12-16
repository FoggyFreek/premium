import { Layers, ArrowRight, Clock3 } from "lucide-react";
import { useGame } from "../../stores/game";
import { money } from "../../lib/format";
import type { Initiative } from "../../engine/initiatives";
import { familyInfo } from "../../engine/republic";
import {
  catalogueEstimate,
  defaultPlan,
  type Plan,
} from "../../engine/prevention";
import { lineIcons } from "../../components/lineIcons";
import { Category } from "./Category";
import { target, effects } from "./labels";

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
    <article className="box pvOption">
      <div className="pvRow">
        <Category type={x.type} />
        <span className="pvHalf">
          <Clock3 size={14} />
          {Number(estimate.half.toFixed(1))} wk half-life
        </span>
      </div>
      <h2>{x.name}</h2>
      <b className="pvProduct">
        <Product size={16} />
        {target(x, plan.line)}
      </b>
      <p>{x.statistic && <strong>{familyInfo[x.statistic].label} · </strong>}{x.info}</p>
      <b className="pvImpact">
        {estimate.count
          ? effects(
              x,
              estimate.peak,
              x.rep * estimate.peak * Math.min(1, estimate.count / 1000),
            )
          : "Potential · " + effects(x)}
      </b>
      <div className="pvRow pvOptionFoot">
        {estimate.count ? (
          <span>
            Est. cost <strong>{money(estimate.total)}</strong>
          </span>
        ) : (
          <span>No eligible policies</span>
        )}
        <button className="secondary" onClick={() => edit(plan)}>
          Plan campaign <ArrowRight size={14} />
        </button>
      </div>
    </article>
  );
}
