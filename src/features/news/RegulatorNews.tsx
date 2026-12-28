import { Findings } from "../../components/Findings";
import { Metrics } from "../../components/Metrics";
import { lastDay } from "../../engine/journal";
import type { regulatorNews } from "../../engine/marketNews";
import {
  solvencyHeadlines,
  type SolvencyReview,
} from "../../engine/regulation";
import { date, decimal, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { useGame } from "../../stores/game";

const tr = translator("audit");

function SolvencyNotice({ review }: { review: SolvencyReview }) {
  const g = useGame();
  const { outcome, value, initial, checkA, checkB } = review;
  const passed = outcome === "improved" || outcome === "recovered";
  const active = outcome === "warning" || outcome === "improved";
  const minimum = g.p.solvency + "%";
  return (
    <article className="regulatorNews">
      <strong className={passed ? "rise" : "fall"}>{tr("Regulator")}</strong>
      <h2 tabIndex={-1}>{tr(solvencyHeadlines[outcome])}</h2>
      <Metrics
        items={[
          [
            tr("Solvency at close on {0}", date(review.day - 1)),
            decimal(value, 2) + "%",
          ],
          (outcome === "improved" || outcome === "failedA") && [
            tr("At warning"),
            decimal(initial, 2) + "%",
          ],
          !active && outcome !== "failedA" && [tr("Required"), "> " + minimum],
        ]}
      />
      {outcome === "warning" && !g.ending && (
        <div className="solvencyCheck">
          <strong>{tr("Check A (3 months)")}</strong>
          <span>{date(checkA - 1)}</span>
          <b>{"> " + decimal(initial, 2)}%</b>
        </div>
      )}
      {active && !g.ending && (
        <>
          <div className="solvencyCheck">
            <strong>{tr("Check B (6 months)")}</strong>
            <span>{date(checkB - 1)}</span>
            <b>{"> " + minimum}</b>
          </div>
          <p>{tr("Miss a target and the regulator revokes your licence.")}</p>
        </>
      )}
      {outcome === "recovered" && !g.ending && (
        <p>
          {tr(
            "Keep solvency above {0}. Another breach costs you your licence immediately.",
            minimum,
          )}
        </p>
      )}
    </article>
  );
}

export function RegulatorNews({
  audit,
  intervention,
  solvency,
}: NonNullable<ReturnType<typeof regulatorNews>>) {
  const g = useGame();
  return (
    <>
      {solvency && <SolvencyNotice review={solvency} />}
      {intervention && (
        <article className="regulatorNews">
          <strong className="fall">{tr("Regulator")}</strong>
          <h2 tabIndex={-1}>{tr(intervention.outcome)}</h2>
          <Metrics
            items={[
              intervention.fine > 0 && [tr("Fine"), money(intervention.fine)],
              intervention.outcome === "Licence suspended" && [
                tr("Sales resume"),
                date(g.suspended),
              ],
            ]}
          />
        </article>
      )}
      {audit && (
        <article className="regulatorNews">
          <strong className={audit.outcome === "Clear" ? "rise" : "fall"}>
            {tr(audit.final ? "Final audit" : "Regulator audit")}
          </strong>
          <h2 tabIndex={-1}>
            {tr(audit.outcome === "Warning" ? "Formal warning" : audit.outcome)}
          </h2>
          <Findings report={audit} through={lastDay(g)} />
          {g.audit.pending && !g.ending && (
            <p>
              {tr(
                "If a later audit finds new violations, you lose your licence and the game ends.",
              )}
            </p>
          )}
        </article>
      )}
    </>
  );
}
