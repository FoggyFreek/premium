import { RefreshCw, TrendingUp } from "lucide-react";
import { Help } from "../../components/Help";
import { Metrics } from "../../components/Metrics";
import { partnerCostFactor } from "../../engine/hr";
import {
  carrierMottos,
  CarrierText,
  PartnerLogo,
} from "../../components/Carrier";
import { useState } from "react";
import { acquisitionPreview } from "../../engine/review";
import { carriers } from "../../engine/rivals";
import { rivalInterest, saleReasons } from "../../engine/rivalSales";
import { reportedLoss } from "../../engine/partnerDeals";
import {
  partnerAnalysisBlock,
  partnerAnalysisDays,
} from "../../engine/actions";
import {
  canAdjust,
  partnerOutlook,
  resolve,
  commissionOf,
  roleOf,
  serviceTerms,
  type Partner,
  type Services,
} from "../../engine/partners";
import { segments, measureById } from "../../engine/risk";
import {
  useGame,
  dispatch,
  partnerFocus,
  selectPartner,
} from "../../stores/game";
import { city, money, date, pct, grouped, decimal } from "../../lib/format";
import {
  type Game,
  standard,
  world,
  baseDetection,
  market,
} from "../../engine/model";
import { Box } from "../../components/Box";
import { OfferTabs } from "./OfferTabs";
import { PartnerManagement } from "./PartnerManagement";
import { PartnerReaction } from "./PartnerReaction";
import { PartnerDeal } from "./PartnerDeal";
import { PartnerHistory } from "./PartnerHistory";
import { PartnerLive } from "./PartnerLive";
import { Summary } from "../../components/Summary";
import { partnerRate, Service } from "./Service";
import { partnerProgress } from "./progress";
import { Table } from "../../components/Table";
import { translator } from "../../lib/i18n";

const tr = translator("partners");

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
      tr(
        a.strict >= 0.7
          ? "Strict: turns away most risks your filters would flag."
          : a.strict >= 0.3
            ? "Average: binds some customers your filters would flag."
            : "Lax: binds nearly every customer, including risks your filters would flag.",
      ) + (a.conduct ? tr(" Complaints about its sales are on record.") : ""),
    claims:
      tr(
        "{0} (about {1} days). Fraud checks {2} ({3} of fraud caught).",
        tr(c.days <= 6 ? "Fast" : c.days <= 12 ? "Average speed" : "Slow"),
        c.days,
        tr(
          c.detect >= ours * 1.15
            ? "stronger than yours"
            : c.detect >= ours * 0.85
              ? "similar to yours"
              : "weaker than yours",
        ),
        pct(100 * c.detect),
      ) +
      (c.leakage > 1
        ? tr(
            " Generous settlements: about {0} above the claim.",
            pct(100 * (c.leakage - 1)),
          )
        : ""),
  };
}

function RivalOffer({ g, id }: { g: Game; id: number }) {
  const o = g.offers[id],
    sale = o.sale!;
  const buyer = carriers[2 - world.partners[id].rival].name;
  const interest = rivalInterest(g, id);
  const open = o.state === "pending";
  return (
    <>
      <p className="offerMeta">
        <strong>{tr(sale.retry ? "Returning offer" : "First refusal")}</strong>
        <span>{tr(saleReasons[sale.cause])}</span>
        {open && (
          <Help label={tr("First refusal")}>
            {tr(
              "You decide first. A rejection, expiry or withdrawn counterbid gives {0} a chance to buy. If both buyers pass, the seller may return once with a lower price.",
              buyer,
            )}
          </Help>
        )}
      </p>
      {(sale.retry ||
        interest !== null ||
        sale.outcome === "rival" ||
        sale.outcome === "unsold" ||
        sale.until >= g.day) && (
        <Metrics
          items={[
            !!sale.retry && [tr("Previous price"), money(sale.retry.price)],
            !!sale.retry && [
              tr("Previous policies"),
              grouped(sale.retry.policies),
            ],
            !!sale.retry && [
              tr("Discount per policy"),
              pct(
                100 *
                  (1 -
                    (o.price * sale.retry.policies) /
                      (sale.retry.price * o.policies)),
              ),
            ],
            interest !== null && [
              tr("Analyst view"),
              tr(interest ? "{0} likely to bid" : "{0} unlikely to bid", buyer),
            ],
            sale.outcome === "rival" && [tr("Buyer"), buyer],
            sale.outcome === "unsold" && [
              tr("Retained by"),
              world.partners[id].name,
            ],
            sale.until >= g.day &&
              sale.until > 0 && [tr("No quotes through"), date(sale.until)],
          ]}
        />
      )}
    </>
  );
}

export function Partners() {
  const g = useGame(),
    arrived = g.offers
      .map((o, i) => ({ o, i }))
      .filter((x) => x.o.round > 0 && x.o.arrives <= g.day)
      .sort(
        (a, b) =>
          Number(!!b.o.deal.renewal) - Number(!!a.o.deal.renewal) ||
          Number(b.o.state === "pending") - Number(a.o.state === "pending") ||
          b.o.arrives - a.o.arrives,
      ),
    [wanted, want] = useState<Record<string, Services>>({}),
    [negotiating, negotiate] = useState(""),
    [expanded, expand] = useState("");
  if (!arrived.length)
    return (
      <Box title={tr("No offers yet")}>
        <Metrics
          items={[
            [tr("Reputation"), Math.round(g.rep) + " / 100", g.rep / 100],
            [tr("Policies"), grouped(g.policies)],
          ]}
        />
        <p>{tr("Higher reputation earns better terms.")}</p>
      </Box>
    );
  const id = arrived.some((x) => x.i === partnerFocus)
      ? partnerFocus
      : arrived[0].i,
    o = g.offers[id],
    info = world.partners[id],
    open = o.state === "pending",
    proposal = id + "-" + o.round,
    purchasing = open && negotiating === proposal,
    renewalKey = proposal + "-" + o.deal.renewal?.day,
    choice = wanted[proposal] ?? { accept: false, claims: false },
    choosing = open && o.deal.response !== "accepted",
    services = choosing ? resolve(info, choice) : o.services,
    rate = commissionOf(info, services, o.deal.fees),
    preview = acquisitionPreview(g, id, services),
    t = serviceTerms(info),
    analysed = o.estimate > 0,
    grade = analysed ? grades(g, info) : null,
    area = o.sale?.area ?? info.area,
    line = world.lines[o.line],
    outlook =
      !info.migration && (open || o.state === "signed")
        ? partnerOutlook(g, id)
        : null,
    claimsPerYear = grouped(Math.round(o.policies * g.p["freq" + o.line]));
  const commission = (
    <div className="commission" aria-live="polite">
      <span>{tr("Total commission")}</span>
      <strong>{partnerRate(rate)}</strong>
      <span>{tr("of earned premium")}</span>
      <span className="annualCommission">
        ≈ {money(preview.commission)}
        {tr("/year on opening premium")}{" "}
        {partnerCostFactor(g) < 1 &&
          tr(
            "after a {0} Compliance discount",
            partnerRate(1 - partnerCostFactor(g)),
          )}
      </span>
    </div>
  );
  const set = (k: keyof Services) => (v: boolean) =>
    want({ ...wanted, [proposal]: { ...choice, [k]: v } });
  return (
    <div className="split narrow">
      <section className="box list partnerOffers">
        <h3>{tr("Portfolio offers")}</h3>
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
                <p>{tr(world.lines[x.line])}</p>
              </span>
            </span>
            <b>
              {tr(
                x.deal.renewal
                  ? "Renewal"
                  : x.deal.response === "withdrawn"
                    ? "Withdrawn"
                    : canAdjust(g, i)
                      ? "Set terms"
                      : x.analysis
                        ? "Analysing"
                        : x.state === "signed" && x.reviews.length
                          ? tr("Grade {0}", x.reviews.at(-1)!.grade)
                          : offerState[x.state],
              )}
            </b>
          </button>
        ))}
      </section>
      <div className="stack">
        {(o.deal.renewal || purchasing) && (
          <>
            <PartnerDeal key={renewalKey} id={id} services={services} />
            <button
              className="dealDetails"
              aria-expanded={!purchasing && expanded === renewalKey}
              onClick={() =>
                purchasing
                  ? negotiate("")
                  : expand(expanded === renewalKey ? "" : renewalKey)
              }
            >
              {tr(
                purchasing
                  ? "← Back to offer"
                  : expanded === renewalKey
                    ? "Hide agreement"
                    : "Show agreement",
              )}
            </button>
          </>
        )}
        <div
          className="stack"
          hidden={purchasing || (!!o.deal.renewal && expanded !== renewalKey)}
        >
          {!open && !o.deal.renewal && !o.sale && <PartnerReaction id={id} />}
          {o.state === "signed" && !info.migration && (
            <PartnerManagement id={id} />
          )}
          <Box
            icon={<PartnerLogo name={info.name} size={52} />}
            title={info.name}
            help={
              <>
                {o.sale ? (
                  tr(
                    "Purchased policies keep the seller’s terms until renewal.",
                  )
                ) : (
                  <>
                    <strong>{tr(info.role)}</strong> {tr(info.pitch)}
                  </>
                )}{" "}
                {carrierMottos[info.name] && (
                  <em>{tr(carrierMottos[info.name])}</em>
                )}
              </>
            }
          >
            {o.state === "signed" && !info.migration && (
              <p className="offerMeta">
                {!o.deal.renewal && (
                  <span>
                    {tr("Next negotiation")}{" "}
                    {date(
                      o.signed +
                        365 * (1 + Math.floor((g.day - o.signed) / 365)),
                    )}
                  </span>
                )}
                {!!o.deal.measures.length && (
                  <span>
                    {tr("Active risk measures")}{" "}
                    {o.deal.measures
                      .map((key) => tr(measureById.get(key)!.name))
                      .join(", ")}
                  </span>
                )}
              </p>
            )}
            <p className="offerMeta">
              <small className="tag">{tr(roleOf(info, services))}</small>
              <span>
                {tr("Proposal")} {o.round}
              </span>
              <span>{date(o.arrives)}</span>
              <span>
                {tr("Reputation at arrival")}{" "}
                {Math.round(o.reputation ?? g.rep)}
              </span>
            </p>
            <Summary
              items={{
                "Product line": line,
                "Offered policies": grouped(o.policies),
                "Opening premium": money(o.premium),
                "Purchase price": money(o.signed ? o.paid : o.price),
              }}
              help={
                open
                  ? {
                      "Opening premium": tr(
                        "After purchase, {0} would account for {1} of your annual premium.",
                        tr(line),
                        pct(100 * preview.concentration),
                      ),
                      "Purchase price": tr(
                        "Collection fees add {0} to the price. Your capital requirement rises by {1}.",
                        money(preview.arrears),
                        money(preview.reserve),
                      ),
                    }
                  : undefined
              }
            />
            <Metrics
              items={[
                [tr("Cover"), pct(100 * info.cover), info.cover],
                [
                  tr("Deductible"),
                  money(o.sale ? standard(g.p, o.line).excess : info.excess),
                ],
                [
                  tr("Tariff / market"),
                  outlook ? (
                    <span className={!outlook.willing ? "bad" : undefined}>
                      {pct(100 * outlook.ratio)}{" "}
                      <Help label={tr("Tariff / market")}>
                        {tr(
                          "Today's tariff for new sales and renewals compared with the market average. At 150% or more, nobody buys or renews. Existing policies keep their premium until renewal.",
                        )}
                      </Help>
                    </span>
                  ) : (
                    pct((100 * o.base) / market(g, o.line))
                  ),
                ],
              ]}
            />
            <p className="offerMeta">
              {!o.sale && <span>{tr(info.product)}</span>}
              <span>
                {area >= 0
                  ? tr("Customers in {0}", city(area))
                  : tr("Customers across Valdoria")}
                {info.ageMax
                  ? tr(" aged {0}–{1}", info.ageMin, info.ageMax)
                  : ""}
              </span>
              {info.segment >= 0 && (
                <span>
                  {tr("{0} only", tr(segments[o.line][info.segment]))}
                </span>
              )}
            </p>
            {o.sale && <RivalOffer g={g} id={id} />}
            {info.migration && (open || o.state === "signed") && (
              <p>
                {g.products[o.line]
                  ? tr("Switches to your {0} product at renewal.", tr(line))
                  : tr(
                      "Launch {0} before renewal or lose these customers.",
                      tr(line),
                    )}
              </p>
            )}
            {open && (
              <p className="muted">
                {tr("Offer open until")}{" "}
                {date(o.arrives + Math.round(g.p.offerValid) - 1)}.
                {!analysed &&
                  g.teams[3].count > 0 &&
                  g.day + (o.analysis || partnerAnalysisDays(g, id)) >=
                    o.arrives + Math.round(g.p.offerValid) && (
                    <strong className="bad">
                      {" "}
                      {tr("Analysis would finish too late for this offer.")}
                    </strong>
                  )}
              </p>
            )}
            {open && analysed && (
              <div className="decisionPreview">
                <Metrics
                  items={[
                    [tr("Est. loss ratio"), pct(o.estimate * 100)],
                    [
                      tr("Est. annual margin after commission"),
                      money(
                        o.premium *
                          (1 - o.estimate - rate * partnerCostFactor(g)),
                      ),
                    ],
                  ]}
                />
                <p>
                  {tr(
                    "Excludes purchase and other costs. Claims vary by year.",
                  )}
                </p>
              </div>
            )}
          </Box>
          <OfferTabs
            panels={{
              "Services & commission": (
                <>
                  <div className="services">
                    <Service
                      name="Distribution"
                      terms={info.commission ? "required" : "none"}
                      fee={o.deal.fees.distribution}
                      on={!!info.commission}
                      help={tr(
                        info.growth
                          ? "Partner handles renewals and new sales. You carry the risk without needing your own product."
                          : "Partner handles renewals. You carry the risk without needing your own product.",
                      )}
                      effect={
                        outlook && (
                          <>
                            <Help
                              icon={RefreshCw}
                              label={tr("Renewals")}
                              value={
                                outlook.retention === null
                                  ? "—"
                                  : pct(100 * outlook.retention)
                              }
                            >
                              {tr(
                                "Share of customers willing to renew at today’s tariff, before underwriting. At market price with neutral service and reputation, about {0} in 100 renew.",
                                Math.round(info.retention * 100),
                              )}
                            </Help>
                            {!!info.growth && (
                              <Help
                                icon={TrendingUp}
                                label={tr("Annual applications")}
                                value={pct(100 * outlook.acquisition)}
                              >
                                {tr(
                                  "Expected new applications per year as a share of the original book, before underwriting. At market price the partner aims for {0} per 100 policies.",
                                  Math.round(info.growth * 100),
                                )}
                              </Help>
                            )}
                          </>
                        )
                      }
                    />
                    <Service
                      name="Acceptance"
                      terms={t.accept}
                      fee={o.deal.fees.accept}
                      on={services.accept}
                      set={choosing ? set("accept") : undefined}
                      help={tr(
                        "The partner uses its own rules for new policies and renewals.",
                      )}
                      effect={tr("No referrals for your team")}
                      retained={tr("You review referrals")}
                      grade={grade?.accept}
                    />
                    <Service
                      name="Claims handling"
                      terms={t.claims}
                      fee={o.deal.fees.claims}
                      on={services.claims}
                      set={choosing ? set("claims") : undefined}
                      help={[
                        tr(
                          "The partner checks and settles claims. You pay the claims.",
                        ),
                        preview.legal &&
                          tr(
                            "Keeping claims adds {0} legal units a year. You have {1} spare. Outsourcing costs about {2} a year.",
                            decimal(preview.legal.units, 1),
                            decimal(preview.legal.spare, 1),
                            money(preview.legal.external),
                          ),
                        preview.legal &&
                          tr(
                            "Delegating claims rules out the shared case discount.",
                          ),
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      effect={tr(
                        "≈ {0} fewer claims to handle per year",
                        claimsPerYear,
                      )}
                      retained={tr(
                        "≈ {0} extra claims / year for your team",
                        claimsPerYear,
                      )}
                      grade={grade?.claims}
                    />
                  </div>
                  {commission}
                </>
              ),
              "Track records": (
                <>
                  <TrackRecords id={id} />
                  {commission}
                </>
              ),
            }}
          >
            {open && (
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => {
                    selectPartner(id);
                    negotiate(proposal);
                  }}
                >
                  {tr("Negotiate purchase")}
                </button>
                <button
                  className="secondary"
                  disabled={!!partnerAnalysisBlock(g, id)}
                  onClick={() => dispatch({ kind: "analyse", id })}
                >
                  {tr("Analyse")} <span>{money(g.p.analysisFee, true)}</span>
                </button>
                {!analysed && <small>{tr(partnerProgress(g, id))}</small>}
                <button
                  className="danger declineOffer"
                  onClick={() => dispatch({ kind: "decline", id })}
                >
                  {tr("Decline")}
                </button>
              </div>
            )}
            {o.state === "signed" && !info.migration && !o.deal.renewal && (
              <div className="actions">
                <button
                  className="danger"
                  onClick={() => dispatch({ kind: "terminate", id })}
                >
                  {tr("End agreement")}
                </button>
                <small>
                  {tr("Policies leave with")}{" "}
                  <CarrierText>{info.name}</CarrierText>{" "}
                  {tr("at their next renewal.")}
                </small>
              </div>
            )}
          </OfferTabs>
        </div>
      </div>
    </div>
  );
}

function TrackRecords({ id }: { id: number }) {
  const g = useGame(),
    o = g.offers[id],
    info = world.partners[id],
    open = o.state === "pending",
    analysed = o.estimate > 0;
  return (
    <>
      {(o.previousReviews.length > 0 || o.reviews.length > 0) && (
        <PartnerHistory id={id} />
      )}
      {o.state !== "pending" && o.signed > 0 && (
        <Box title={tr("Your book with {0} this year", info.name)}>
          <PartnerLive id={id} />
        </Box>
      )}
      <h3>
        {tr(o.sale ? "Regional risk" : "Reported history")}{" "}
        <CarrierText>{info.name}</CarrierText>
      </h3>
      <Metrics
        items={[
          !o.sale && [tr("Years of history"), info.years],
          [
            tr(o.sale ? "Regional loss forecast" : "Reported loss ratio"),
            pct(reportedLoss(o) * 100),
          ],
          analysed && [tr("Est. loss ratio"), pct(o.estimate * 100)],
        ]}
      />
      {!o.sale && info.years < 5 && (
        <p className="amber">{tr("Short history increases uncertainty.")}</p>
      )}
      {open && !analysed && (
        <p>
          {o.analysis
            ? tr("{0} workdays left", o.analysis)
            : !g.teams[3].count && tr("Hire an analyst for diligence.")}
        </p>
      )}
      {!o.sale && (
        <Table
          head={[
            "Year",
            "Policies",
            "Tariff / market",
            "Premium",
            "Claims",
            "Loss ratio",
          ]}
          headerActions={{
            "Tariff / market": (
              <Help label={tr("Seller’s tariff")}>
                {tr(
                  "The seller’s tariff compared with the market in that year. Customers chose whether to buy or renew at that price. The last row shows the policies offered to you.",
                )}
              </Help>
            ),
          }}
        >
          {o.history.map((r) => (
            <tr key={r.year}>
              <td>{r.year}</td>
              <td>{grouped(r.policies)}</td>
              <td>{pct(100 * r.tariffRatio)}</td>
              <td>{money(r.premium)}</td>
              <td>{money(r.claims)}</td>
              <td>{r.premium ? pct((100 * r.claims) / r.premium) : "—"}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
