import { Findings } from "../../components/Findings";
import { Metrics } from "../../components/Metrics";
import { lastDay } from "../../engine/journal";
import type { regulatorNews } from "../../engine/marketNews";
import { date, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { useGame } from "../../stores/game";

const tr = translator("audit");

export function RegulatorNews({
  audit,
  intervention,
}: NonNullable<ReturnType<typeof regulatorNews>>) {
  const g = useGame();
  return (
    <>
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
