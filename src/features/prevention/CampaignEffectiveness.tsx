import { CampaignEffects } from "../../components/CampaignEffects";
import { ImpactReview } from "../../components/ImpactReview";
import { initiative } from "../../engine/initiatives";
import type { Plan, Run } from "../../engine/prevention";
import { date, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { useGame } from "../../stores/game";
import { FollowUp } from "./RunCard";
import { audience, tone } from "./labels";

const tr = translator("prevention");
const net = (r: Run) => r.saved - r.spent;
function reducesClaims(r: Run) {
  const x = initiative[r.key];
  return !!(x.freq || x.sev);
}

type Edit = (plan: Plan) => void;

export function CampaignEffectiveness({ edit }: { edit: Edit }) {
  const g = useGame();
  const runs = g.prevention.filter((r) => r.launched);
  if (!runs.length && !g.impact.history.length) return null;
  const claims = runs.filter(reducesClaims).sort((a, b) => net(b) - net(a));
  const customer = runs.filter((r) => !reducesClaims(r)).reverse();
  return (
    <section
      className="box impactReview pvResults"
      aria-label={tr("Campaign effectiveness")}
    >
      <h3>{tr("Campaign effectiveness")}</h3>

      {claims.length > 0 && <RunResults runs={claims} claims edit={edit} />}
      {customer.length > 0 && (
        <RunResults runs={customer} claims={false} edit={edit} />
      )}
      <ImpactReview mode="campaigns" />
      {g.impact.history.length > 0 && (
        <p>{tr("Includes all campaign costs. Savings cover claims only.")}</p>
      )}
    </section>
  );
}

function RunResults({
  runs,
  claims,
  edit,
}: {
  runs: Run[];
  claims: boolean;
  edit: Edit;
}) {
  const g = useGame();
  return (
    <div>
      <div className="decisionTrends">
        <table
          aria-label={
            claims ? tr("Results since launch") : tr("Customer campaigns")
          }
        >
          <thead>
            <tr>
              <th scope="col">
                {claims ? tr("Since launch") : tr("Customer campaigns")}
              </th>
              <th scope="col">{tr("Spent")}</th>
              {claims ? (
                <>
                  <th scope="col">{tr("Est. savings")}</th>
                  <th scope="col">{tr("Est. net")}</th>
                  <th scope="col">{tr("Est. ROI")}</th>
                </>
              ) : (
                <th scope="col" className="pvCustomer">
                  {tr("Current effects")}
                </th>
              )}
              <th scope="col">{tr("Follow-up")}</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => {
              const x = initiative[r.key];
              const result = net(r);
              return (
                <tr key={r.id}>
                  <th scope="row">
                    {tr(x.name)}
                    <small>
                      {date(r.start - 1)} · {audience(r)}
                    </small>
                    <small>
                      {tr(
                        r.stopped
                          ? "Cancelled"
                          : !r.finished
                            ? "Active"
                            : r.strength
                              ? "Fading"
                              : "Completed",
                      )}
                    </small>
                  </th>
                  <td>{money(r.spent)}</td>
                  {claims ? (
                    <>
                      <td>{money(r.saved)}</td>
                      <td className={tone(result)}>
                        <strong>{money(result)}</strong>
                      </td>
                      <td className={tone(result)}>
                        {r.spent ? pct((100 * result) / r.spent) : "—"}
                      </td>
                    </>
                  ) : (
                    <td className="pvCustomer">
                      {r.strength ? (
                        <CampaignEffects
                          x={x}
                          strength={r.strength}
                          reputation={r.credit}
                        />
                      ) : (
                        tr("No current effects")
                      )}
                    </td>
                  )}
                  <td>
                    {!r.finished ? (
                      tr("In progress")
                    ) : x.weather || g.ending ? (
                      "—"
                    ) : (
                      <>
                        {claims && result > 0 && !r.stopped && (
                          <small className="good">
                            {tr("Worth repeating")}
                          </small>
                        )}
                        <FollowUp r={r} edit={edit} />
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        {claims
          ? tr("ROI = net claims savings ÷ spending. Best net result first.")
          : tr(
              "Customer effects are estimates. Sales and renewals aren’t tracked per campaign.",
            )}
      </p>
    </div>
  );
}
