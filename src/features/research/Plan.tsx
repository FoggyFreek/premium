import { SolvencyInsight } from "../../components/SolvencyInsight";
import { Minus, Plus } from "lucide-react";
import { roadmapPreview } from "../../engine/review";
import { dispatch, speed } from "../../stores/game";
import { money } from "../../lib/format";
import type { Game } from "../../engine/model";
import {
  PAYDOWN,
  daysLeft,
  forecast,
  ictTeam,
  isSprint,
  projectById,
  quarterLabel,
  roadmapDue,
  satisfaction,
  successChance,
  weeksOf,
} from "../../engine/systems";
import { weeks, percent } from "./labels";

export function Plan({
  g,
  ids,
  toggle,
  pick,
}: {
  g: Game;
  ids: string[];
  toggle: (id: string) => void;
  pick: (id: string) => void;
}) {
  const rd = g.rd,
    plan = rd.plan,
    remaining = daysLeft(g),
    elapsed = plan ? g.day - plan.day : 0,
    duration = elapsed + remaining,
    progress = duration ? Math.round((100 * elapsed) / duration) : 100,
    team = g.teams[ictTeam],
    f = forecast(g, ids),
    budget = roadmapPreview(g, ids),
    due = roadmapDue(g);
  const list = plan?.projects ?? ids,
    effort = plan?.effort ?? f.effort,
    spare = Math.max(0, f.weeks - effort),
    booking = f.weeks ? effort / f.weeks : effort ? Infinity : 0;
  const problem = plan
    ? ""
    : !team.count && ids.length
      ? "Hire developers to run projects."
      : f.price > g.cash
        ? "Not enough cash for these projects."
        : !f.valid
          ? "Too much work for this team. Remove a project or hire developers."
          : "";
  const scale = Math.max(f.weeks, effort, 0.1),
    mood = satisfaction(g);
  return (
    <section className={"box rdPlan" + (due ? " due" : "")}>
      <div className="rdPlanHead">
        <div>
          <h3>Roadmap {quarterLabel(rd.quarter)}</h3>
          <p>
            {plan ? (
              <>
                {list.length ? "In development" : "Maintenance"} ·{" "}
                {progress}% elapsed ·{" "}
                {remaining} {remaining === 1 ? "day" : "days"} left
              </>
            ) : due ? (
              "Paused · Pick projects or choose maintenance."
            ) : (
              "First roadmap optional · Required next quarter."
            )}
          </p>
        </div>
        <div className="rdTeam">
          <small>Developers</small>
          <div className="count">
            <button
              title="Remove a developer"
              disabled={!team.count}
              onClick={() =>
                dispatch({ kind: "staff", team: ictTeam, delta: -1 })
              }
            >
              <Minus size={14} />
            </button>
            {team.count}
            <button
              title="Hire a developer"
              onClick={() =>
                dispatch({ kind: "staff", team: ictTeam, delta: 1 })
              }
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        <div>
          <small>Skill</small>
          <strong>{team.count ? team.skill.toFixed(1) : "—"}</strong>
        </div>
        <div>
          <small>Capacity</small>
          <strong>{weeks(f.weeks)} weeks</strong>
        </div>
        <div title="Above 70, fewer people resign and work goes faster">
          <small>Staff satisfaction</small>
          <strong className={mood < 60 ? "bad" : ""}>{Math.round(mood)}</strong>
        </div>
      </div>
      <div className="rdPlanBar">
        <div className="rdCapacity" aria-hidden="true">
          {list.map((id) => {
            const x = projectById(id)!;
            return (
              <i
                key={id}
                className={"s" + x.system}
                style={{ width: (100 * weeksOf(g, x)) / scale + "%" }}
              />
            );
          })}
          {effort > f.weeks && f.weeks > 0 && (
            <b style={{ left: (100 * f.weeks) / scale + "%" }} />
          )}
        </div>
        {plan && (
          <span
            className="rdProgress"
            role="progressbar"
            aria-label="Roadmap progress"
            aria-valuenow={progress}
            style={{ left: progress + "%" }}
          />
        )}
      </div>
      {!plan && (
        <section className="decisionPreview">
          <div className="rdBudget">
            <div>
              <strong>Quarter budget · {money(budget.price + budget.payroll)}</strong>
              <dl>
                <div>
                  <dt>Projects</dt>
                  <dd>{money(budget.price)}</dd>
                </div>
                <div>
                  <dt>Payroll &amp; training</dt>
                  <dd>{money(budget.payroll)}</dd>
                </div>
              </dl>
            </div>
            <dl className="rdUpkeep">
              <div>
                <dt>Upkeep on delivery</dt>
                <dd>+{money(budget.upkeep)}/yr</dd>
              </div>
            </dl>
          </div>
          {budget.capacityValue > 0 && <p>Potential capacity +{money(budget.capacityValue)}/yr · Payroll unchanged</p>}
          <p className={budget.margin < 0 ? "bad" : ""}>
            <SolvencyInsight />
            {money(Math.abs(budget.margin))} {budget.margin < 0 ? "below" : "above"} the solvency minimum after this budget, holding other income and costs fixed.
          </p>
        </section>
      )}
      <div className="rdPlanFoot">
        <div className="rdChosen">
          {list.map((id) => {
            const x = projectById(id)!;
            return (
              <span key={id} className={"s" + x.system}>
                <button type="button" onClick={() => !isSprint(id) && pick(id)}>
                  {x.name}
                </button>
                <em>{percent(successChance(g, x, booking))}</em>
                {!plan && (
                  <button
                    type="button"
                    title={"Remove " + x.name}
                    onClick={() => toggle(id)}
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
          <p className={problem || booking > 1.005 ? "amber" : ""}>
            {problem ||
              (!team.count
                ? "Without developers, technical debt grows in every system."
                : booking > 1.005
                  ? "Overbooked: " +
                    percent(booking) +
                    " of capacity. The team works overtime and success is less likely."
                  : weeks(effort) +
                    " of " +
                    weeks(f.weeks) +
                    " weeks booked. " +
                    (spare >= 0.05
                      ? weeks(spare) +
                        " spare weeks remove up to " +
                        Math.round(PAYDOWN * spare) +
                        " technical debt."
                      : "No time left for maintenance."))}
          </p>
        </div>
        {!plan && (
          <button
            className="primary"
            disabled={!!problem}
            onClick={() => dispatch({ kind: "roadmap", projects: ids })}
          >
            {ids.length
              ? "Commit roadmap · " + money(f.price)
              : team.count
                ? "Maintenance only"
                : "Skip this quarter"}
            {due && speed > 0 ? " and continue" : ""}
          </button>
        )}
      </div>
    </section>
  );
}
