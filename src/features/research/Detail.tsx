import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, Clock3, Hammer, LockKeyhole, Plus, Wrench } from "lucide-react";
import { money, date } from "../../lib/format";
import type { Game } from "../../engine/model";
import { developmentPreview } from "../../engine/review";
import {
  chain,
  developmentSchedule,
  discoveriesNeeded,
  gains,
  isSprint,
  projects,
  projectById,
  successChance,
  systems,
  setbackWeeks,
  validBacklog,
  weeksOf,
  type Project,
} from "../../engine/systems";
import { name, duration, percent, weeks } from "./labels";
import { translator } from "../../lib/i18n";

const tr = translator("research");

export type TreeProps = {
  g: Game;
  preview?: string;
  show: (id?: string) => void;
  update: (ids: string[]) => void;
};

type CardProps = TreeProps & {
  x: Project;
  wanted?: boolean;
  style?: CSSProperties;
};

// Prefer space directly above or below the card. In a sparse tree, aligning
// with either edge can keep the neighbouring branches visible too.
function placePreview(card: HTMLElement, bubble: HTMLElement) {
  const r = card.getBoundingClientRect();
  const width = bubble.offsetWidth,
    height = bubble.offsetHeight;
  const maxX = window.innerWidth - width - 8;
  const maxY = window.innerHeight - height - 8;
  const above = r.top - height - 8,
    below = r.bottom + 8;
  const middle = Math.max(8, Math.min(maxY, r.top + (r.height - height) / 2));
  const others = Array.from(
    card.closest(".rdLane")!.querySelectorAll(".rdNode"),
  )
    .filter((node) => node !== card)
    .map((node) => node.getBoundingClientRect());
  const candidates = [above, below].flatMap((top) =>
    [r.left + (r.width - width) / 2, r.left, r.right - width].map((left) => ({
      top,
      left: Math.max(8, Math.min(maxX, left)),
    })),
  );
  candidates.push(
    { left: r.right + 8, top: middle },
    { left: r.left - width - 8, top: middle },
  );
  const fits = candidates.filter(
    (p) => p.left >= 8 && p.left <= maxX && p.top >= 8 && p.top <= maxY,
  );
  const clear = fits.find(({ left, top }) =>
    others.every(
      (rect) =>
        rect.right <= left ||
        rect.left >= left + width ||
        rect.bottom <= top ||
        rect.top >= top + height,
    ),
  );
  const position = clear ?? fits[0] ?? { left: 8, top: 8 };
  bubble.style.left = position.left + "px";
  bubble.style.top = position.top + "px";
}

export function ProjectCard({
  g,
  x,
  preview,
  show,
  update,
  wanted,
  style,
}: CardProps) {
  const { rd } = g;
  const { id } = x;
  const sprint = isSprint(id);
  const done = rd.done[id] !== undefined;
  const active = rd.active?.id === id;
  const index = rd.backlog.indexOf(id);
  const next = [...rd.backlog, id];
  const canAdd = validBacklog(g, next);
  const locked = !done && !active && index < 0 && !canAdd;
  const researchLocked = discoveriesNeeded(g, x) > 0;
  const missing = x.requires.filter(
    (key) =>
      rd.done[key] === undefined &&
      rd.active?.id !== key &&
      !rd.backlog.includes(key),
  );
  // Include earlier effort upgrades in estimates, even for locked cards.
  // Only the single selected project can be appended by the button.
  const forecast = locked
    ? [...rd.backlog, ...chain(g, id)]
    : canAdd
      ? next
      : rd.backlog;
  const row = !done
    ? developmentSchedule(g, forecast).find((r) => r.id === id)
    : undefined;
  const time =
    row && Number.isFinite(row.duration)
      ? duration(row.duration) + (active ? " left" : "")
      : weeks(weeksOf(g, x)) + " dev-wk";
  const open = preview === id;
  const [expanded, setExpanded] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const description = open ? "benefits-" + id : undefined;
  useLayoutEffect(() => {
    if (!open) {
      setExpanded(false);
      return;
    }
    const card = anchor.current!,
      bubble = tip.current!;
    const position = () => placePreview(card, bubble);
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        show();
      }
    }
    position();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    document.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
      document.removeEventListener("keydown", dismiss);
    };
  }, [open, show, index, active, done, expanded, missing.length]);

  const status = done
    ? "Delivered"
    : active
      ? "In development"
      : index >= 0
        ? tr("Queued · #{0}", index + 1)
        : researchLocked
          ? tr("Discoveries {0}/{1}", g.insights, x.insights!)
          : tr("Needs {0}", missing.length);
  const add = () => {
    show();
    update(next);
  };
  return (
    <div
      ref={anchor}
      role="group"
      aria-label={tr(name(id))}
      className={
        sprint
          ? "rdMaintenance"
          : "rdNode" +
            (done ? " done" : locked ? " shut" : "") +
            (active || index >= 0 ? " active" : "") +
            (open ? " picked" : "") +
            (wanted ? " wanted" : "")
      }
      style={style}
      onMouseEnter={() => show(id)}
      onMouseLeave={() => open && show()}
      onFocus={() => show(id)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show();
      }}
    >
      {sprint ? (
        <button
          id={"project-" + id}
          type="button"
          className="secondary small"
          aria-label={tr(
            (canAdd ? "Add maintenance sprint · " : status + " · ") +
              systems[x.system].name,
          )}
          aria-describedby={description}
          aria-disabled={!canAdd}
          onClick={() => canAdd && add()}
        >
          <Wrench size={13} /> {tr("Maintenance sprint")}{" "}
          {canAdd ? <Plus size={14} /> : <Check size={14} />}
        </button>
      ) : (
        <>
          <button
            id={"project-" + id}
            type="button"
            className="rdProject"
            aria-expanded={open && expanded}
            aria-describedby={description}
            onClick={() => {
              show(id);
              setExpanded(!expanded);
            }}
          >
            <b>{tr(x.name)}</b>
            {!done && (
              <em>
                <Clock3 size={12} />
                {tr(time)} · {money(x.cost, true)}
              </em>
            )}
          </button>
          {canAdd ? (
            <button
              type="button"
              className="rdAdd"
              aria-label={tr("Add to backlog · {0}", tr(x.name))}
              aria-describedby={description}
              onClick={add}
            >
              <Plus size={14} /> {tr("Add to backlog")}
            </button>
          ) : (
            <span className="rdStatus">
              {done ? (
                <Check size={14} />
              ) : locked ? (
                <LockKeyhole size={12} />
              ) : active ? (
                <Hammer size={13} />
              ) : null}
              {tr(status)}
            </span>
          )}
        </>
      )}
      {open &&
        createPortal(
          <div
            className="gameTip rdDetail"
            id={description}
            role="tooltip"
            ref={tip}
          >
            <h3>{tr(x.name)}</h3>
            <Benefits g={g} x={x} />
            {researchLocked && (
              <p className="amber">
                {tr(
                  "Complete studies that unlock new measures in the Data room. You have made {0} of {1} discoveries.",
                  g.insights,
                  x.insights!,
                )}
              </p>
            )}
            {missing.length > 0 && (
              <p className="amber">
                {tr("Queue first ·")}{" "}
                {missing.map((id) => tr(name(id))).join(", ")}
              </p>
            )}
            {expanded || sprint ? (
              <Detail g={g} x={x} row={row} canAdd={canAdd} locked={locked} />
            ) : (
              <p className="rdHint">{tr("Select the title for details")}</p>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

function Benefits({ g, x }: { g: Game; x: Project }) {
  const effects = gains(g, x);
  return (
    <ul>
      {effects.slice(0, -2).map((text) => (
        <li key={text}>{tr(text)}</li>
      ))}
      <li>
        {effects
          .slice(-2)
          .map((text) => tr(text))
          .join(" · ")}
      </li>
    </ul>
  );
}

function Detail({
  g,
  x,
  row,
  canAdd,
  locked,
}: {
  g: Game;
  x: Project;
  row?: ReturnType<typeof developmentSchedule>[number];
  canAdd: boolean;
  locked: boolean;
}) {
  const { rd } = g;
  const { id } = x;
  const active = rd.active?.id === id;
  const unlocks = projects.filter(
    (p) => p.requires.includes(id) && !discoveriesNeeded(g, p),
  );
  const impact = developmentPreview(g, [id]);
  const next = rd.backlog[0] ?? (canAdd ? id : undefined);
  const margin = next ? developmentPreview(g, [next]).margin : 0;
  const debt = Math.round(rd.systems[x.system].debt);
  return (
    <>
      <p>{tr(x.info)}</p>
      {isSprint(id) && (
        <p>
          {tr("Debt today")} {debt} → {Math.max(0, debt - x.debt!)}{" "}
          {tr("· Repeatable")}
        </p>
      )}
      {rd.done[id] !== undefined ? (
        <p className="good">
          {tr("Delivered")} {date(rd.done[id])}
        </p>
      ) : (
        <>
          <dl>
            <dt>{tr(active ? "Time left" : "Work time")}</dt>
            <dd>
              {tr(
                row && Number.isFinite(row.duration)
                  ? duration(row.duration)
                  : "Hire developers",
              )}
            </dd>
            {!locked && row && (
              <>
                <dt>{tr("Delivery from today")}</dt>
                <dd>
                  {tr(
                    !rd.active && next && projectById(next)!.cost > g.cash
                      ? "On hold"
                      : duration(row.days),
                  )}
                </dd>
              </>
            )}
            <dt>{tr(active ? "Paid at start" : "Start fee")}</dt>
            <dd>{money(x.cost)}</dd>
            {!isSprint(id) && (
              <>
                <dt>{tr("Annual upkeep")}</dt>
                <dd>{money(impact.upkeep)}</dd>
              </>
            )}
            <dt>{tr("On-time chance")}</dt>
            <dd>
              {tr(
                active && rd.active?.delay
                  ? "In rework"
                  : row && Number.isFinite(row.duration)
                    ? percent(successChance(g, x, 1))
                    : "—",
              )}
            </dd>
          </dl>
          <p>
            {tr("Failed check · +")}
            {setbackWeeks(x)} {tr("wk at no extra fee")}
          </p>
          {impact.capacityValue > 0 && (
            <p>
              {tr("Potential capacity +")}
              {money(impact.capacityValue)}
              {tr("/yr · Payroll unchanged")}
            </p>
          )}
          {canAdd &&
            developmentPreview(g, [...rd.backlog, id]).price > g.cash && (
              <p className="amber">{tr("Future fees exceed current cash.")}</p>
            )}
          {next && margin < 0 && (
            <p className="bad">
              {money(-margin)} {tr("below minimum solvency after")}{" "}
              {tr(name(next))} {tr("starts.")}
            </p>
          )}
        </>
      )}
      {!!unlocks.length && (
        <p>
          {tr("Unlocks ·")} {unlocks.map((p) => tr(p.name)).join(", ")}
        </p>
      )}
    </>
  );
}
