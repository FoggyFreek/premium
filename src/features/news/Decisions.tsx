import { useState } from "react";
import { Clock, ChevronUp, ChevronDown } from "lucide-react";
import { events, type Card } from "../../engine/model";
import { dispatch, reviewing, reviewRequest, useGame } from "../../stores/game";
import { money } from "../../lib/format";
import { hazardLines } from "../../engine/localRisk";

export function ResponseOptions({ card }: { card: Card }) {
  const g = useGame();
  const spec = events.cards[card.type];
  const [remember, setRemember] = useState(false);
  const event =
    card.hazard === undefined
      ? undefined
      : g.active.find((e) => e.hazard === card.hazard);
  const lines = event ? hazardLines(event.kind) : [];
  const incident =
    event?.incident && event.hazard !== undefined
      ? [g.impact.current, ...g.impact.history].find(
          (period) => period.hazards[event.hazard!] !== undefined,
        )?.hazards[event.hazard]
      : undefined;
  const exposed =
    event &&
    g.book.reduce((n, id) => {
      const a = g.agents[id];
      return (
        n +
        (lines.includes(a.line) && event.sites?.includes(a.site) ? a.count : 0)
      );
    }, 0);
  return (
    <div className="responseOptions">
      {!spec.emergency && (
        <label className="rememberResponse">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          Repeat my choice each time, including any cost
        </label>
      )}
      {event && (
        <>
          <strong>
            {exposed?.toLocaleString()} policies exposed · {g.queue.length}{" "}
            claims in queue
          </strong>
          {incident && (
            <p>
              {incident.claims.toLocaleString()} claims filed together ·{" "}
              {money(incident.gross)} gross. Event XL groups them under one
              retention.
            </p>
          )}
          {event.end > g.day + 1 && (
            <button
              onClick={() => dispatch({ kind: "reinforce", id: card.id })}
            >
              Add a handler · +{g.p.capacity} cases/day for{" "}
              {event.end - g.day - 1} days
              <small>Cost {money(g.p.responseCost * spec.impact, true)}</small>
            </button>
          )}
        </>
      )}
      {spec.options.map((label, choice) => {
        const cost =
          events.choices[choice].cost * g.p.responseCost * spec.impact;
        return (
          <button
            key={choice}
            onClick={() =>
              dispatch({ kind: "respond", id: card.id, choice, remember })
            }
          >
            {label}
            <small>
              {!spec.emergency && choice === spec.default
                ? "Default"
                : cost === 0
                  ? "No cost"
                  : (cost > 0 ? "Cost " : "Earn ") +
                    money(Math.abs(cost), true)}
            </small>
          </button>
        );
      })}
    </div>
  );
}

export function StandingResponses() {
  const g = useGame();
  const saved = Object.entries(g.standing);
  if (!saved.length) return null;
  return (
    <section className="standingResponses">
      <h3>Routine decisions</h3>
      {saved.map(([type, instruction]) => {
        const spec = events.cards[+type];
        const cost =
          events.choices[instruction.choice].cost *
          g.p.responseCost *
          spec.impact;
        return (
          <div key={type}>
            <div>
              <strong>{spec.title}</strong>
              <p>
                {spec.options[instruction.choice]} ·{" "}
                {cost === 0
                  ? "No cost"
                  : (cost > 0 ? "Pay " : "Earn ") +
                    money(Math.abs(cost)) +
                    " each time"}{" "}
                · Repeated {instruction.uses}×
              </p>
            </div>
            <button
              className="secondary"
              onClick={() => dispatch({ kind: "forgetResponse", type: +type })}
            >
              Ask next time
            </button>
          </div>
        );
      })}
    </section>
  );
}

export function RoutineDecision({ card }: { card: Card }) {
  const g = useGame();
  const open = reviewing === card.id;
  const days = card.due - g.day;
  return (
    <div className="routineRequest">
      <button
        aria-expanded={open}
        aria-label={
          card.title +
          ", " +
          days +
          " days left, " +
          g.cards.length +
          " pending"
        }
        title={card.title}
        onClick={() => reviewRequest(card.id)}
      >
        <Clock size={15} />
        <span>{card.title}</span>
        {days}d{open ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
      </button>
      {open && (
        <div className="decisions">
          <strong className="amber">Time paused · {days} days left</strong>
          <h2>{card.title}</h2>
          <p>{events.cards[card.type].body}</p>
          <ResponseOptions card={card} />
        </div>
      )}
    </div>
  );
}
