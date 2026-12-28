import { CampaignEffects } from "../../components/CampaignEffects";
import { Help } from "../../components/Help";
import { Metrics } from "../../components/Metrics";
import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { useGame, dispatch } from "../../stores/game";
import { money, date, grouped, decimal } from "../../lib/format";
import { initiative, budgets, publicCampaign } from "../../engine/initiatives";
import {
  campaignDays,
  defaultPlan,
  type Plan,
  type Run,
} from "../../engine/prevention";
import { target, audience, reachPercent } from "./labels";
import { Stat } from "./Stat";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

export function RunCard({
  r,
  history = false,
  edit,
}: {
  r: Run;
  history?: boolean;
  edit: (plan: Plan) => void;
}) {
  const g = useGame(),
    x = initiative[r.key];
  const [confirm, setConfirm] = useState(false);
  const status = r.stopped
    ? "Cancelled"
    : !r.launched
      ? "Scheduled"
      : !r.finished
        ? "Active"
        : r.strength && !history
          ? "Fading"
          : "Completed";
  const days = r.launched ? r.end - r.start + 1 : 0;
  const duration = campaignDays(r);
  const remaining = Math.max(0, r.end - g.day);
  const grantRemaining =
    r.launched && r.unit
      ? Math.min(r.applications, Math.floor(r.cap / r.unit)) - r.grants
      : 0;
  return (
    <article className="box pvRun">
      <div className="pvRow">
        <div>
          <small>{target(x, r.line)}</small>
          <h2>{tr(x.name)}</h2>
        </div>
        <b className="pvTag">{tr(status)}</b>
      </div>
      <p>
        {audience(r)} · {tr(budgets[r.budget])} ·{" "}
        {x.weather ? tr("{0} days", duration) : tr("{0} weeks", r.weeks)}
      </p>
      {r.fatigue !== undefined && r.fatigue < 1 && (
        <small className="amber">
          {tr("Repeat exposure ·")} {reachPercent(r.fatigue)}{" "}
          {tr("of normal reach")}
        </small>
      )}
      <p>
        {date(r.start - 1)}
        {r.launched || !r.stopped ? " – " + date(r.end - 1) : ""} ·{" "}
        {publicCampaign(x) && r.policies !== undefined
          ? tr(
              "{0} residents · {1} policies at launch",
              grouped(r.count),
              grouped(r.policies),
            )
          : tr(r.count === 1 ? "{0} policy" : "{0} policies", grouped(r.count))}
      </p>
      {!r.finished && r.launched && (
        <>
          <progress max={duration} value={g.day - r.start + 1} />
          <p>
            {x.weather
              ? tr("Day {0} of {1}", g.day - r.start + 1, duration)
              : tr(
                  "Week {0} of {1}",
                  Math.ceil((g.day - r.start + 1) / 7),
                  r.weeks,
                )}{" "}
            · {money(remaining * r.daily + grantRemaining * r.unit)}{" "}
            {tr("remaining")}
          </p>
        </>
      )}
      {(!r.finished || !!r.strength) && (
        <b className="pvImpact">
          {!r.launched && tr("Expected peak · ")}
          <CampaignEffects
            x={x}
            strength={r.launched ? r.strength : r.peak}
            reputation={
              r.launched
                ? r.credit
                : x.rep * r.peak * Math.min(1, r.count / 1000)
            }
          />
        </b>
      )}
      {r.launched && (
        <>
          <Metrics
            items={[
              [tr("Spent"), money(r.spent)],
              (x.freq > 0 || x.sev > 0) && [tr("Est. savings"), money(r.saved)],
              (x.freq > 0 || x.sev > 0) && [
                tr("Est. net"),
                <span className={r.saved >= r.spent ? "good" : "amber"}>
                  {money(r.saved - r.spent)}
                </span>,
              ],
              r.unit > 0 && [tr("Grants"), grouped(r.grants)],
              r.unit > 0 && [tr("Unused"), money(r.cap - r.grants * r.unit)],
            ]}
          />
          <p>
            {x.weather
              ? tr("No effect after the alert ends")
              : tr("{0} week half-life", decimal(r.half, 1))}
          </p>
          <ReportedClaims history={history}>
            <div className="statCards pvStats">
              {r.observed.map((v, i) => {
                const span = [
                  Math.min(duration, r.start - 1),
                  Math.min(days, g.day - r.start + 1),
                  Math.min(duration, Math.max(0, g.day - r.end)),
                ][i];
                return (
                  <Stat
                    key={i}
                    name={tr(
                      [
                        "Before · {0} days",
                        "During · {0} days",
                        "After · {0} days",
                      ][i],
                      span,
                    )}
                    value={
                      span
                        ? grouped(v.claims) + " / " + money(v.gross, true)
                        : "—"
                    }
                  />
                );
              })}
            </div>
          </ReportedClaims>
        </>
      )}
      {!r.finished &&
        !g.ending &&
        (confirm ? (
          <div className="actions">
            <button
              className="danger small"
              onClick={() => dispatch({ kind: "stopPrevention", id: r.id })}
            >
              {tr("Confirm cancellation")}
            </button>
            <button
              className="secondary small"
              onClick={() => setConfirm(false)}
            >
              {tr("Keep")}
            </button>
            <small>
              {tr(
                x.weather
                  ? "Past costs stay paid. Protection stops immediately."
                  : "Past costs stay paid. Benefits fade.",
              )}
            </small>
          </div>
        ) : (
          <button className="link" onClick={() => setConfirm(true)}>
            {tr("Cancel campaign")}
          </button>
        ))}
      {r.finished && !g.ending && !x.weather && <FollowUp r={r} edit={edit} />}
    </article>
  );
}

function ReportedClaims({
  history,
  children,
}: {
  history: boolean;
  children: ReactNode;
}) {
  const title = tr("Reported claims");
  const description = tr(
    "Reported claims in the selected audience. Book size and events can change. Estimates use the same sampled risks with and without prevention.",
  );
  return history ? (
    <>
      <small>
        {title} <Help label={title}>{description}</Help>
      </small>
      {children}
    </>
  ) : (
    <details>
      <summary>{title}</summary>
      <p>{description}</p>
      {children}
    </details>
  );
}

export function FollowUp({ r, edit }: { r: Run; edit: (plan: Plan) => void }) {
  const g = useGame();
  return (
    <button
      className="secondary small"
      onClick={() =>
        edit({
          ...defaultPlan(g, r.key),
          line: r.line,
          source: r.source,
          segment: r.segment,
          area: r.area,
          budget: r.budget,
          weeks: r.weeks,
          cap: r.cap,
        })
      }
    >
      {tr("Plan follow-up")} <ArrowRight size={14} />
    </button>
  );
}
