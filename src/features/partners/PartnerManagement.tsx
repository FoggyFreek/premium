import { monthLabel } from "../../engine/analytics";
import { partnerAnalysisBlock } from "../../engine/actions";
import {
  agreementTerms,
  partnerPlans,
  reviewDue,
  canAdjust,
  type PartnerPlan,
} from "../../engine/partners";
import { useGame, dispatch } from "../../stores/game";
import { money, date, pct } from "../../lib/format";
import { world } from "../../engine/model";
import { Box } from "../../components/Box";
import { Summary } from "../../components/Summary";
import { partnerProgress } from "./progress";

export function PartnerManagement({ id }: { id: number }) {
  const g = useGame(),
    o = g.offers[id],
    last = o.reviews.at(-1);
  const block = partnerAnalysisBlock(g, id);
  const due = reviewDue(o);
  return (
    <Box
      title={world.partners[id].name + " · Performance review"}
      help="Analysts score up to 12 months of reported claims and allocated costs against earned premium. A is below 80%, B below 95%, C up to 100%, and D above break-even. Grades include shared expenses and may differ from settled results."
    >
      <Summary
        items={{
          "Current plan": partnerPlans[o.plan].name,
          "Renewal base": money(agreementTerms(g, id).base),
          "Latest grade": last?.grade ?? "Unrated",
          "Review result": last ? money(last.result) : "—",
        }}
      />
      {last && (
        <p>
          {monthLabel(last.from)} – {monthLabel(last.through)} ·{" "}
          {pct(last.loss)} losses + {pct(last.costs)} expenses ={" "}
          {pct(last.combined)} combined.{" "}
          {last.grade === "D"
            ? last.costs > last.loss
              ? "Expenses outweigh claims. Check commission and shared costs before raising rates."
              : "Check claim causes. Try prevention or higher rates before ending the agreement."
            : last.grade === "A"
              ? "Strong margin. Consider expanding if you have enough capital."
              : "Check recent losses and retention before changing terms."}
        </p>
      )}
      {canAdjust(g, id) && last ? (
        <>
          <p>
            Choose once by {date(last.day + 179)}. Changes apply at renewal and
            to new business. Each plan replaces the previous one.
          </p>
          <div className="services">
            {(Object.keys(partnerPlans) as PartnerPlan[]).map((plan) => {
              const p = partnerPlans[plan];
              return (
                <button
                  key={plan}
                  className="secondary partnerPlan"
                  onClick={() => dispatch({ kind: "adjustPartner", id, plan })}
                >
                  <strong>
                    {p.name}
                    {plan === o.plan ? " · Keep" : ""}
                  </strong>
                  <small>
                    {pct(p.rate * 100)} of indexed tariff ·{" "}
                    {p.keep > 0 ? "+" : ""}
                    {Math.round(p.keep * 100)} retention points ·{" "}
                    {pct(p.sales * 100)} of normal sales reach
                  </small>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="actions">
          <button
            className="secondary"
            disabled={!!block}
            onClick={() => dispatch({ kind: "reviewPartner", id })}
          >
            Review performance · {money(g.p.analysisFee, true)}
          </button>
          <small>
            {g.day < due ? "Available " + date(due) : partnerProgress(g, id)} ·
            A review unlocks one change of terms.
          </small>
        </div>
      )}
    </Box>
  );
}
