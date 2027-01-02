import { Metrics } from "../../components/Metrics";
import { CityPhoto } from "../../components/CityPhoto";
import { CompanyLogo } from "../../components/CompanyLogo";
import { EventArt } from "../../components/EventArt";
import {
  carrierMottos,
  CarrierText,
  PartnerLogo,
} from "../../components/Carrier";
import { MuteMessage } from "../../components/EventMessages";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { date, decimal, money, grouped } from "../../lib/format";
import { Screen } from "../../lib/screens";
import {
  acknowledgeAudit,
  changeSpeed,
  closeOpportunity,
  selectPartner,
  dispatch,
  go,
  newsDue,
  officeOpenings,
  openUnderwriting,
  opportunity,
  launchEdition,
  paperContent,
  dismissPaper,
  missedPartnerRenewals,
  renewalReminders,
  reviewProduct,
  emergencyCards,
  speed,
  useGame,
} from "../../stores/game";
import { activeDisaster, emergencyKind } from "../../stores/messages";
import { ResponseOptions } from "./Decisions";
import { events, world } from "../../engine/model";
import { rumourHeadlines, type RumourTopic } from "../../engine/conduct";
import { lastDay } from "../../engine/journal";
import { renewalDays } from "../../engine/partnerDeals";
import { rivalHeadline } from "../../engine/rivalReview";
import { carriers, type RivalMove } from "../../engine/rivals";
import { saleHeadline, saleReasons } from "../../engine/rivalSales";
import {
  ARCHITECTURE,
  helpCost,
  operationsResume,
  outageTitle,
  projectById,
  systems,
} from "../../engine/systems";
import { brokerMessage } from "./brokerMessages";
import { RegulatorNews } from "./RegulatorNews";
import { translator } from "../../lib/i18n";

const tr = translator("news");

// In world.lines order. Keep the copy independent of optional cover.
const launchCopy = [
  {
    name: "car insurance",
    note: "Fair premium for drivers",
  },
  {
    name: "motorbike and moped insurance",
    note: "Fair premium for motorcyclists and moped riders",
  },
  {
    name: "bike and e-bike insurance",
    note: "Fair premium for cyclists and e-bike riders",
  },
  {
    name: "travel insurance",
    note: "Fair premium for travellers",
  },
  {
    name: "caravan and camper insurance",
    note: "Fair premium for caravan and camper owners",
  },
  {
    name: "home buildings insurance",
    note: "Fair premium for homeowners",
  },
  {
    name: "home contents insurance",
    note: "Fair premium for renters and homeowners",
  },
  {
    name: "liability insurance",
    note: "Fair premium for individuals and families",
  },
];

const openingQuotes = [
  "We’re here to help people do more and worry less.",
  "For us, people matter most. That starts with picking up the phone when they need us.",
  "Behind every claim is someone who wants to get back to normal. That’s where we come in.",
  "Our customers make plans for the future. We’re here for the days that don’t go to plan.",
];

function OpeningHeadline({
  area,
  children,
}: {
  area: number;
  children: ReactNode;
}) {
  return (
    <>
      <h2>{children}</h2>
      <CityPhoto
        city={world.cities[area].name}
        className="paperCity"
        sizes="(max-width: 600px) 86vw, 504px"
      />
    </>
  );
}

function Headquarters() {
  const g = useGame();
  const company = g.campaign?.name ?? "PREMIUM";
  const [quote] = useState(
    () => openingQuotes[Math.floor(Math.random() * openingQuotes.length)],
  );
  return (
    <article>
      <OpeningHeadline area={g.office}>
        {tr(
          "{0} opens brand new HQ in {1}",
          company,
          world.cities[g.office].name,
        )}
      </OpeningHeadline>
      <p>“{tr(quote)}”</p>
      <div className="offerSignature">
        {g.campaign?.logo && <CompanyLogo logo={g.campaign.logo} size={36} />}
        <strong>{tr("CEO of {0}", company)}</strong>
      </div>
    </article>
  );
}

function ProductLaunch({ line }: { line: number }) {
  const g = useGame();
  const launch = g.products[line]!;
  const { name, note } = launchCopy[line];
  return (
    <article>
      <h2>
        {tr(
          "{0}-based {1} launches their new {2}",
          world.cities[g.office].name,
          g.campaign?.name ?? "PREMIUM",
          tr(name),
        )}
      </h2>
      <p>{tr(note)}</p>
      <Metrics
        items={[
          [tr("Product"), tr(world.lines[line])],
          [tr("Annual base premium"), money(launch.base)],
          [tr("Deductible"), money(launch.excess)],
        ]}
      />
    </article>
  );
}

function Opportunity({ id }: { id: number }) {
  const g = useGame();
  const offer = g.offers[id];
  const renewal = offer.deal.renewal;
  const { name, product } = world.partners[id];
  const { contact, message } = brokerMessage(g, id);
  return (
    <>
      <div className="edition">
        <b>{tr(renewal ? "Partnership renewal" : "New opportunity")}</b>
        <time>{date(g.day)}</time>
      </div>
      <article>
        <h2 id="opportunity-title">{tr(product)}</h2>
        <p>
          “
          {renewal
            ? tr(
                "We need to agree on next year’s commission. If we don’t hear from you, we’ll take our portfolio elsewhere.",
              )
            : tr(message)}
          ”
        </p>
        <div className="offerSignature">
          {carrierMottos[name] && <PartnerLogo name={name} size={40} />}
          <div>
            <strong className="brokerContact">
              <span>{contact}</span>
              <span>{name}</span>
            </strong>
            {carrierMottos[name] && <em>{tr(carrierMottos[name])}</em>}
          </div>
        </div>
      </article>
      <Metrics
        items={[
          !renewal && [tr("Policies"), grouped(offer.policies)],
          !renewal && [tr("Opening premium"), money(offer.premium)],
          [
            tr("Respond by"),
            date(
              renewal
                ? renewal.day + renewalDays - 1
                : offer.arrives + Math.round(g.p.offerValid) - 1,
            ),
          ],
        ]}
      />
      <MuteMessage kind="offer" />
      <div className="paperActions">
        <button onClick={() => closeOpportunity()}>{tr("Dismiss")}</button>
        <button onClick={() => closeOpportunity(true)}>
          {tr("View offer")}
        </button>
      </div>
    </>
  );
}

function SaleStory({ id, canReview }: { id: number; canReview: boolean }) {
  const g = useGame(),
    o = g.offers[id],
    sale = o.sale!;
  const open = o.state === "pending",
    { name, rival } = world.partners[id];
  const buyer = carriers[2 - rival].name;
  return (
    <article>
      <h2>
        <CarrierText>{tr(saleHeadline(g, id))}</CarrierText>
      </h2>
      <p>
        {open
          ? tr(
              "You have first refusal. If you pass or the offer expires, {0} can bid.",
              buyer,
            )
          : sale.outcome === "unsold"
            ? tr(
                sale.retry
                  ? "The seller keeps the remaining policies and continues quoting."
                  : "The seller keeps quoting. The remaining policies may return at a lower price.",
              )
            : tr(
                "{0} has stopped quoting here. Check your terms before customers renew.",
                name,
              )}
      </p>
      <Metrics
        items={[
          [tr("Policies"), grouped(o.policies)],
          [tr("Market"), world.cities[sale.area].name],
          open && [tr("Sale reason"), tr(saleReasons[sale.cause])],
          open && [tr("Asking price"), money(o.price)],
          open &&
            !!sale.retry && [tr("Previous price"), money(sale.retry.price)],
          open && [
            tr("Respond by"),
            date(o.arrives + Math.round(g.p.offerValid) - 1),
          ],
          !!sale.until && [tr("No quotes through"), date(sale.until)],
        ]}
      />
      {canReview && (
        <div className="paperActions">
          <button
            onClick={() => {
              dismissPaper(true);
              reviewProduct(o.line, sale.area);
            }}
          >
            {tr("Review product")}
          </button>
          {open && (
            <button
              onClick={() => {
                dismissPaper(true);
                selectPartner(id);
                go(Screen.Partners);
              }}
            >
              {tr("View offer")}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function RivalStory({
  move,
  canReview,
}: {
  move: RivalMove;
  canReview: boolean;
}) {
  const { line, kind, before, after } = move;
  const advice = {
    enterProfit:
      "Your market share and margins attracted a rival. Check demand at the launch price.",
    enterPrice:
      "High premiums attracted a second insurer. Check demand at the new price.",
    enterShare:
      "A second insurer is challenging the market leader. Check your renewal prices.",
    challenge:
      "The smaller insurer is undercutting its rival. Check your margin before matching the discount.",
    watch:
      "Winning more customers at this discount could start a price war at the next review.",
    war: "Check how much margin you would give up to match this rate.",
    cut: "Compare demand at the new rate before cutting your own.",
    raise: "Test a higher premium while the competition is more expensive.",
    repeat:
      "Customers with two or more claims need another insurer. Check your acceptance rules.",
    proof:
      "High-value customers can avoid paperwork if you offer cover without proof of purchase.",
  };
  return (
    <article>
      <h2>
        <CarrierText>{tr(rivalHeadline(move))}</CarrierText>
      </h2>
      <p>{tr(advice[kind])}</p>
      <div className="renewalRow">
        <div>
          <strong>{tr(world.lines[line])}</strong>
          <span>
            {kind === "enterShare" ||
            kind === "enterPrice" ||
            kind === "enterProfit" ? (
              tr("Launch price {0}", money(after))
            ) : (
              <>
                {money(before)} → {money(after)}
              </>
            )}
          </span>
        </div>
        {canReview && (
          <button
            onClick={() => {
              dismissPaper(true);
              if (kind === "repeat") openUnderwriting("Underwriter");
              else reviewProduct(line);
            }}
          >
            {tr(kind === "repeat" ? "Review rules" : "Review product")}
          </button>
        )}
      </div>
    </article>
  );
}

function RumourColumn({ topic }: { topic: RumourTopic }) {
  const company = useGame().campaign?.name ?? "PREMIUM";
  return (
    <article className="paperRumour">
      <div>
        <strong>{tr("Rumour mill")}</strong>
        <span>{tr("Unconfirmed")}</span>
      </div>
      <h2 tabIndex={-1}>{tr(rumourHeadlines[topic])}</h2>
      <p>
        {topic === "sales"
          ? tr(
              "Readers say the cover {0} promised them is missing from their policies.",
              company,
            )
          : topic === "exclusion"
            ? tr(
                "Customers of {0} say they first heard about an exclusion when the cheque arrived.",
                company,
              )
            : tr(
                "Readers claim {0} turned them down even though their policies covered the damage.",
                company,
              )}
      </p>
    </article>
  );
}

export function DailyPaper({
  onNavigate,
  onSolvency,
  hint,
}: {
  onNavigate?: () => void;
  onSolvency?: () => void;
  hint?: ReactNode;
}) {
  const g = useGame();
  const pending = g.ending ? [] : emergencyCards(g);
  const current = pending[0];
  const warning = !g.ending && g.audit.pending;
  const renewals = current ? [] : renewalReminders(g);
  const departures = missedPartnerRenewals(g);
  const {
    deliveries,
    stories,
    cyber,
    serviceComplaints,
    regulator,
    rumour,
    rivalMoves,
    sales,
  } = paperContent(g);
  const kinds = new Set(stories.map((story) => story.kind));
  if (rivalMoves.length) kinds.add("market");
  for (const id of sales)
    kinds.add(g.offers[id].sale?.outcome ? "market" : "offer");
  if (current) kinds.add(emergencyKind(g, current));
  const response = events.cards.find((spec) => spec.emergency)!;
  const showOffer =
    !launchEdition && !g.ending && opportunity >= 0 && !newsDue(g);
  const closeButtons = (
    <>
      {!warning && speed > 0 && (
        <button onClick={() => dismissPaper(true)}>{tr("Stay paused")}</button>
      )}
      {!warning && (
        <button onClick={() => dismissPaper()}>
          {g.ending
            ? tr("View results")
            : speed > 0
              ? tr("Continue at {0}×", speed)
              : tr("Close edition")}
        </button>
      )}
    </>
  );
  function reviewCompliance() {
    if (warning) acknowledgeAudit();
    else dismissPaper(true);
    onNavigate?.();
    openUnderwriting("Compliance");
    // The player may already be further down the Compliance tab.
    document.querySelector(".page")?.scrollTo?.(0, 0);
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const paper = dialog.current!;
    paper.showModal();
    return () => paper.close();
  }, [showOffer]);
  return (
    <dialog
      ref={dialog}
      className="dailyPaper"
      data-disaster={
        launchEdition ? undefined : activeDisaster(g, current)?.hazard
      }
      aria-labelledby={showOffer ? "opportunity-title" : "paper-title"}
      onCancel={(event) => {
        event.preventDefault();
        if (showOffer) closeOpportunity();
        else if (!current && !warning) dismissPaper();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if ((current || warning) && event.key === "Escape")
          event.preventDefault();
      }}
    >
      {launchEdition ? (
        <>
          <div id="paper-title">{tr("The Daily Paper")}</div>
          <div className="edition">
            <span>{tr("Valdoria")}</span>
            <b>
              {tr(
                launchEdition.kind === "headquarters"
                  ? "Grand opening"
                  : "Product launch",
              )}
            </b>
            <time>{date(g.day)}</time>
          </div>
          {launchEdition.kind === "headquarters" ? (
            <Headquarters />
          ) : (
            <ProductLaunch line={launchEdition.line} />
          )}
          <div className="paperActions">{closeButtons}</div>
        </>
      ) : showOffer ? (
        <Opportunity id={opportunity} />
      ) : (
        <>
          <div id="paper-title">{tr("The Daily Paper")}</div>
          <div className="edition">
            <span>{tr("Valdoria")}</span>
            <b>{tr("Breaking news")}</b>
            <time>{date(lastDay(g))}</time>
          </div>
          {regulator && <RegulatorNews {...regulator} />}
          {rumour && <RumourColumn topic={rumour} />}
          {sales.map((id) => (
            <SaleStory key={id} id={id} canReview={!current && !warning} />
          ))}
          {rivalMoves.map((move) => (
            <RivalStory
              key={move.rival + "-" + move.kind + "-" + move.line}
              move={move}
              canReview={!current && !warning}
            />
          ))}
          {!current && serviceComplaints > 0 && (
            <article>
              <h2 tabIndex={-1}>{tr("Customers struggle to get help")}</h2>
              <p>
                {tr(
                  "An empty Customer service team has caused {0} complaints. Hiring staff helps prevent further complaints, builds your reputation and encourages direct customers to renew.",
                  grouped(serviceComplaints),
                )}
              </p>
              {!warning && (
                <div className="paperActions">
                  <button onClick={reviewCompliance}>
                    {tr("Review complaints")}
                  </button>
                  <button
                    onClick={() => {
                      dismissPaper(true);
                      go(Screen.Workforce);
                    }}
                  >
                    {tr("Review staffing")}
                  </button>
                </div>
              )}
            </article>
          )}
          {cyber?.impact && (
            <>
              <article>
                <h2 tabIndex={-1}>{tr(outageTitle(cyber.kind))}</h2>
                <Metrics
                  items={[
                    [
                      tr("Reputation change"),
                      <span className="fall">
                        {decimal(cyber.impact.reputation, 1)}
                      </span>,
                    ],
                    [tr("Customers affected"), grouped(cyber.impact.customers)],
                    [tr("Incident cost"), money(cyber.impact.cost)],
                  ]}
                />
                <p>
                  {tr(
                    "Direct sales and in-house claim payments are on hold until {0}.",
                    date(operationsResume(g) - 1),
                  )}{" "}
                  {tr(
                    "Development, fraud checks and the data room are offline until {0}.",
                    date(cyber.end - 1),
                  )}
                </p>
                <div className="renewalRow">
                  {cyber.helped ? (
                    <b className="rise">{tr("Specialists are on site")}</b>
                  ) : (
                    <>
                      <span>{tr("Specialists halve the time left.")}</span>
                      <button
                        disabled={g.cash < helpCost(g)}
                        onClick={() =>
                          dispatch({ kind: "hotfix", system: ARCHITECTURE })
                        }
                      >
                        {tr("Call specialists ·")} {money(helpCost(g))}
                      </button>
                    </>
                  )}
                </div>
              </article>
              <MuteMessage kind="cyber" />
            </>
          )}
          {departures.map((id) => (
            <article key={id}>
              <h2>
                {tr("{0} has ended the partnership", world.partners[id].name)}
              </h2>
              <p>
                {tr(
                  "The renewal deadline passed without a signed agreement. The partner has chosen another insurer. Existing policies will leave as they come up for renewal.",
                )}
              </p>
            </article>
          ))}
          {!!departures.length && <MuteMessage kind="offer" />}
          {!!renewals.length && (
            <>
              <article>
                <h2>
                  {renewals.length === 1
                    ? tr(
                        "{0} renewals are coming up",
                        tr(world.lines[renewals[0].line]),
                      )
                    : tr("Policy renewals are coming up")}
                </h2>
                <p>
                  {tr(
                    "Review your prices and coverage now. Changes take effect as each policy renews.",
                  )}
                </p>
                {renewals.map(({ line, first, count }) => {
                  const name = tr(world.lines[line]);
                  return (
                    <div className="renewalRow" key={line}>
                      <div>
                        <strong>{name}</strong>
                        <span>
                          {tr(
                            count === 1
                              ? "1 policy due on {0}"
                              : "{1} policies due from {0}",
                            date(first),
                            grouped(count),
                          )}
                        </span>
                      </div>
                      {!warning && (
                        <button
                          aria-label={tr(
                            "Review prices and coverage for {0}",
                            name,
                          )}
                          onClick={() => {
                            dismissPaper(true);
                            reviewProduct(line);
                          }}
                        >
                          {tr("Review")}
                        </button>
                      )}
                    </div>
                  );
                })}
              </article>
              <MuteMessage kind="renewal" />
            </>
          )}
          {officeOpenings(g).map(({ area, headline }) => (
            <article key={area}>
              <OpeningHeadline area={area}>{tr(headline)}</OpeningHeadline>
            </article>
          ))}
          {deliveries.map((item) => {
            const x = projectById(item.id)!;
            return (
              <article className="paperDelivery" key={item.id}>
                <strong>
                  {tr("R&D ·")} {tr(systems[x.system].name)}
                </strong>
                <h2>
                  {tr(x.name)} {tr("delivered")}
                </h2>
                <ul>
                  {item.effects.map((effect) => (
                    <li key={effect}>{tr(effect)}</li>
                  ))}
                </ul>
                {!!item.unlocked.length && (
                  <p>
                    <b>{tr("New projects unlocked")}</b>
                    <br />
                    {tr(item.unlocked.join(" · "))}
                  </p>
                )}
                <div className="paperGain">
                  {tr(
                    g.rd.backlog.length
                      ? "Next in line · " + projectById(g.rd.backlog[0])!.name
                      : "Backlog empty · Returning to routine maintenance",
                  )}
                </div>
              </article>
            );
          })}
          {!!deliveries.length && <MuteMessage kind="delivery" />}
          {stories.map(({ item }, index) => (
            <article key={index}>
              <h2>{tr(item.title)}</h2>
              <details className="gameNotes">
                <summary>{tr("Read story")}</summary>
                <p>{tr(item.article)}</p>
              </details>
              <div className="quotes">
                {item.moves &&
                  item.moves.split(" · ").map((move) => (
                    <span
                      key={move}
                      className={move.includes("+") ? "rise" : "fall"}
                    >
                      {tr(move)}
                    </span>
                  ))}
              </div>
              {item.gain !== 0 && (
                <div className="paperGain">
                  {tr("Impact on your holdings")}{" "}
                  <b>
                    {item.gain > 0 ? "+" : ""}
                    {money(item.gain)}
                  </b>
                </div>
              )}
            </article>
          ))}
          {current && (
            <section className="emergency" key={current.id} aria-live="polite">
              <EventArt title={current.title} />
              <strong>
                {tr("Time paused ·")}{" "}
                {tr(
                  pending.length === 1
                    ? "{0} emergency response required"
                    : "{0} emergency responses required",
                  pending.length,
                )}
              </strong>
              <h2 tabIndex={-1}>{tr(current.title)}</h2>
              <p>{tr(events.cards[current.type].body)}</p>
              {hint}
              <ResponseOptions card={current} />
            </section>
          )}
          {[...kinds].map((kind) => (
            <MuteMessage key={kind} kind={kind} />
          ))}
          {current && (
            <p className="muteHint">
              {tr(
                "Muted emergencies automatically use “{0}”. This costs no money but slightly lowers your reputation.",
                tr(response.options[response.default]),
              )}
            </p>
          )}
          {!current && (
            <div className="paperActions">
              {regulator?.solvency && onSolvency && !g.ending && !warning && (
                <button
                  onClick={() => {
                    dismissPaper(true);
                    onSolvency();
                  }}
                >
                  {tr("Review solvency")}
                </button>
              )}
              {(rumour || regulator?.audit || regulator?.intervention) &&
                !g.ending && (
                  <button onClick={reviewCompliance}>
                    {tr("Review compliance")}
                  </button>
                )}
              {closeButtons}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
