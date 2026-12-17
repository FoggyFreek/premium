import { SolvencyInsight } from "../../components/SolvencyInsight";
import { useState } from "react";
import { acquisitionPreview } from "../../engine/review";
import {
  partnerAnalysisBlock,
  partnerAnalysisDays,
} from "../../engine/actions";
import {
  canAdjust,
  resolve,
  commissionOf,
  roleOf,
  serviceTerms,
  type Partner,
  type Services,
} from "../../engine/partners";
import { segments } from "../../engine/risk";
import {
  useGame,
  dispatch,
  partnerFocus,
  selectPartner,
} from "../../stores/game";
import { city, money, date, pct } from "../../lib/format";
import { type Game, world, baseDetection } from "../../engine/model";
import { Box } from "../../components/Box";
import { OfferTabs } from "./OfferTabs";
import { PartnerManagement } from "./PartnerManagement";
import { PartnerHistory } from "./PartnerHistory";
import { PartnerLive } from "./PartnerLive";
import { Summary } from "../../components/Summary";
import { Service } from "./Service";
import { partnerProgress } from "./progress";
import { Table } from "../../components/Table";

const offerState: Record<string, string> = {
  pending: "Open",
  signed: "Signed",
  declined: "Declined",
  lapsed: "Lapsed",
  ended: "Ended",
};
// Analysts grade a partner's services once diligence is done.
function grades(g: Game, info: Partner) {
  const ours = baseDetection(g);
  const a = info.accept,
    c = info.claims;
  return {
    accept:
      (a.strict >= 0.7
        ? "Strict: turns away most risks your filters would flag."
        : a.strict >= 0.3
          ? "Average: binds some customers your filters would flag."
          : "Lax: binds nearly every customer, including risks your filters would flag.") +
      (a.conduct ? " Complaints about its sales are on record." : ""),
    claims:
      (c.days <= 6 ? "Fast" : c.days <= 12 ? "Average speed" : "Slow") +
      " (about " +
      c.days +
      " days). Fraud checks " +
      (c.detect >= ours * 1.15
        ? "stronger than yours"
        : c.detect >= ours * 0.85
          ? "similar to yours"
          : "weaker than yours") +
      " (" +
      pct(100 * c.detect) +
      " of fraud caught)." +
      (c.leakage > 1
        ? " Generous settlements: about " +
          pct(100 * (c.leakage - 1)) +
          " above the claim."
        : ""),
  };
}

function PartnerLogo({ name, size = 36 }: { name: string; size?: number }) {
  const slug = name.toLowerCase().replaceAll(" ", "-");
  return (
    <img src={`/partners/${slug}.svg`} alt="" width={size} height={size} />
  );
}

export function Partners() {
  const g = useGame(),
    arrived = g.offers
      .map((o, i) => ({ o, i }))
      .filter((x) => x.o.arrives <= g.day)
      .sort(
        (a, b) =>
          Number(b.o.state === "pending") - Number(a.o.state === "pending") ||
          b.o.arrives - a.o.arrives,
      ),
    [wanted, want] = useState<Record<string, Services>>({});
  if (!arrived.length)
    return (
      <Box title="No offers yet">
        <p>
          Proposals arrive throughout the game. A stronger reputation earns
          better terms.
        </p>
      </Box>
    );
  const id = arrived.some((x) => x.i === partnerFocus)
      ? partnerFocus
      : arrived[0].i,
    o = g.offers[id],
    info = world.partners[id],
    open = o.state === "pending",
    proposal = id + "-" + o.round,
    choice = wanted[proposal] ?? { accept: false, claims: false },
    services = open ? resolve(info, choice) : o.services,
    rate = commissionOf(info, services),
    preview = acquisitionPreview(g, id, services),
    t = serviceTerms(info),
    analysed = o.estimate > 0,
    grade = analysed ? grades(g, info) : null,
    line = world.lines[info.line],
    market = (g.rivals[0][info.line] + g.rivals[1][info.line]) / 2,
    claimsPerYear = o.policies * g.p["freq" + info.line];
  const set = (k: keyof Services) => (v: boolean) =>
    want({ ...wanted, [proposal]: { ...choice, [k]: v } });
  return (
    <div className="split narrow">
      <section className="box list partnerOffers">
        <h3>Portfolio offers</h3>
        <p className="muted">
          Partners can return with new books. Higher reputation improves the
          tariff and lowers the purchase price at arrival.
        </p>
        {arrived.map(({ o: x, i }) => (
          <button
            className="partnerOffer"
            key={i}
            aria-pressed={id === i}
            onClick={() => selectPartner(i)}
          >
            <span className="partnerIdentity">
              <PartnerLogo name={world.partners[i].name} />
              <span>
                {world.partners[i].name}
                <p>{world.lines[world.partners[i].line]}</p>
              </span>
            </span>
            <b>
              {canAdjust(g, i)
                ? "Set terms"
                : x.analysis
                  ? "Analysing"
                  : x.state === "signed" && x.reviews.length
                    ? "Grade " + x.reviews.at(-1)!.grade
                    : offerState[x.state]}
            </b>
          </button>
        ))}
      </section>
      <div className="stack">
        {o.state === "signed" && !info.migration && (
          <PartnerManagement id={id} />
        )}
        <Box
          icon={<PartnerLogo name={info.name} size={52} />}
          title={info.name + " · " + info.role}
          help={info.pitch}
        >
          <p className="offerMeta">
            <small className="tag">{roleOf(info, services)}</small>
            Proposal {o.round} · {date(o.arrives)} · Reputation{" "}
            {Math.round(o.reputation ?? g.rep)} at arrival
          </p>
          <Summary
            items={{
              "Product line": line,
              "Offered policies": o.policies.toLocaleString(),
              "Opening premium": money(o.premium),
              "Purchase price": money(open ? o.price : o.paid),
            }}
          />
          <p>
            {info.product} · {pct(100 * info.cover)} cover ·{" "}
            {money(info.excess)} deductible · tariff{" "}
            {pct((100 * o.base) / market)} of the market price ·{" "}
            {info.area >= 0
              ? "Customers in " + city(info.area)
              : "Customers across Valdoria"}
            {info.ageMax ? " aged " + info.ageMin + "–" + info.ageMax : ""}
            {info.segment >= 0
              ? " · " + segments[info.line][info.segment] + " only"
              : ""}
          </p>
          <p>
            {info.migration
              ? g.products[info.line]
                ? "Switches to your " + line + " product at renewal."
                : "Launch " + line + " before renewal or lose these customers."
              : "Partner handles renewals" +
                (info.growth ? " and new sales" : "") +
                ". You carry the risk without needing your own product."}
          </p>
          {open && (
            <p className="muted">
              Offer open until{" "}
              {date(o.arrives + Math.round(g.p.offerValid) - 1)}.
              {!analysed &&
                g.teams[3].count > 0 &&
                g.day + (o.analysis || partnerAnalysisDays(g, id)) >=
                  o.arrives + Math.round(g.p.offerValid) && (
                  <strong className="bad">
                    {" "}
                    Analysis would finish too late for this offer.
                  </strong>
                )}
            </p>
          )}
          {open && analysed && (
            <p className="decisionPreview">
              Analyst estimate · {pct(o.estimate * 100)} loss ratio ·{" "}
              {money(o.premium * (1 - o.estimate - rate))} annual margin after
              commission, before purchase and other costs. Claims can vary
              sharply each year.
            </p>
          )}
        </Box>
        <OfferTabs
          panels={{
            Services: (
              <>
                <div className="services">
                  <Service
                    name="Distribution"
                    terms={info.commission ? "required" : "none"}
                    fee={info.commission}
                    on={!!info.commission}
                    effect={
                      "Sells, renews and keeps the customer relationship. Expected retention " +
                      pct(100 * info.retention) +
                      (info.growth
                        ? ", growth about " +
                          pct(100 * info.growth) +
                          " of the book a year."
                        : ".")
                    }
                  />
                  <Service
                    name="Acceptance"
                    terms={t.accept}
                    fee={info.accept.fee}
                    on={services.accept}
                    set={open ? set("accept") : undefined}
                    effect={
                      services.accept
                        ? info.name +
                          " binds policies on its own rules. Your underwriters skip about " +
                          o.policies.toLocaleString() +
                          " policies, and your filters do not apply."
                        : "Your acceptance rules screen new partner business and renewals; referrals go to your desk."
                    }
                    grade={grade?.accept}
                  />
                  <Service
                    name="Claims handling"
                    terms={t.claims}
                    fee={info.claims.fee}
                    on={services.claims}
                    set={open ? set("claims") : undefined}
                    effect={
                      services.claims
                        ? info.name +
                          " settles about " +
                          Math.round(claimsPerYear).toLocaleString() +
                          " claims a year at its own speed and standards; you pay them."
                        : "Your claims handlers take about " +
                          Math.round(claimsPerYear).toLocaleString() +
                          " extra claims a year."
                    }
                    grade={grade?.claims}
                  />
                </div>
                {open &&
                  !analysed &&
                  (t.accept !== "none" || t.claims !== "none") && (
                    <p className="muted">
                      Analyse the offer to have your analysts grade these
                      services.
                    </p>
                  )}
              </>
            ),
            Commission: (
              <>
                <CommissionBreakdown
                  info={info}
                  services={services}
                  premium={o.premium}
                />
                {open && (
                  <section className="decisionPreview">
                    <strong>After purchase · estimate</strong>
                    <p>
                      Collection fees {money(preview.arrears)} · added capital
                      requirement {money(preview.reserve)}.
                    </p>
                    <p>
                      {world.lines[o.line]} would represent{" "}
                      {pct(100 * preview.concentration)} of annual premiums.
                      {services.claims
                        ? " The partner handles claims."
                        : " Allow for about " +
                          Math.round(preview.claims) +
                          " additional claims a month at base frequency."}
                    </p>
                    <small>
                      Uses the offered book before renewals, future claims and
                      commission payments.
                    </small>
                  </section>
                )}
              </>
            ),
            "Track records": <TrackRecords id={id} />,
          }}
        >
          <div className="commission" aria-live="polite">
            <span>Commission</span>
            <strong>{pct(100 * rate)}</strong>
            <span>
              ≈ {money(preview.commission)}/year on opening premium
            </span>
          </div>
          {open && (
            <p className={preview.margin < 0 ? "bad" : ""}>
              <SolvencyInsight />
              Estimated {money(Math.abs(preview.margin))}{" "}
              {preview.margin < 0 ? "below" : "above"} the solvency minimum
              after purchase.
            </p>
          )}
          {open && (
            <div className="actions">
              <button
                className="primary"
                disabled={
                  g.cash < o.price || (!info.migration && g.suspended > g.day)
                }
                onClick={() => dispatch({ kind: "accept", id, services })}
              >
                Buy portfolio · {money(o.price)}
              </button>
              <button
                className="secondary"
                disabled={!!partnerAnalysisBlock(g, id)}
                onClick={() => dispatch({ kind: "analyse", id })}
              >
                Analyse · {money(g.p.analysisFee, true)}
              </button>
              <button
                className="danger"
                onClick={() => dispatch({ kind: "decline", id })}
              >
                Decline
              </button>
              {!analysed && <small>{partnerProgress(g, id)}</small>}
            </div>
          )}
          {o.state === "signed" && !info.migration && (
            <div className="actions">
              <button
                className="danger"
                onClick={() => dispatch({ kind: "terminate", id })}
              >
                End agreement
              </button>
              <small>
                Policies leave with {info.name} at their next renewal.
              </small>
            </div>
          )}
        </OfferTabs>
      </div>
    </div>
  );
}

function CommissionBreakdown({
  info,
  services,
  premium,
}: {
  info: Partner;
  services: Services;
  premium: number;
}) {
  const fees = [
    { name: "Distribution", rate: info.commission },
    { name: "Acceptance", rate: services.accept ? info.accept.fee : 0 },
    { name: "Claims handling", rate: services.claims ? info.claims.fee : 0 },
  ].filter((fee) => fee.rate > 0);
  if (!fees.length) return <p>No commission applies to this portfolio.</p>;
  return (
    <Table head={["Service", "Rate", "Est. annual fee"]}>
      {fees.map(({ name, rate }) => (
        <tr key={name}>
          <td>{name}</td>
          <td>{pct(100 * rate)}</td>
          <td>{money(premium * rate)}</td>
        </tr>
      ))}
    </Table>
  );
}

function TrackRecords({ id }: { id: number }) {
  const g = useGame(),
    o = g.offers[id],
    info = world.partners[id],
    open = o.state === "pending",
    analysed = o.estimate > 0;
  const total = o.history.reduce((s, r) => s + r.premium, 0),
    loss = o.history.reduce((s, r) => s + r.claims, 0);
  return (
    <>
      {(o.previousReviews.length > 0 || o.reviews.length > 0) && (
        <PartnerHistory id={id} />
      )}
      {o.state !== "pending" && o.signed > 0 && (
        <Box title={"Your book with " + info.name + " this year"}>
          <PartnerLive id={id} />
        </Box>
      )}
      <h3>Reported history · {info.name}</h3>
      <p>
        {info.years} years of history · {pct((loss / total) * 100)} reported
        loss ratio ·{" "}
        {info.years < 5
          ? "limited evidence, expect greater uncertainty."
          : "a longer record reduces uncertainty."}{" "}
        {analysed
          ? "Analyst forecast on your pricing basis: " +
            pct(o.estimate * 100) +
            " loss ratio."
          : open && o.analysis
            ? "Analysis pending · " + o.analysis + " workdays left."
            : open && !g.teams[3].count
              ? "Hire an analyst for diligence."
              : ""}
      </p>
      <Table head={["Year", "Premium", "Claims", "Loss ratio"]}>
        {o.history.map((r) => (
          <tr key={r.year}>
            <td>{r.year}</td>
            <td>{money(r.premium)}</td>
            <td>{money(r.claims)}</td>
            <td>{pct((100 * r.claims) / r.premium)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
