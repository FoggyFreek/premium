import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useGame, dispatch } from "../../stores/game";
import { money, date, grouped } from "../../lib/format";
import { initiative, budgets } from "../../engine/initiatives";
import { defaultPlan, type Plan, type Run } from "../../engine/prevention";
import { target, audience, reachPercent, effects } from "./labels";
import { Stat } from "./Stat";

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
          <h2>{x.name}</h2>
        </div>
        <b className="pvTag">{status}</b>
      </div>
      <p>
        {audience(r)} · {budgets[r.budget]} · {r.weeks} weeks
      </p>
      {r.fatigue !== undefined && r.fatigue < 1 && (
        <small className="amber">
          Repeat exposure · {reachPercent(r.fatigue)} of normal reach
        </small>
      )}
      <p>
        {date(r.start - 1)}
        {r.launched || !r.stopped ? " – " + date(r.end - 1) : ""} ·{" "}
        {x.type === 0 && r.policies !== undefined
          ? grouped(r.count) +
            " residents · " +
            grouped(r.policies) +
            " policies at launch"
          : grouped(r.count) + " policies"}
      </p>
      {!r.finished && r.launched && (
        <>
          <progress max={r.weeks * 7} value={g.day - r.start + 1} />
          <p>
            Week {Math.ceil((g.day - r.start + 1) / 7)} of {r.weeks} ·{" "}
            {money(remaining * r.daily + grantRemaining * r.unit)} remaining
          </p>
        </>
      )}
      {(!r.finished || !!r.strength) && (
        <b className="pvImpact">
          {r.launched
            ? effects(x, r.strength, r.credit)
            : "Expected peak · " +
              effects(x, r.peak, x.rep * r.peak * Math.min(1, r.count / 1000))}
        </b>
      )}
      {r.launched && (
        <>
          <p>
            {money(r.spent)} spent
            {r.unit > 0
              ? " · " +
                grouped(r.grants) +
                " grants · " +
                money(r.cap - r.grants * r.unit) +
                " unused"
              : ""}{" "}
            · {r.half.toFixed(1)} week half-life
          </p>
          <details>
            <summary>
              {money(r.saved)} estimated savings · {money(r.saved - r.spent)}{" "}
              net
            </summary>
            <p>
              Reported claims in the selected audience. Book size and events can
              change. Estimates use the same sampled risks with and without
              prevention.
            </p>
            <div className="pvStats">
              {r.observed.map((v, i) => {
                const span = [
                  Math.min(r.weeks * 7, r.start - 1),
                  Math.min(days, g.day - r.start + 1),
                  Math.min(r.weeks * 7, Math.max(0, g.day - r.end)),
                ][i];
                return (
                  <Stat
                    key={i}
                    name={
                      ["Before", "During", "After"][i] + " · " + span + " days"
                    }
                    value={
                      span
                        ? grouped(v.claims) + " / " + money(v.gross, true)
                        : "—"
                    }
                  />
                );
              })}
            </div>
          </details>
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
              Confirm cancellation
            </button>
            <button
              className="secondary small"
              onClick={() => setConfirm(false)}
            >
              Keep
            </button>
            <small>Past costs stay paid. Benefits fade.</small>
          </div>
        ) : (
          <button className="link" onClick={() => setConfirm(true)}>
            Cancel campaign
          </button>
        ))}
      {r.finished && !g.ending && (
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
          Plan follow-up <ArrowRight size={14} />
        </button>
      )}
    </article>
  );
}
