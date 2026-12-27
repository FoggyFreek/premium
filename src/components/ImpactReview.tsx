import { Clock3, FileCheck2, ShieldX, Sparkles, Star } from "lucide-react";
import { Help } from "./Help";
import { EventArt } from "./EventArt";
import { useState } from "react";
import { money, rounded, decimal } from "../lib/format";
import { useGame } from "../stores/game";
import { quarterLabel } from "../engine/systems";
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

type ReviewMode = "claims" | "measures" | "campaigns";
type Hazard = Review["hazards"][number];

function hasImpact(e: Hazard) {
  return Boolean(e.claims || e.gross || e.paid || e.prevented || e.rep);
}

// Re-evaluate the finish when a late settlement updates an older quarter.
const foilClaims = 5;
const foilLoss = 25_000;
function cardFinish(e: Hazard, late: number) {
  if (e.rep < 0 || e.days > late * e.settled) return "damaged";
  const large = e.claims >= foilClaims || e.gross + e.prevented >= foilLoss;
  const good = e.rep > 0 || (!e.claims && e.prevented > 0);
  if (large && e.settled === e.claims && good) return "foil";
  return "standard";
}

export function ImpactReview({ mode = "claims" }: { mode?: ReviewMode }) {
  const {
    impact: { current, history: allQuarters },
    p: { late },
  } = useGame();
  // Only the trend table uses a rolling window. Event cards span the whole run.
  const history = allQuarters.slice(0, 8);
  const [picked, setPicked] = useState<number>();
  const r = history.find((h) => h.quarter === picked) ?? history[0];
  if (
    !r &&
    (mode !== "claims" || !Object.values(current.hazards).some(hasImpact))
  )
    return null;
  const reviews = r ? history.slice(history.indexOf(r)).reverse() : [];
  const title =
    mode === "campaigns"
      ? tr("Quarterly trend")
      : mode === "measures"
        ? tr("Policy measures")
        : tr("Claims & customer impact");
  return (
    <section
      className={mode === "campaigns" ? "campaignTrend" : "box impactReview"}
      aria-label={title}
    >
      <div className="impactTitle">
        {mode === "campaigns" ? <b>{title}</b> : <h3>{title}</h3>}
        {r && (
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
        )}
      </div>
      {mode === "claims" ? (
        <div className="claimImpact">
          {r && <DecisionTrends reviews={reviews} mode={mode} />}
          <ClaimResults periods={[current, ...allQuarters]} late={late} />
        </div>
      ) : (
        <>
          <DecisionTrends reviews={reviews} mode={mode} />
          {mode === "measures" && <MeasureResults r={r} />}
        </>
      )}
    </section>
  );
}

function ClaimResults({
  periods,
  late,
}: {
  periods: Pick<Review, "quarter" | "hazards">[];
  late: number;
}) {
  const events = periods.flatMap(({ quarter, hazards }) =>
    Object.entries(hazards)
      .filter(([, event]) => hasImpact(event))
      .map(([id, event]) => ({ quarter, id, event })),
  );
  if (!events.length) return <p>{tr("No events to show.")}</p>;
  return (
    <div className="eventCollection">
      {events.map(({ quarter, id, event: e }) => {
        const open = e.claims - e.settled;
        const finish = cardFinish(e, late);
        const [name, detail] = tr(e.name).split(" · ");
        const period = tr(quarterLabel(quarter));
        const reputation = e.settled ? signed(e.rep, 2) : "—";
        const settled = e.claims
          ? rounded(e.settled) + " / " + rounded(e.claims)
          : "—";
        const days = e.settled ? decimal(e.days / e.settled, 1) : "—";
        return (
          <article
            className="eventCard"
            data-finish={finish}
            key={quarter + "/" + id}
          >
            <div className="eventName">
              <strong>{name}</strong>
              {detail && <span>{detail}</span>}
            </div>
            <EventArt title={e.name} withEmblem />
            <div className="eventHeading">
              <b>{period}</b>
              <span className={!e.claims ? "" : open ? "amber" : "good"}>
                {!e.claims
                  ? e.prevented
                    ? tr("{0} saved", money(e.prevented, true))
                    : tr("No claims")
                  : open
                    ? tr("{0} open", rounded(open))
                    : tr("Handled")}
              </span>
            </div>
            <dl>
              <div>
                <dt aria-label={tr("Reputation change")}>
                  <Star />
                  {tr("Reputation")}
                </dt>
                <dd className={e.rep > 0 ? "good" : e.rep < 0 ? "bad" : ""}>
                  {reputation}
                </dd>
              </div>
              <div>
                <dt aria-label={tr("Settled to date")}>
                  <FileCheck2 />
                  {tr("Claims")}
                </dt>
                <dd>{settled}</dd>
              </div>
              <div>
                <dt aria-label={tr("Avg. days to settle")}>
                  <Clock3 />
                  {tr("Avg. days")}
                </dt>
                <dd>{days}</dd>
              </div>
            </dl>
            <div className="eventImprint" aria-hidden="true">
              <img src="/shield.svg" alt="" /> {tr("PREMIUM")}
              {finish === "foil" && <Sparkles size={15} />}
              {finish === "damaged" && <ShieldX size={15} />}
            </div>
            <Help label={[name, detail].filter(Boolean).join(" ")}>
              <div className="eventDetails">
                <strong>{name}</strong>
                <b>{period}</b>
                {detail && <span>{detail}</span>}
                {tr("Reputation change")}
                <b>{reputation}</b>
                {tr("Settled to date")}
                <b>{settled}</b>
                {tr("Avg. days to settle")}
                <b>{days}</b>
                {tr("Gross claims")}
                <b>{money(e.gross)}</b>
                {tr("Settlements paid")}
                <b>{money(e.paid)}</b>
                {tr("Estimated losses avoided")}
                <b>{money(e.prevented)}</b>
                {finish === "damaged" && (
                  <span className="eventCondition">
                    {tr(
                      "Damaged card. Reputation fell or settlement took more than {0} days on average.",
                      late,
                    )}
                  </span>
                )}
                {finish === "foil" && (
                  <span className="eventCondition">
                    {tr(
                      "Foil card. At least {0} claims or {1} in reported and avoided losses. All claims settled with a reputation gain, or losses avoided without claims.",
                      foilClaims,
                      money(foilLoss),
                    )}
                  </span>
                )}
              </div>
            </Help>
          </article>
        );
      })}
    </div>
  );
}

function MeasureResults({ r }: { r: Review }) {
  const bundles = Object.entries(r.byMeasure).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <p>
        {tr(
          "All products. Estimates exclude device costs, waiting periods and exclusions.",
        )}
      </p>
      {bundles.length ? (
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
      ) : (
        <p>{tr("No prevention measures observed on sampled cover.")}</p>
      )}
      {Object.entries(r.hazards).map(([id, e]) => (
        <p key={id}>
          {tr(e.name)} · {money(e.prevented)}{" "}
          {tr("estimated losses avoided there.")}
        </p>
      ))}
      <p>{tr("Changes apply to new policies and renewals.")}</p>
    </>
  );
}

function DecisionTrends({
  reviews,
  mode,
}: {
  reviews: Review[];
  mode: ReviewMode;
}) {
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
            <th scope="col">
              {mode === "measures"
                ? tr("All products")
                : mode === "campaigns"
                  ? tr("Campaigns")
                  : tr("Claims & fraud")}
            </th>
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
        {mode === "campaigns" ? (
          <tbody>
            {row(tr("Campaign spending"), (r) => r.campaignSpend, money)}
            {row(
              tr("Estimated campaign savings"),
              (r) => r.campaignSaved,
              money,
              1,
            )}
            {row(
              tr("Estimated net benefit"),
              (r) => r.campaignSaved - r.campaignSpend,
              money,
              1,
            )}
          </tbody>
        ) : mode === "measures" ? (
          <tbody>
            {row(tr("Device costs"), (r) => r.devices, money)}
            {row(
              tr("Savings from policy measures"),
              (r) => r.prevented,
              money,
              1,
            )}
          </tbody>
        ) : (
          <>
            <tbody>
              {row(tr("Fraud blocked"), (r) => r.fraud, money, 1)}
              {row(tr("Settlements paid"), (r) => r.paid, money)}
              {row(tr("Open claims at close"), (r) => r.outstanding, money)}
              {row(tr("Overdue follow-up costs"), (r) => r.followUp, money, -1)}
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
          </>
        )}
      </table>
      {!previous && (
        <p>{tr("Quarterly comparisons start after two quarters.")}</p>
      )}
    </div>
  );
}
