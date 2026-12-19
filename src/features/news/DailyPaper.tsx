import { carrierMottos, PartnerLogo } from "../../components/Carrier";
import { useEffect, useRef } from "react";
import { date, money, grouped } from "../../lib/format";
import {
  closeOpportunity,
  newsDue,
  opportunity,
  dismissPaper,
  emergencyCards,
  speed,
  useGame,
} from "../../stores/game";
import { ResponseOptions } from "./Decisions";
import { events, world } from "../../engine/model";
import { projectById, systems } from "../../engine/systems";
import { brokerMessage } from "./brokerMessages";
import { translator } from "../../lib/i18n";

const tr = translator("news");

function Opportunity({ id }: { id: number }) {
  const g = useGame();
  const offer = g.offers[id];
  const { name, product } = world.partners[id];
  const { contact, message } = brokerMessage(g, id);
  return (
    <>
      <div className="edition">
        <b>{tr("New opportunity")}</b>
        <time>{date(g.day)}</time>
      </div>
      <article>
        <h2 id="opportunity-title">{tr(product)}</h2>
        <p>“{tr(message)}”</p>
        <div className="offerSignature">
          {carrierMottos[name] && <PartnerLogo name={name} size={40} />}
          <div>
            <strong>
              {contact} · {name}
            </strong>
            {carrierMottos[name] && <em>{tr(carrierMottos[name])}</em>}
          </div>
        </div>
      </article>
      <p>
        {grouped(offer.policies)} {tr("policies ·")} {money(offer.premium)}{" "}
        {tr("opening premium")}
        <br />
        {tr("Available in Partners & offers through")}{" "}
        {date(offer.arrives + Math.round(g.p.offerValid) - 1)}.
      </p>
      <div className="paperActions">
        <button onClick={() => closeOpportunity()}>{tr("Dismiss")}</button>
        <button onClick={() => closeOpportunity(true)}>
          {tr("View offer")}
        </button>
      </div>
    </>
  );
}

export function DailyPaper() {
  const g = useGame();
  const pending = g.ending ? [] : emergencyCards(g);
  const current = pending[0];
  const showOffer = opportunity >= 0 && !newsDue(g);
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
      aria-labelledby={showOffer ? "opportunity-title" : "paper-title"}
      onCancel={(event) => {
        event.preventDefault();
        if (showOffer) closeOpportunity();
        else if (!current) dismissPaper();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (current && event.key === "Escape") event.preventDefault();
      }}
    >
      {showOffer ? (
        <Opportunity id={opportunity} />
      ) : (
        <>
          <div id="paper-title">{tr("The Daily Paper")}</div>
          <div className="edition">
            <span>{tr("Valdoria")}</span>
            <b>{tr("Breaking news")}</b>
            <time>{date(g.day)}</time>
          </div>
          {g.rd.history
            .filter((item) => item.day === g.day && !item.delay)
            .map((item) => {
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
          {g.marketNews.headlines
            .filter((item) => item.day === g.day && item.article)
            .map((item, index) => (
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
          {current ? (
            <section className="emergency" key={current.id} aria-live="polite">
              <strong>
                {tr("Time paused ·")}{" "}
                {tr(
                  pending.length === 1
                    ? "{0} emergency response required"
                    : "{0} emergency responses required",
                  pending.length,
                )}
              </strong>
              <h2>{tr(current.title)}</h2>
              <p>{tr(events.cards[current.type].body)}</p>
              <ResponseOptions card={current} />
            </section>
          ) : (
            <div className="paperActions">
              {speed > 0 && (
                <button onClick={() => dismissPaper(true)}>
                  {tr("Stay paused")}
                </button>
              )}
              <button onClick={() => dismissPaper()}>
                {speed > 0
                  ? tr("Continue at {0}×", speed)
                  : tr("Close edition")}
              </button>
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
