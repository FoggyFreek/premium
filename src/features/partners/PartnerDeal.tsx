import { useState } from "react";
import { PartnerLogo } from "../../components/Carrier";
import { Summary } from "../../components/Summary";
import { Help } from "../../components/Help";
import { world } from "../../engine/model";
import { reviewCredit } from "../../engine/bookRisk";
import {
  bidLimit,
  bidFields,
  bidAmounts,
  type BidCuts,
  type BidField,
  bidPreview,
  dealReputation,
  deskDiscount,
  deskTerms,
  maxDiscount,
  renewalDays,
  renewalOptions,
  reportedLoss,
} from "../../engine/partnerDeals";
import { commissionOf, type Services } from "../../engine/partners";
import { measureById, type Measure } from "../../engine/risk";
import { date, decimal, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { dispatch, selectPartner, useGame } from "../../stores/game";
import { PartnerReaction } from "./PartnerReaction";

const tr = translator("partners");
const rate = (n: number) => decimal(n * 100, 2) + "%";
const fieldNames = {
  price: "Purchase price",
  distribution: "Distribution",
  accept: "Acceptance",
  claims: "Claims handling",
} satisfies Record<BidField, string>;

function MeasureEffect({ measure: m }: { measure: Measure }) {
  const effects = m.effects?.map((effect) => tr(effect)) ?? [
    m.freq !== 1 && tr("Frequency −{0}", pct((1 - m.freq) * 100)),
    m.sev !== 1 && tr("Severity −{0}", pct((1 - m.sev) * 100)),
    m.demand !== 1 && tr("Demand −{0}", pct((1 - m.demand) * 100)),
  ];
  return (
    <>
      <Help label={tr(m.name)}>{tr(m.info)}</Help>
      <span>
        {[
          m.peril && !m.flag && tr(m.peril),
          ...effects,
          m.cost && money(m.cost) + tr("/year"),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </>
  );
}

function deskMessage(
  { reason, credit }: ReturnType<typeof deskTerms>,
  delegated: boolean,
) {
  switch (reason) {
    case "tenure":
      return tr(
        "For the next renewal, have the desk and at least one current jurist in place 90 days before the anniversary.",
      );
    case "experience":
      return tr(
        "The discount needs earned premium on this agreement and at least one case handled by your jurists.",
      );
    case "capacity":
      return tr(
        "To claim the discount, use Hybrid or In-house and cover the current legal workload with your own jurists.",
      );
    case "limit":
      return tr(
        "The shared case discount has reached its limit. You can still negotiate on ordinary terms.",
      );
    case "ready":
      return tr(
        "Shared case files let you ask for a {0}% cut in distribution fees without costing partner happiness. Enter it under Distribution.",
        credit,
      );
    case "unavailable":
      return delegated
        ? tr(
            "Delegating claims to LexAid rules out the shared case discount at renewal.",
          )
        : tr(
            "At renewal, ask for up to {0}% off distribution for shared case files. Keep claims, run the Legal advice desk and employ a jurist for at least 90 days before renewal. Handle cases internally and cover the current workload.",
            deskDiscount,
          );
  }
}

export function PartnerDeal({
  id,
  services,
}: {
  id: number;
  services: Services;
}) {
  const g = useGame(),
    o = g.offers[id],
    info = world.partners[id];
  const { happiness, bids, renewal, response } = o.deal;
  const [cuts, setCuts] = useState<BidCuts>({});
  const ask = bidAmounts(o, services);
  const fields = bidFields.filter((key) => ask[key] > 0);
  const preview = bidPreview(o, cuts);
  const remaining = bidLimit - bids.length;
  const canBid = response !== "accepted" && remaining > 0 && fields.length > 0;
  const until = renewal
    ? renewal.day + renewalDays - 1
    : o.arrives + Math.round(g.p.offerValid) - 1;
  const measure = renewal?.measure && measureById.get(renewal.measure);
  const options = renewal ? renewalOptions(g, id) : [];
  const [required, setRequired] = useState(() =>
    options.filter((m) => o.deal.measures.includes(m.id)).map((m) => m.id),
  );
  const blocked = !info.migration && g.suspended > g.day;
  const poor = !renewal && g.cash < o.price;
  const total = commissionOf(info, services, ask);
  const proposed = commissionOf(info, services, preview);
  const savings = (total - proposed) * (renewal?.earned ?? o.premium);
  const gap = 100 * (o.estimate - reportedLoss(o));
  const desk = deskTerms(g, id);
  const credit = reviewCredit(g, id);
  return (
    <section className="box partnerDeal">
      <header>
        <PartnerLogo name={info.name} size={40} />
        <h3>
          {info.name} ·{" "}
          {tr(renewal ? "Annual renewal" : "Purchase negotiation")}
        </h3>
        <Help label={tr(renewal ? "Annual renewal" : "Purchase negotiation")}>
          {tr(
            renewal
              ? "The distribution fee reflects last year’s loss ratio. Estimated annual savings use last year’s earned premium."
              : !o.estimate
                ? "You can bid without an analyst. The seller’s figures are unverified."
                : "The forecast gap compares your analyst’s estimate with the seller’s reported loss ratio.",
          )}
        </Help>
        <strong>{tr("Decide by {0}", date(until))}</strong>
      </header>
      {renewal ? (
        <>
          {credit > 0 && (
            <p className="good">
              {tr(
                "Your review supports an extra {0}% cut to the distribution fee without straining the relationship.",
                credit,
              )}
            </p>
          )}
          <p>
            {date(renewal.day - 364)} – {date(renewal.day)} · {tr("Loss ratio")}{" "}
            {renewal.loss === null ? "—" : pct(renewal.loss * 100)}
          </p>
          <Summary
            items={{
              "Earned premium": money(renewal.earned),
              "Reported claims": money(renewal.claimed),
              Commission: money(renewal.commission),
              "Before other costs": money(
                renewal.earned - renewal.claimed - renewal.commission,
              ),
            }}
          />
          {measure && (
            <div className="dealMeasure">
              <b>{tr("New at renewal · {0}", tr(measure.name))}</b>
              <MeasureEffect measure={measure} />
            </div>
          )}
          <fieldset className="dealRequirements">
            <legend>
              {tr(
                "Require your measures · {0}/{1}",
                required.length,
                options.length,
              )}
            </legend>
            {!options.length && (
              <span>{tr("No additional measures unlocked")}</span>
            )}
            {options.map((m) => (
              <div key={m.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={required.includes(m.id)}
                    onChange={(event) =>
                      setRequired(
                        event.target.checked
                          ? [...required, m.id]
                          : required.filter((k) => k !== m.id),
                      )
                    }
                  />
                  {tr(m.name)}
                </label>
                <MeasureEffect measure={m} />
              </div>
            ))}
          </fieldset>
        </>
      ) : (
        <>
          <Summary
            items={{
              "Reported loss ratio": pct(reportedLoss(o) * 100),
              "Analyst forecast": o.estimate
                ? pct(o.estimate * 100)
                : o.analysis
                  ? tr("Analysing")
                  : "—",
              "Forecast gap": o.estimate
                ? tr("{0} pp", (gap > 0 ? "+" : "") + decimal(gap, 1))
                : "—",
              "Opening premium": money(o.premium),
            }}
          />
        </>
      )}
      {o.line === 7 && canBid && (
        <p className={desk.credit ? "good" : undefined}>
          {deskMessage(desk, services.claims)}
        </p>
      )}
      <div className="dealContext">
        <span>{tr("Reputation · {0}/100", dealReputation(o))}</span>
        {!renewal && !o.estimate && <span>{tr("Unverified record")}</span>}
      </div>
      <div className="dealMeter">
        <b>{tr("Partner happiness · {0}/100", happiness)}</b>
        <span>
          {tr("Counterbids · {0} of {1} used", bids.length, bidLimit)}
        </span>
        <div>
          <div style={{ width: happiness + "%" }} />
        </div>
      </div>
      <PartnerReaction id={id} />
      <div className={"dealQuote" + (canBid ? "" : " settled")}>
        <small>{tr("Terms")}</small>
        <small>{tr("Offer")}</small>
        {canBid && (
          <>
            <small>{tr("Reduction")}</small>
            <small>{tr("Your counterbid")}</small>
          </>
        )}
        {fields.map((key) => {
          const format = key === "price" ? money : rate;
          return (
            <div className="quoteRow" key={key}>
              <span>{tr(fieldNames[key])}</span>
              <span>{format(ask[key])}</span>
              {canBid && (
                <>
                  <label>
                    <input
                      type="range"
                      min={0}
                      max={maxDiscount}
                      value={cuts[key] ?? 0}
                      aria-label={tr("Reduce {0}", tr(fieldNames[key]))}
                      aria-valuetext={pct(cuts[key] ?? 0)}
                      onChange={(event) =>
                        setCuts({ ...cuts, [key]: Number(event.target.value) })
                      }
                    />
                    <span>{cuts[key] ?? 0}%</span>
                  </label>
                  <strong>{format(preview[key])}</strong>
                </>
              )}
            </div>
          );
        })}
        {total > 0 && (
          <div className="quoteRow quoteTotal">
            <b>{tr("Total commission")}</b>
            <b>{rate(total)}</b>
            {canBid && (
              <>
                <span>{tr("Est. savings · {0}/year", money(savings))}</span>
                <strong>{rate(proposed)}</strong>
              </>
            )}
          </div>
        )}
      </div>
      {renewal && <small>{tr("No reply · Portfolio leaves at renewal")}</small>}
      <div className="actions">
        {canBid && (
          <button
            className="secondary"
            disabled={!fields.some((key) => cuts[key])}
            onClick={() => {
              selectPartner(id);
              dispatch({ kind: "counterPartner", id, cuts, services });
            }}
          >
            {tr(remaining === 1 ? "Send final counterbid" : "Send counterbid")}
          </button>
        )}
        <button
          className="primary"
          disabled={blocked || poor}
          onClick={() => {
            selectPartner(id);
            dispatch(
              renewal
                ? { kind: "renewPartner", id, measures: required }
                : { kind: "accept", id, services },
            );
          }}
        >
          {renewal
            ? tr("Renew at {0}", rate(total))
            : tr("Buy portfolio ·") + " " + money(o.price)}
        </button>
        {renewal && (
          <button
            className="danger"
            onClick={() => {
              selectPartner(id);
              dispatch({ kind: "terminate", id });
            }}
          >
            {tr("End agreement")}
          </button>
        )}
        {(blocked || poor) && (
          <small>
            {tr(blocked ? "Signing is suspended." : "Insufficient cash")}
          </small>
        )}
      </div>
    </section>
  );
}
