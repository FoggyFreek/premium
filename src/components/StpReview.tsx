import { Metrics, ShareBar } from "./Metrics";
import { overdueClaims } from "../engine/model";
import { annualSalary } from "../engine/markets";
import { stpDays, stpSavings } from "../engine/stp";
import { stpReady } from "../engine/systems";
import { decimal, grouped, money, pct } from "../lib/format";
import { translator } from "../lib/i18n";
import { useGame } from "../stores/game";

const tr = translator("claims");

export function StpReview() {
  const g = useGame();
  if (!stpReady(g)) return null;
  const s = stpSavings(g);
  const years = (n: number | null) =>
    n === null ? tr("No payback") : tr("{0} years", decimal(n, 1));
  return (
    <section
      className="box impactReview stpReview"
      aria-label={tr("STP and staffing")}
    >
      <h3>{tr("STP and staffing")}</h3>
      {!s.reported ? (
        <p>
          {tr(
            "Waiting for in-house claims. Only reports since STP delivery in the last {0} days count.",
            stpDays,
          )}
        </p>
      ) : (
        <>
          <div className="impactGrid">
            <div>
              <span>{tr("Automated · last {0} days", stpDays)}</span>
              <strong className="good">{pct(100 * s.share)}</strong>
              <ShareBar share={s.share} />
              <p>
                {tr(
                  "{0} of {1} in-house claims",
                  grouped(s.automated),
                  grouped(s.reported),
                )}
              </p>
            </div>
            <div>
              <span>{tr("Capacity freed by STP")}</span>
              <strong>{tr("{0} FTE", decimal(s.freed, 2))}</strong>
            </div>
            <div>
              <span>{tr("STP payback")}</span>
              <strong>{years(s.project.years)}</strong>
              <p>{tr("{0} per year after upkeep", money(s.project.net))}</p>
            </div>
            <div>
              <span>{tr("Full R&D payback")}</span>
              <strong>{years(s.path.years)}</strong>
              <p>{tr("{0} per year after upkeep", money(s.path.net))}</p>
            </div>
          </div>
          <Metrics
            items={[
              [tr("Handlers before R&D"), grouped(s.beforePath)],
              [tr("After prerequisites"), grouped(s.before)],
              [tr("With STP"), grouped(s.after)],
            ]}
          />
          <p>
            {tr(
              "Payroll only falls if you reduce staffing or avoid a hire. New limits affect the figures as claims arrive.",
            )}
          </p>
          {(overdueClaims(g) > 0 || g.teams[1].load > g.p.load) && (
            <p className="impactEvent">
              {tr(
                "Claims are overdue or the team is overloaded. Allow extra staff to clear the queue.",
              )}
            </p>
          )}
          <details>
            <summary>{tr("How savings and payback are estimated")}</summary>
            <div className="impactDetails">
              <p>
                {tr(
                  "STP alone could save {0} in annual payroll. The full path includes the efficiency gains from its prerequisites and could save {1} in total each year.",
                  money(s.project.payroll),
                  money(s.path.payroll),
                )}
              </p>
              <p>
                {tr(
                  "The automated share reduces expected claims work. Backlog pressure stays in full. Staffing estimates use current skill, system upgrades and a target workload of {0}, with at least one handler for an active book.",
                  pct(100 * s.target),
                )}
              </p>
              <p>
                {tr(
                  "Only whole positions count toward savings, at {0} each per year. Estimates exclude temporary overload, sickness, training, severance and developer payroll.",
                  money(annualSalary(g, 1)),
                )}
              </p>
              <p>
                {tr(
                  "STP costs {0} plus {1} annual upkeep. Including prerequisites, the cost is {2} plus {3} annual upkeep. Payback divides project costs by annual payroll savings after upkeep.",
                  money(s.project.cost),
                  money(s.project.maintenance),
                  money(s.path.cost),
                  money(s.path.maintenance),
                )}
              </p>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
