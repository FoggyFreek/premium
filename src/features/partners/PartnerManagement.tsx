import { monthLabel } from "../../engine/analytics";
import { costWatch, ordinaryPressure } from "../../engine/bookRisk";
import { perils } from "../../engine/risk";
import { reviewSavings } from "../../engine/partnerDeals";
import { partnerAnalysisBlock, partnerAnalysisFee } from "../../engine/actions";
import {
  agreementTerms,
  partnerOutlook,
  partnerPlans,
  reviewDue,
  canAdjust,
  type PartnerPlan,
} from "../../engine/partners";
import { useGame, dispatch } from "../../stores/game";
import { money, date, pct } from "../../lib/format";
import { world } from "../../engine/model";
import { Box } from "../../components/Box";
import { Help } from "../../components/Help";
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
      title={world.partners[id].name + " — " + tr("Performance review")}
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
        <p className="offerMeta">
          <span>
            {tr(monthLabel(last.from))} – {tr(monthLabel(last.through))}
          </span>
          <span>
            {pct(last.loss)} {tr("losses +")} {pct(last.costs)}{" "}
            {tr("expenses =")} {pct(last.combined)} {tr("combined.")}
          </span>
          <Help label={tr("Review result")}>
            {tr(
              last.grade === "D"
                ? last.costs > last.loss
                  ? "Expenses outweigh claims. Check commission and shared costs before raising rates."
                  : "Check claim causes. Try prevention or higher rates before ending the agreement."
                : last.grade === "A"
                  ? "Strong margin. Consider expanding if you have enough capital."
                  : "Check recent losses and retention before changing terms.",
            )}
          </Help>
        </p>
      )}
      {canAdjust(g, id) && last ? (
        <>
          <p className="offerMeta">
            {tr("Choose once by {0}", date(last.day + 179))}
            <Help label={tr("Plan")}>
              {tr(
                "Each plan replaces the last for new sales and renewals. Standard follows the indexed tariff. Restore margin adds 18%. Grow the book cuts it by 6% or matches the rival average, whichever is cheaper.",
              )}{" "}
              {tr(
                "Estimates use today’s rates before underwriting. New applications are a share of the original book. At 150% of market or more, nobody buys or renews.",
              )}
            </Help>
          </p>
          <div className="partnerPlans">
            <div className="planHead" aria-hidden="true">
              <span>{tr("Plan")}</span>
              <span>{tr("Base premium")}</span>
              <span>{tr("Tariff / market")}</span>
              <span>{tr("Renewals")}</span>
              <span>{tr("Annual applications")}</span>
            </div>
            {(Object.keys(partnerPlans) as PartnerPlan[]).map((plan) => {
              const next = partnerOutlook(g, id, plan);
              return (
                <button
                  key={plan}
                  className="secondary partnerPlan"
                  aria-current={plan === o.plan}
                  onClick={() => dispatch({ kind: "adjustPartner", id, plan })}
                >
                  <strong>{tr(partnerPlans[plan].name)}</strong>
                  <span>
                    <small>{tr("Base premium")}</small>
                    {money(next.base)}
                  </span>
                  <span className={!next.willing ? "bad" : undefined}>
                    <small>{tr("Tariff / market")}</small>
                    {pct(next.ratio * 100)}
                  </span>
                  <span>
                    <small>{tr("Renewals")}</small>
                    {next.retention === null ? "—" : pct(next.retention * 100)}
                  </span>
                  <span>
                    <small>{tr("Annual applications")}</small>
                    {pct(next.acquisition * 100)}
                  </span>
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
            {tr("Review performance")} {money(partnerAnalysisFee(g, id), true)}
          </button>
          <small>
            {tr(
              g.day < due
                ? tr("Available {0}", date(due))
                : partnerProgress(g, id),
            )}{" "}
            {tr("A review unlocks one change of terms.")}
          </small>
        </div>
      )}
    </Box>
  );
}
