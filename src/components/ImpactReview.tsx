import { useState } from "react";
import { money, rounded, decimal } from "../lib/format";
import { useGame, reviewInterview } from "../stores/game";
import { quarterLabel, quarterOf } from "../engine/systems";
import { measureById } from "../engine/risk";
import { longWaitDays, world } from "../engine/model";
import type { Review } from "../engine/impact";
import { translator } from "../lib/i18n";

const tr = translator("common");

function signed(n: number, precision = 0) {
  const value = Number(n.toFixed(precision));
  return (value > 0 ? "+" : "") + decimal(value, precision);
}

export function ImpactHeadline({ review: r }: { review: Review }) {
  const event = Object.values(r.hazards).sort((a, b) => b.gross - a.gross)[0];
  return (
    <small className="impactHeadline">
      {tr(
        event
          ? event.name + " · " + money(event.gross, true) + " reported"
          : r.prevented > 0
            ? money(r.prevented, true) + " estimated losses avoided"
            : rounded(r.settled) + " claims settled",
      )}
      {tr(
        " · All claims this quarter " +
          signed(r.claimRep, 1) +
          " reputation → " +
          signed(r.sales.claimRep) +
          " projected policies",
      )}
    </small>
  );
}

export function ImpactReview() {
  const {
    interviews,
    impact: { history },
    day,
  } = useGame();
  const [picked, setPicked] = useState<number>();
  const r = history.find((h) => h.quarter === picked) ?? history[0];
  if (!r) return null;
  const sales = r.sales;
  const elapsed = Math.min(90, day - r.forecastStart + 1);
  const bundles = Object.entries(r.byMeasure).sort((a, b) => b[1] - a[1]);
  const other = r.closing - r.opening - r.claimRep + r.fading;
  return (
    <section
      className="box impactReview"
      aria-label={tr("Quarterly claims and sales review")}
    >
      <div className="impactTitle">
        <h3>{tr("Claims & customer impact")}</h3>
        <select
          aria-label={tr("Review quarter")}
          value={r.quarter}
          onChange={(e) => setPicked(Number(e.target.value))}
        >
          {history.map((h) => (
            <option key={h.quarter} value={h.quarter}>
              {tr(quarterLabel(h.quarter))}
            </option>
          ))}
        </select>
      </div>
      {interviews
        ?.filter(
          (c) =>
            c.assessment && c.result && quarterOf(c.result.day) === r.quarter,
        )
        .map((c) => (
          <p key={c.claim.id} className="impactEvent">
            <button
              className="link"
              onClick={() => reviewInterview(c.claim.id)}
            >
              #{c.claim.id} · {tr(c.title)} ↗
            </button>{" "}
            {money(c.assessment!.saved!)} {tr("in overpayments prevented ·")}{" "}
            {money(c.result!.fine)} {tr("in fines ·")}{" "}
            {signed(c.result!.reputation, 1)} {tr("reputation")}
          </p>
        ))}
      {!!(r.campaignSpend || r.campaignSaved) && (
        <p className="impactEvent">
          <strong>{tr("Prevention campaigns")}</strong> ·{" "}
          {money(r.campaignSpend || 0)} {tr("spent ·")}{" "}
          {money(r.campaignSaved || 0)}{" "}
          {tr("estimated losses avoided after policy measures ·")}{" "}
          {money((r.campaignSaved || 0) - (r.campaignSpend || 0))}{" "}
          {tr("net estimate")}
        </p>
      )}
      {Object.entries(r.hazards).map(([id, e]) => (
        <p className="impactEvent" key={id}>
          <strong>{tr(e.name)}</strong> · {e.claims} {tr("matching claims for")}{" "}
          {money(e.gross)} {tr("in affected areas during the event ·")}{" "}
          {money(e.prevented)} {tr("estimated losses avoided there.")}
          {e.claims > 0 && (
            <span>
              {" "}
              {tr("To date,")} {e.settled} {tr("settled for")} {money(e.paid)}
              {tr(
                e.settled > 0 &&
                  " in " + decimal(e.days / e.settled, 1) + " days on average",
              )}
              {" · "}
              {signed(e.rep, 2)} {tr("reputation from settlements.")}
            </span>
          )}
        </p>
      ))}
      <div className="impactGrid">
        <div>
          <span>{tr("Estimated losses avoided")}</span>
          <strong className={r.prevented > 0 ? "good" : ""}>
            {money(r.prevented)}
          </strong>
          <p>
            {rounded(r.reported)} {tr("claims reported for")} {money(r.gross)}.{" "}
            {tr(
              bundles.length
                ? "Device costs " + money(r.devices) + "."
                : "No prevention measures observed on sampled cover.",
            )}
          </p>
        </div>
        <div>
          <span>{tr("Claims handling")}</span>
          <strong>
            {rounded(r.settled)} {tr("settled")}
          </strong>
          <p>
            {r.fast} {tr("fast payments ·")} {r.late} {tr("late ·")}{" "}
            {r.falseFlags} {tr("false flags.")}{" "}
            {tr(
              r.extra > 0 &&
                r.extra + " additional cases cleared by temporary staff.",
            )}
          </p>
        </div>
        <div>
          <span>{tr("Reputation")}</span>
          <strong>
            {decimal(r.opening, 1)} → {decimal(r.closing, 1)}
          </strong>
          <p>
            {tr("Claims")}{" "}
            <b className={r.claimRep < 0 ? "bad" : "good"}>
              {signed(r.claimRep, 2)}
            </b>{" "}
            {tr("· fading")} {signed(-r.fading, 2)} {tr("· other")}{" "}
            {signed(other, 2)}
          </p>
        </div>
        <div>
          <span>{tr("90-day forecast at close")}</span>
          <strong>
            {rounded(sales.policies)} {tr("policies")}
          </strong>
          <p>
            {tr("Reputation")} {signed(sales.reputation)} {tr("· past service")}{" "}
            {signed(sales.service)} {tr("· policy measures")}{" "}
            {signed(sales.measures)}
          </p>
          <p>
            {tr(
              elapsed === 90
                ? "Actual over 90 days"
                : "Actual through day " + elapsed,
            )}{" "}
            · <b>{rounded(r.issued)}</b>
          </p>
        </div>
      </div>
      {r.overdue > 0 && (
        <p className="impactEvent">
          <strong>
            {rounded(r.overdue)} {tr("overdue at quarter close.")}
          </strong>{" "}
          {tr(
            "Check handler capacity in Workforce. Long waits cost reputation every day after day",
          )}{" "}
          {longWaitDays}.
        </p>
      )}
      <details>
        <summary>{tr("How your decisions affected results")}</summary>
        <DecisionTrends reviews={history.slice(history.indexOf(r)).reverse()} />
        {bundles.length > 0 && (
          <div className="impactDetails">
            <h4>{tr("Estimated losses avoided by measure")}</h4>
            {bundles.map(([key, value]) => {
              const measures = key.split(",").map((id) => measureById.get(id)!);
              return (
                <div key={key} className="impactMeasure">
                  <span>
                    {tr(world.lines[measures[0].line])} ·{" "}
                    {measures.map((m) => tr(m.name)).join(" + ")}
                  </span>
                  <b>{money(value)}</b>
                </div>
              );
            })}
          </div>
        )}
        <details className="impactDetails">
          <summary>{tr("How the figures are calculated")}</summary>
          <p>
            {tr(
              "Payments include claims from earlier quarters. The wait penalty is part of the claims reputation change. The policy effect compares the forecast with and without that change.",
            )}
          </p>
          <p>
            {tr(
              "Forecasts include direct sales and renewals at unchanged prices, assuming referrals are accepted. We start at 50 reputation with no measures or service history, then apply policy measures, reputation and personal service in order.",
            )}
          </p>
          <p>
            {tr(
              "Fast, unflagged payments earn less credit as reputation rises. Above 50, some goodwill fades each month. Late payouts and false flags still carry the full penalty.",
            )}
          </p>
          <p>
            {tr(
              "We estimate gross losses avoided by comparing the same insured risks with and without prevention, including local hazards and deductibles. Estimates exclude waiting periods, exclusions and device costs. New measures take effect as policies are written or renewed.",
            )}
          </p>
        </details>
      </details>
    </section>
  );
}

function DecisionTrends({ reviews }: { reviews: Review[] }) {
  const previous = reviews.at(-2);
  const quarters = reviews.map((r) => tr(quarterLabel(r.quarter)));
  function row(
    label: string,
    read: (r: Review) => number,
    format: (n: number) => string = rounded,
    direction = 0,
    precision = 0,
  ) {
    const values = reviews.map((r) => Number(read(r).toFixed(precision)) || 0);
    const current = values.at(-1)!;
    const before = values.at(-2) ?? 0;
    const delta = current - before;
    const tone = direction * delta;
    const low = Math.min(0, ...values);
    const range = Math.max(0, ...values) - low || 1;
    return (
      <tr>
        <th scope="row">{label}</th>
        {previous && <td>{format(before)}</td>}
        <td>
          <strong>{format(current)}</strong>
        </td>
        {previous && (
          <>
            <td className={tone > 0 ? "good" : tone < 0 ? "bad" : ""}>
              {delta > 0 ? "+" : delta < 0 ? "−" : ""}
              {format === money
                ? money(Math.abs(delta))
                : precision
                  ? decimal(Math.abs(delta), precision)
                  : rounded(Math.abs(delta))}
            </td>
            <td>
              <div
                className="quarterBars"
                role="img"
                aria-label={values
                  .map((v, i) => quarters[i] + " · " + format(v))
                  .join(", ")}
              >
                {values.map((v, i) => (
                  <span
                    key={quarters[i]}
                    title={quarters[i] + " · " + format(v)}
                  >
                    <i
                      style={{
                        bottom: ((Math.min(0, v) - low) / range) * 100 + "%",
                        height: (Math.abs(v) / range) * 100 + "%",
                      }}
                    />
                  </span>
                ))}
              </div>
            </td>
          </>
        )}
      </tr>
    );
  }
  return (
    <div className="decisionTrends">
      <table aria-label={tr("Quarterly results")}>
        <thead>
          <tr>
            <th scope="col">{tr("Claims & fraud")}</th>
            {previous && <th scope="col">{quarters.at(-2)}</th>}
            <th scope="col">{quarters.at(-1)}</th>
            {previous && (
              <>
                <th scope="col">{tr("Change")}</th>
                <th scope="col">
                  {tr("Quarterly trend")}
                  <small>
                    {quarters[0]} – {quarters.at(-1)}
                  </small>
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {row(tr("Fraud blocked"), (r) => r.fraud, money, 1)}
          {row(tr("Settlements paid"), (r) => r.paid, money)}
          {row(tr("Open claims at close"), (r) => r.outstanding, money)}
          {row(tr("Overdue follow-up costs"), (r) => r.followUp, money, -1)}
          {row(tr("Estimated losses avoided"), (r) => r.prevented, money, 1)}
        </tbody>
        <tbody>
          <tr>
            <th colSpan={previous ? 5 : 2} scope="rowgroup">
              {tr("Customer impact")}
            </th>
          </tr>
          {row(tr("Fast payments"), (r) => r.fast, rounded, 1)}
          {row(tr("Late payments"), (r) => r.late, rounded, -1)}
          {row(tr("False flags"), (r) => r.falseFlags, rounded, -1)}
          {row(tr("Overdue at close"), (r) => r.overdue, rounded, -1)}
          {row(
            tr("Wait penalty (over {0} days)", longWaitDays),
            (r) => r.waitRep,
            (n) => signed(n, 2),
            1,
            2,
          )}
          {row(
            tr("Reputation from claims"),
            (r) => r.claimRep,
            (n) => signed(n, 2),
            1,
            2,
          )}
          {row(
            tr("Effect on 90-day forecast (policies)"),
            (r) => r.sales.claimRep,
            (n) => signed(n),
            1,
          )}
        </tbody>
      </table>
      {!previous && (
        <p>{tr("Quarterly comparisons start after two quarters.")}</p>
      )}
    </div>
  );
}
