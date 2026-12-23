import { Metrics } from "../../components/Metrics";
import { partnerCostFactor } from "../../engine/hr";
import {
  carrierMottos,
  CarrierText,
  PartnerLogo,
} from "../../components/Carrier";
import { useState } from "react";
import { acquisitionPreview } from "../../engine/review";
import { reportedLoss } from "../../engine/partnerDeals";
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
  type PartnerFees,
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
import { type Game, world, baseDetection } from "../../engine/model";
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

export function Partners() {
  const g = useGame(),
    arrived = g.offers
      .map((o, i) => ({ o, i }))
      .filter((x) => x.o.arrives <= g.day)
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
    line = world.lines[info.line],
    market = (g.rivals[0][info.line] + g.rivals[1][info.line]) / 2,
    claimsPerYear = o.policies * g.p["freq" + info.line];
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
                <p>{tr(world.lines[world.partners[i].line])}</p>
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
          {!open && !o.deal.renewal && <PartnerReaction id={id} />}
          {o.state === "signed" && !info.migration && (
            <PartnerManagement id={id} />
          )}
          <Box
            icon={<PartnerLogo name={info.name} size={52} />}
            title={info.name + " · " + tr(info.role)}
            help={
              <>
                {tr(info.pitch)}{" "}
                {carrierMottos[info.name] && (
                  <em>{tr(carrierMottos[info.name])}</em>
                )}
              </>
            }
          >
            {o.state === "signed" && !info.migration && (
              <p>
                {!o.deal.renewal && (
                  <>
                    {tr(
                      "Next negotiation · {0}",
                      date(
                        o.signed +
                          365 * (1 + Math.floor((g.day - o.signed) / 365)),
                      ),
                    )}
                  </>
                )}
                {!!o.deal.measures.length && (
                  <>
                    <br />
                    {tr(
                      "Active risk measures · {0}",
                      o.deal.measures
                        .map((key) => tr(measureById.get(key)!.name))
                        .join(", "),
                    )}
                  </>
                )}
              </p>
            )}
            <p className="offerMeta">
              <small className="tag">{tr(roleOf(info, services))}</small>
              {tr("Proposal")} {o.round} · {date(o.arrives)}{" "}
              {tr("· Reputation")} {Math.round(o.reputation ?? g.rep)}{" "}
              {tr("at arrival")}
            </p>
            <Summary
              items={{
                "Product line": line,
                "Offered policies": grouped(o.policies),
                "Opening premium": money(o.premium),
                "Purchase price": money(o.signed ? o.paid : o.price),
              }}
            />
            <Metrics
              items={[
                [tr("Cover"), pct(100 * info.cover), info.cover],
                [tr("Deductible"), money(info.excess)],
                [tr("Tariff / market"), pct((100 * o.base) / market)],
              ]}
            />
            <p>
              {tr(info.product)} ·{" "}
              {info.area >= 0
                ? tr("Customers in {0}", city(info.area))
                : tr("Customers across Valdoria")}
              {info.ageMax ? tr(" aged {0}–{1}", info.ageMin, info.ageMax) : ""}
              {info.segment >= 0
                ? " · " + tr("{0} only", tr(segments[info.line][info.segment]))
                : ""}
            </p>
            <p>
              {info.migration
                ? g.products[info.line]
                  ? tr("Switches to your {0} product at renewal.", tr(line))
                  : tr(
                      "Launch {0} before renewal or lose these customers.",
                      tr(line),
                    )
                : tr(
                    info.growth
                      ? "Partner renews and sells · You carry the risk"
                      : "Partner renews · You carry the risk",
                  )}
            </p>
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
              Services: (
                <>
                  <div className="services">
                    <Service
                      name="Distribution"
                      terms={info.commission ? "required" : "none"}
                      fee={o.deal.fees.distribution}
                      on={!!info.commission}
                      effect={tr(
                        info.growth
                          ? "Retention {0} · Est. growth {1} / year"
                          : "Retention {0}",
                        pct(100 * info.retention),
                        pct(100 * info.growth),
                      )}
                    />
                    <Service
                      name="Acceptance"
                      terms={t.accept}
                      fee={o.deal.fees.accept}
                      on={services.accept}
                      set={choosing ? set("accept") : undefined}
                      effect={
                        services.accept
                          ? tr(
                              "{0} applies its own rules to {1} policies.",
                              info.name,
                              grouped(o.policies),
                            )
                          : tr(
                              "Your rules apply to sales and renewals. You review referrals.",
                            )
                      }
                      grade={grade?.accept}
                    />
                    <Service
                      name="Claims handling"
                      terms={t.claims}
                      fee={o.deal.fees.claims}
                      on={services.claims}
                      set={choosing ? set("claims") : undefined}
                      effect={tr(
                        services.claims
                          ? "≈ {0} claims / year · Partner settles, you pay"
                          : "≈ {0} extra claims / year for your team",
                        grouped(Math.round(claimsPerYear)),
                      )}
                      grade={grade?.claims}
                    />
                  </div>
                </>
              ),
              Commission: (
                <>
                  <CommissionBreakdown
                    rates={o.deal.fees}
                    services={services}
                    premium={o.premium}
                  />
                  {open && (
                    <section className="decisionPreview">
                      <strong>{tr("After purchase · estimate")}</strong>
                      {preview.legal && (
                        <Metrics
                          items={[
                            [
                              tr("Extra legal units / year"),
                              decimal(preview.legal.units, 1),
                            ],
                            [
                              tr("Spare units / year"),
                              decimal(preview.legal.spare, 1),
                            ],
                            [
                              tr("Outsourcing / year"),
                              money(preview.legal.external),
                            ],
                            [
                              tr("LexAid / year"),
                              money(preview.legal.delegation),
                            ],
                          ]}
                        />
                      )}
                      <Metrics
                        items={[
                          [tr("Collection fees"), money(preview.arrears)],
                          [
                            tr("Extra capital required"),
                            money(preview.reserve),
                          ],
                          [
                            tr(
                              "{0} · share of premium",
                              tr(world.lines[o.line]),
                            ),
                            pct(100 * preview.concentration),
                            preview.concentration,
                          ],
                          [
                            tr("Extra claims / month"),
                            services.claims
                              ? tr("Partner handles claims")
                              : grouped(Math.round(preview.claims)),
                          ],
                        ]}
                      />
                    </section>
                  )}
                </>
              ),
              "Track records": <TrackRecords id={id} />,
            }}
          >
            <div className="commission" aria-live="polite">
              <span>{tr("Commission")}</span>
              <strong>{partnerRate(rate)}</strong>
              <span>
                ≈ {money(preview.commission)}
                {tr("/year on opening premium")}{" "}
                {partnerCostFactor(g) < 1 &&
                  tr(
                    "after a {0} Compliance discount",
                    partnerRate(1 - partnerCostFactor(g)),
                  )}
              </span>
            </div>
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
                  {tr("Analyse ·")} {money(g.p.analysisFee, true)}
                </button>
                <button
                  className="danger"
                  onClick={() => dispatch({ kind: "decline", id })}
                >
                  {tr("Decline")}
                </button>
                {!analysed && <small>{tr(partnerProgress(g, id))}</small>}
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

function CommissionBreakdown({
  rates,
  services,
  premium,
}: {
  rates: PartnerFees;
  services: Services;
  premium: number;
}) {
  const fees = [
    { name: "Distribution", rate: rates.distribution },
    { name: "Acceptance", rate: services.accept ? rates.accept : 0 },
    { name: "Claims handling", rate: services.claims ? rates.claims : 0 },
  ].filter((fee) => fee.rate > 0);
  if (!fees.length)
    return <p>{tr("No commission applies to this portfolio.")}</p>;
  return (
    <Table head={["Service", "Rate", "Est. annual fee"]}>
      {fees.map(({ name, rate }) => (
        <tr key={name}>
          <td>{tr(name)}</td>
          <td>{partnerRate(rate)}</td>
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
        {tr("Reported history ·")} <CarrierText>{info.name}</CarrierText>
      </h3>
      <Metrics
        items={[
          [tr("Years of history"), info.years],
          [tr("Reported loss ratio"), pct(reportedLoss(o) * 100)],
          analysed && [tr("Est. loss ratio"), pct(o.estimate * 100)],
        ]}
      />
      {info.years < 5 && (
        <p className="amber">{tr("Short history · Higher uncertainty")}</p>
      )}
      {open && !analysed && (
        <p>
          {tr(
            o.analysis
              ? "Analysis pending · " + o.analysis + " workdays left."
              : !g.teams[3].count
                ? "Hire an analyst for diligence."
                : "",
          )}
        </p>
      )}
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
