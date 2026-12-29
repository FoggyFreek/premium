import { useState } from "react";
import { Clock, ChevronUp, ChevronDown, Repeat2 } from "lucide-react";
import { events, type Active, type Card, type Game } from "../../engine/model";
import { MuteMessage } from "../../components/EventMessages";
import { Help } from "../../components/Help";
import { Metrics } from "../../components/Metrics";
import { activeDisaster, useMutedMessages } from "../../stores/messages";
import { dispatch, reviewing, reviewRequest, useGame } from "../../stores/game";
import { money, grouped } from "../../lib/format";
import { hazardLines } from "../../engine/localRisk";
import { translator } from "../../lib/i18n";

const tr = translator("news");

function exposedPolicies(g: Game, event: Active) {
  const lines = hazardLines(event.kind);
  const sites = new Set(event.sites);
  return g.book.reduce((n, id) => {
    const a = g.agents[id];
    return n + (lines.includes(a.line) && sites.has(a.site) ? a.count : 0);
  }, 0);
}

function DisasterImpact({
  g,
  card,
  exposed,
}: {
  g: Game;
  card: Card;
  exposed: number;
}) {
  const { hazard, day } = card;
  if (hazard === undefined) return null;
  const impact = [g.impact.current, ...g.impact.history].find(
    (period) => period.hazards[hazard],
  )?.hazards[hazard];
  // Claims stay with the treaty in force when the event started.
  const treaty = g.reinsurance.years[Math.floor((day - 1) / 365)];
  return (
    <>
      <Metrics
        items={[
          [tr("Exposed policies"), grouped(exposed)],
          [tr("Claims in queue"), grouped(g.queue.length)],
          [tr("Claims reported"), grouped(impact?.claims ?? 0)],
          [tr("Gross claims"), money(impact?.gross ?? 0)],
        ]}
      />
      {treaty && (
        <Metrics
          items={[
            !!treaty.xl && [
              tr("Event XL retention"),
              <>
                {money(treaty.xlRetention)}
                <Help label={tr("Event XL retention")}>
                  {tr(
                    "All covered claims from this event share one retention.",
                  )}
                </Help>
              </>,
            ],
            !!treaty.stop && [
              tr("Stop-loss retention"),
              <>
                {money(treaty.stopRetention)}
                <Help label={tr("Stop-loss retention")}>
                  {tr(
                    "Stop-loss applies to covered losses above the annual retention.",
                  )}
                </Help>
              </>,
            ],
          ]}
        />
      )}
    </>
  );
}

export function ResponseOptions({ card }: { card: Card }) {
  const g = useGame();
  const spec = events.cards[card.type];
  const [remember, setRemember] = useState(false);
  const muted = useMutedMessages().has("request:" + card.type);
  const event = activeDisaster(g, card);
  const exposed = event && exposedPolicies(g, event);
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
      {event && exposed !== undefined && (
        <>
          <DisasterImpact g={g} card={card} exposed={exposed} />
          {event.end > g.day + 1 && (
            <button
              disabled={exposed === 0}
              onClick={() => dispatch({ kind: "reinforce", id: card.id })}
            >
              {tr("Add a handler")}
              <span>
                {tr(
                  "+{0} cases/day for {1}d",
                  g.p.capacity,
                  event.end - g.day - 1,
                )}
              </span>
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
            disabled={exposed === 0 && choice !== spec.default}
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
  return (
    <details>
      <summary>
        <Repeat2 size={19} />
        {tr("Routine decisions")}
        <em>{saved.length || tr("None")}</em>
        <ChevronDown size={17} />
      </summary>
      <div className="standingResponses">
        {!saved.length && (
          <p>
            {tr(
              "Choose to repeat a response when a routine request arrives. You can stop repeating it here.",
            )}
          </p>
        )}
        {saved.map(([type, instruction]) => {
          const spec = events.cards[+type];
          const cost =
            events.choices[instruction.choice].cost *
            g.p.responseCost *
            spec.impact;
          return (
            <div key={type}>
              <div id={`response-${type}`}>
                <strong>{tr(spec.title)}</strong>
                <p>
                  {tr(spec.options[instruction.choice])} ·{" "}
                  {cost === 0
                    ? tr("No cost")
                    : tr(
                        cost > 0 ? "Pay {0} each time" : "Earn {0} each time",
                        money(Math.abs(cost)),
                      )}{" "}
                  ·{" "}
                  <span>{tr("Repeated {0}×", grouped(instruction.uses))}</span>
                </p>
              </div>
              <button
                className="secondary"
                aria-describedby={`response-${type}`}
                disabled={!!g.ending}
                onClick={() =>
                  dispatch({ kind: "forgetResponse", type: +type })
                }
              >
                {tr("Ask next time")}
              </button>
            </div>
          );
        })}
      </div>
    </details>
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
