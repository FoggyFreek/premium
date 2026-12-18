import { useEffect, useRef } from "react";
import { date, money } from "../../lib/format";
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

function Opportunity({ id }: { id: number }) {
  const g = useGame();
  const offer = g.offers[id];
  const { name, product } = world.partners[id];
  const { contact, message } = brokerMessage(g, id);
  return (
    <>
      <div className="edition">
        <b>New opportunity</b>
        <time>{date(g.day)}</time>
      </div>
      <article>
        <h2 id="opportunity-title">{product}</h2>
        <p>“{message}”</p>
        <strong>
          {contact} · {name}
        </strong>
      </article>
      <p>
        {offer.policies.toLocaleString()} policies · {money(offer.premium)}{" "}
        opening premium
        <br />
        Available in Partners &amp; offers through{" "}
        {date(offer.arrives + Math.round(g.p.offerValid) - 1)}.
      </p>
      <div className="paperActions">
        <button onClick={() => closeOpportunity()}>Dismiss</button>
        <button onClick={() => closeOpportunity(true)}>View offer</button>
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
          <div id="paper-title">The Daily Paper</div>
          <div className="edition">
            <span>Valdoria</span>
            <b>Breaking news</b>
            <time>{date(g.day)}</time>
          </div>
          {g.rd.history
            .filter((item) => item.day === g.day && !item.delay)
            .map((item) => {
              const x = projectById(item.id)!;
              return (
                <article className="paperDelivery" key={item.id}>
                  <strong>R&D · {systems[x.system].name}</strong>
                  <h2>{x.name} delivered</h2>
                  <ul>
                    {item.effects.map((effect) => (
                      <li key={effect}>{effect}</li>
                    ))}
                  </ul>
                  {!!item.unlocked.length && (
                    <p>
                      <b>New projects unlocked</b>
                      <br />
                      {item.unlocked.join(" · ")}
                    </p>
                  )}
                  <div className="paperGain">
                    {g.rd.backlog.length
                      ? "Next in line · " + projectById(g.rd.backlog[0])!.name
                      : "Backlog empty · Returning to routine maintenance"}
                  </div>
                </article>
              );
            })}
          {g.marketNews.headlines
            .filter((item) => item.day === g.day && item.article)
            .map((item, index) => (
              <article key={index}>
                <h2>{item.title}</h2>
                <details className="gameNotes">
                  <summary>Read story</summary>
                  <p>{item.article}</p>
                </details>
                <div className="quotes">
                  {item.moves &&
                    item.moves.split(" · ").map((move) => (
                      <span
                        key={move}
                        className={move.includes("+") ? "rise" : "fall"}
                      >
                        {move}
                      </span>
                    ))}
                </div>
                {item.gain !== 0 && (
                  <div className="paperGain">
                    Impact on your holdings{" "}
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
                Time paused · {pending.length} emergency{" "}
                {pending.length === 1 ? "response" : "responses"} required
              </strong>
              <h2>{current.title}</h2>
              <p>{events.cards[current.type].body}</p>
              <ResponseOptions card={current} />
            </section>
          ) : (
            <div className="paperActions">
              {speed > 0 && (
                <button onClick={() => dismissPaper(true)}>Stay paused</button>
              )}
              <button onClick={() => dismissPaper()}>
                {speed > 0 ? "Continue at " + speed + "×" : "Close edition"}
              </button>
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
