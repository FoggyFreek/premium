import { useState } from "react";
import { money, useGame } from "./store";
import { quarterLabel } from "./engine/systems";
import { measureById } from "./engine/risk";
import { longWaitDays, world } from "./engine/model";
import type { Review } from "./engine/impact";

const whole = (n: number) => Math.round(n).toLocaleString("en-GB");
function signed(n: number, precision = 0) {
  const value = Number(n.toFixed(precision));
  return (value > 0 ? "+" : "") + value.toFixed(precision);
}

export function ImpactHeadline({ review: r }: { review: Review }) {
  const event = Object.values(r.hazards).sort((a, b) => b.gross - a.gross)[0];
  return (
    <small className="impactHeadline">
      {event
        ? event.name + " · " + money(event.gross, true) + " reported"
        : r.prevented > 0
          ? money(r.prevented, true) + " estimated losses avoided"
          : whole(r.settled) + " claims settled"}
      {" · All claims this quarter " +
        signed(r.claimRep, 1) +
        " reputation → " +
        signed(r.sales.claimRep) +
        " projected policies"}
    </small>
  );
}

export function ImpactReview() {
  const {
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
      aria-label="Quarterly claims and sales review"
    >
      <div className="impactTitle">
        <h3>Claims &amp; customer impact</h3>
        <select
          aria-label="Review quarter"
          value={r.quarter}
          onChange={(e) => setPicked(Number(e.target.value))}
        >
          {history.map((h) => (
            <option key={h.quarter} value={h.quarter}>
              {quarterLabel(h.quarter)}
            </option>
          ))}
        </select>
      </div>
      {!!(r.campaignSpend || r.campaignSaved) && (
        <p className="impactEvent">
          <strong>Prevention campaigns</strong> · {money(r.campaignSpend || 0)}{" "}
          spent · {money(r.campaignSaved || 0)} estimated losses avoided after
          policy measures ·{" "}
          {money((r.campaignSaved || 0) - (r.campaignSpend || 0))} net estimate
        </p>
      )}
      {Object.entries(r.hazards).map(([id, e]) => (
        <p className="impactEvent" key={id}>
          <strong>{e.name}</strong> · {e.claims} matching claims for{" "}
          {money(e.gross)} in affected areas during the event ·{" "}
          {money(e.prevented)} estimated losses avoided there.
          {e.claims > 0 && (
            <span>
              {" "}
              To date, {e.settled} settled for {money(e.paid)}
              {e.settled > 0 &&
                " in " + (e.days / e.settled).toFixed(1) + " days on average"}
              {" · "}
              {signed(e.rep, 2)} reputation from settlements.
            </span>
          )}
        </p>
      ))}
      <div className="impactGrid">
        <div>
          <span>Estimated losses avoided</span>
          <strong className={r.prevented > 0 ? "good" : ""}>
            {money(r.prevented)}
          </strong>
          <p>
            {whole(r.reported)} claims reported for {money(r.gross)}.{" "}
            {bundles.length
              ? "Device costs " + money(r.devices) + "."
              : "No prevention measures observed on sampled cover."}
          </p>
        </div>
        <div>
          <span>Claims handling</span>
          <strong>{whole(r.settled)} settled</strong>
          <p>
            {r.fast} fast payments · {r.late} late · {r.falseFlags} false flags.{" "}
            {r.extra > 0 &&
              r.extra + " additional cases cleared by temporary staff."}
          </p>
        </div>
        <div>
          <span>Reputation</span>
          <strong>
            {r.opening.toFixed(1)} → {r.closing.toFixed(1)}
          </strong>
          <p>
            Claims{" "}
            <b className={r.claimRep < 0 ? "bad" : "good"}>
              {signed(r.claimRep, 2)}
            </b>{" "}
            · fading {signed(-r.fading, 2)} · other {signed(other, 2)}
          </p>
        </div>
        <div>
          <span>90-day forecast at close</span>
          <strong>{whole(sales.policies)} policies</strong>
          <p>
            Reputation {signed(sales.reputation)} · past service{" "}
            {signed(sales.service)} · policy measures {signed(sales.measures)}
          </p>
          <p>
            {elapsed === 90
              ? "Actual over 90 days"
              : "Actual through day " + elapsed}{" "}
            · <b>{whole(r.issued)}</b>
          </p>
        </div>
      </div>
      {r.overdue > 0 && (
        <p className="impactEvent">
          <strong>{whole(r.overdue)} overdue at quarter close.</strong> Check
          handler capacity in Workforce. Long waits cost reputation every day
          after day {longWaitDays}.
        </p>
      )}
      <details>
        <summary>How your decisions affected results</summary>
        <div className="impactDetails">
          <p>
            At quarter close, the reputation change from claims alone meant an
            estimated <b>{signed(sales.claimRep)} policies</b> compared with
            removing that change. This effect is already included in the
            forecast. Reputation matters most near rival prices. Past service
            reflects individual customers’ experiences.
          </p>
          <p>
            Forecasts include direct sales and renewals at unchanged prices,
            assuming referrals are accepted. We start at 50 reputation with no
            measures or service history, then apply policy measures, reputation
            and personal service in order.
          </p>
          <p>
            Settlements paid {money(r.paid)} including earlier claims. Open
            claims totalled {money(r.outstanding)} at quarter close. Fraud
            checks blocked {money(r.fraud)}. Overdue follow-up cost{" "}
            {money(r.followUp)}. Open claims older than {longWaitDays} days
            contributed {signed(r.waitRep, 2)} reputation within the claims
            total.
          </p>
          <p>
            Fast, unflagged payments earn less credit as reputation rises. Above
            50, some goodwill fades each month. Late payouts and false flags
            still carry the full penalty.
          </p>
          <p>
            We estimate gross losses avoided by comparing the same insured risks
            with and without prevention, including local hazards and
            deductibles. Estimates exclude waiting periods, exclusions and
            device costs. New measures take effect as policies are written or
            renewed.
          </p>
          {bundles.map(([key, value]) => {
            const measures = key.split(",").map((id) => measureById.get(id)!);
            return (
              <div key={key} className="impactMeasure">
                <span>
                  {world.lines[measures[0].line]} ·{" "}
                  {measures.map((m) => m.name).join(" + ")}
                </span>
                <b>{money(value)}</b>
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}
