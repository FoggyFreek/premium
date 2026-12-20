import { numberLocale } from "../../lib/i18n";
import { useState } from "react";
import { Clock, ChevronUp, ChevronDown } from "lucide-react";
import { events, type Card } from "../../engine/model";
import { MuteMessage } from "../../components/EventMessages";
import { useMutedMessages } from "../../stores/messages";
import { dispatch, reviewing, reviewRequest, useGame } from "../../stores/game";
import { money, grouped } from "../../lib/format";
import { hazardLines } from "../../engine/localRisk";
import { translator } from "../../lib/i18n";

const tr = translator("news");

export function ResponseOptions({ card }: { card: Card }) {
  const g = useGame();
  const spec = events.cards[card.type];
  const [remember, setRemember] = useState(false);
  const muted = useMutedMessages().has("request:" + card.type);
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
      {!spec.emergency && !muted && (
        <label className="rememberResponse">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          {tr("Repeat my choice each time, including any cost")}
        </label>
      )}
      {event && (
        <>
          <strong>
            {exposed?.toLocaleString(numberLocale())} {tr("policies exposed ·")}{" "}
            {g.queue.length} {tr("claims in queue")}
          </strong>
          {incident && (
            <p>
              {grouped(incident.claims)} {tr("claims filed together ·")}{" "}
              {money(incident.gross)}{" "}
              {tr("gross. Event XL groups them under one retention.")}
            </p>
          )}
          {event.end > g.day + 1 && (
            <button
              onClick={() => dispatch({ kind: "reinforce", id: card.id })}
            >
              {tr("Add a handler · +")}
              {g.p.capacity} {tr("cases/day for")} {event.end - g.day - 1}{" "}
              {tr("days")}
              <small>
                {tr("Cost")} {money(g.p.responseCost * spec.impact, true)}
              </small>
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
              dispatch({
                kind: "respond",
                id: card.id,
                choice,
                remember: remember && !muted,
              })
            }
          >
            {tr(label)}
            <small>
              {tr(
                !spec.emergency && choice === spec.default
                  ? "Default"
                  : cost === 0
                    ? "No cost"
                    : (cost > 0 ? "Cost " : "Earn ") +
                      money(Math.abs(cost), true),
              )}
            </small>
          </button>
        );
      })}
      {!spec.emergency && !remember && (
        <MuteMessage kind={"request:" + card.type} />
      )}
      {muted && (
        <p>
          {tr(
            "Future requests will use the default response when time runs out.",
          )}
        </p>
      )}
    </div>
  );
}

export function StandingResponses() {
  const g = useGame();
  const saved = Object.entries(g.standing);
  if (!saved.length) return null;
  return (
    <section className="standingResponses">
      <h3>{tr("Routine decisions")}</h3>
      {saved.map(([type, instruction]) => {
        const spec = events.cards[+type];
        const cost =
          events.choices[instruction.choice].cost *
          g.p.responseCost *
          spec.impact;
        return (
          <div key={type}>
            <div>
              <strong>{tr(spec.title)}</strong>
              <p>
                {tr(spec.options[instruction.choice])} ·{" "}
                {tr(
                  cost === 0
                    ? "No cost"
                    : (cost > 0 ? "Pay " : "Earn ") +
                        money(Math.abs(cost)) +
                        " each time",
                )}{" "}
                {tr("· Repeated")} {instruction.uses}×
              </p>
            </div>
            <button
              className="secondary"
              onClick={() => dispatch({ kind: "forgetResponse", type: +type })}
            >
              {tr("Ask next time")}
            </button>
          </div>
        );
      })}
    </section>
  );
}

export function RoutineDecision({
  card,
  pending = 1,
}: {
  card: Card;
  pending?: number;
}) {
  const g = useGame();
  const open = reviewing === card.id;
  const days = card.due - g.day;
  return (
    <div className="routineRequest">
      <button
        aria-expanded={open}
        aria-label={tr(
          days === 1
            ? "{0}, {1} day left, {2} pending"
            : "{0}, {1} days left, {2} pending",
          tr(card.title),
          days,
          pending,
        )}
        title={tr(card.title)}
        onClick={() => reviewRequest(card.id)}
      >
        <Clock size={15} />
        <span>{tr(card.title)}</span>
        {days}
        {tr("d")}
        {open ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
      </button>
      {open && (
        <div className="decisions">
          <strong className="amber">
            {tr("Time paused ·")} {days}{" "}
            {tr(days === 1 ? "day left" : "days left")}
          </strong>
          <h2>{tr(card.title)}</h2>
          <p>{tr(events.cards[card.type].body)}</p>
          <ResponseOptions card={card} />
        </div>
      )}
    </div>
  );
}
