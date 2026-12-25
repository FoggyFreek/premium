import { monthLabel } from "../../engine/analytics";
import { costWatch, ordinaryPressure } from "../../engine/bookRisk";
import { perils } from "../../engine/risk";
import { reviewSavings } from "../../engine/partnerDeals";
import { partnerAnalysisBlock, partnerAnalysisFee } from "../../engine/actions";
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
import { translator } from "../../lib/i18n";

const tr = translator("partners");

export function PartnerManagement({ id }: { id: number }) {
  const g = useGame(),
    o = g.offers[id],
    last = o.reviews.at(-1);
  const block = partnerAnalysisBlock(g, id);
  const due = reviewDue(o);
  const signal = costWatch(g).find((w) => w.line === o.line);
  const pressure = signal && ordinaryPressure(g, o.line, id, o.services.claims);
  const savings = reviewSavings(g, id);
  return (
    <Box
      title={world.partners[id].name + " · " + tr("Performance review")}
      help={tr(
        "Analysts score up to 12 months of reported claims and allocated costs against earned premium. A is below 80%, B below 95%, C up to 100%, and D above break-even. Grades include shared expenses and may differ from settled results.",
      )}
    >
      <Summary
        items={{
          "Current plan": partnerPlans[o.plan].name,
          "Renewal base": money(agreementTerms(g, id).base),
          "Latest grade": last?.grade ?? "Unrated",
          "Review result": last ? money(last.result) : "—",
        }}
      />
      {g.day > 3 * 365 && (
        <p>
          {tr(
            "A review supports your next distribution fee bid for one year. Ask for an extra 5% cut, or 10% at a combined ratio of 95% or more.",
          )}{" "}
          <strong>
            {tr(
              "On today’s book an accepted cut would save about {0}–{1} a year. A review costs {2}.",
              money(savings.low),
              money(savings.high),
              money(partnerAnalysisFee(g, id)),
            )}
          </strong>
        </p>
      )}
      {signal && pressure && (
        <p>
          <b>{tr("Rising costs · {0}", tr(perils[o.line][signal.peril]))}</b>{" "}
          {tr(
            "Market +{0} · This book +{1}",
            pct(signal.extra * 100),
            pct((pressure.factor - 1) * 100),
          )}{" "}
          {tr(
            "A review during this increase cuts the extra cost of ordinary claims by 70% for one year. Benefits from studies and reviews do not stack.",
          )}
        </p>
      )}
      {last && (
        <p>
          {tr(monthLabel(last.from))} – {tr(monthLabel(last.through))} ·{" "}
          {pct(last.loss)} {tr("losses +")} {pct(last.costs)} {tr("expenses =")}{" "}
          {pct(last.combined)} {tr("combined.")}{" "}
          {tr(
            last.grade === "D"
              ? last.costs > last.loss
                ? "Expenses outweigh claims. Check commission and shared costs before raising rates."
                : "Check claim causes. Try prevention or higher rates before ending the agreement."
              : last.grade === "A"
                ? "Strong margin. Consider expanding if you have enough capital."
                : "Check recent losses and retention before changing terms.",
          )}
        </p>
      )}
      {canAdjust(g, id) && last ? (
        <>
          <p>
            {tr("Choose once by")} {date(last.day + 179)}
            {tr(
              ". Changes apply at renewal and to new business. Each plan replaces the previous one.",
            )}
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
                    {tr(p.name)}
                    {tr(plan === o.plan ? " · Keep" : "")}
                  </strong>
                  <small>
                    {pct(p.rate * 100)} {tr("of indexed tariff ·")}{" "}
                    {p.keep > 0 ? "+" : ""}
                    {Math.round(p.keep * 100)} {tr("retention points ·")}{" "}
                    {pct(p.sales * 100)} {tr("of normal sales reach")}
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
            {tr("Review performance ·")}{" "}
            {money(partnerAnalysisFee(g, id), true)}
          </button>
          <small>
            {tr(
              g.day < due
                ? tr("Available {0}", date(due))
                : partnerProgress(g, id),
            )}{" "}
            {tr("· A review unlocks one change of terms.")}
          </small>
        </div>
      )}
    </Box>
  );
}
