import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Minus,
  Plus,
  X,
  type LucideIcon,
} from "lucide-react";
import { Help } from "../../components/Help";
import { developmentPreview } from "../../engine/review";
import { dispatch } from "../../stores/game";
import { date, money } from "../../lib/format";
import type { Game } from "../../engine/model";
import {
  cyberOutage,
  daysLeft,
  developmentBlock,
  developmentSchedule,
  ictTeam,
  projectById,
  satisfaction,
  setbackWeeks,
  safeSprintCapacity,
  sprintLimits,
  sprintTarget,
  sprintWorkload,
  successChance,
  validBacklog,
  weeksPerDay,
} from "../../engine/systems";
import { name, duration, percent } from "./labels";

type Props = {
  g: Game;
  pick: (id: string) => void;
  update: (ids: string[]) => void;
};

function Control({
  icon: Icon,
  label,
  action,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={action}
    >
      <Icon size={15} />
    </button>
  );
}

function SprintControls({ g }: { g: Game }) {
  const team = g.teams[ictTeam];
  const safe = safeSprintCapacity(g);
  const load = sprintWorkload(g);
  const { min, max } = sprintLimits;
  const set = (value: number) => dispatch({ kind: "sprintCapacity", value });
  return (
    <div className="rdSprint">
      <div className="rdPace">
        <label htmlFor="sprint-capacity">Sprint capacity</label>
        <Help label="sprint capacity" descriptionId="sprint-help">
          Above 100% the team works overtime. The teal marker targets{" "}
          {percent(sprintTarget(g))} workload. Click Safe to apply it once. Your
          pace carries over to the next project. Payroll stays the same.
        </Help>
        <div className="rdRange">
          <input
            id="sprint-capacity"
            type="range"
            min={min}
            max={max}
            value={g.rd.sprintCapacity}
            aria-valuetext={g.rd.sprintCapacity + "%"}
            aria-describedby="sprint-help"
            onChange={(e) => set(+e.target.value)}
          />
          {safe !== null && (
            <div className="rdMarker" aria-hidden="true">
              <i style={{ left: ((safe - min) / (max - min)) * 100 + "%" }} />
            </div>
          )}
        </div>
        <b className="amber">{g.rd.sprintCapacity}%</b>
      </div>
      <button
        className="rdSafe"
        disabled={safe === null}
        onClick={() => safe !== null && set(safe)}
      >
        Safe {safe !== null ? safe + "%" : "—"}
      </button>
      <div className="rdSprintStats">
        <span>
          Sprint load{" "}
          <b className={load > g.p.load ? "bad" : ""}>
            {team.count ? percent(load) : "—"}
          </b>
          <Help label="sprint load">
            Projected workload during a sprint. Above {percent(g.p.load)},
            developers are more likely to resign. After {g.p.weeks} weeks of
            overload, sick leave rises at weekly checks. Reduce capacity to let
            the team recover.
          </Help>
        </span>
        <span>
          Sick leave <b>{team.count ? percent(team.sick) : "—"}</b>
        </span>
      </div>
    </div>
  );
}

function Active({ g, pick }: Pick<Props, "g" | "pick">) {
  const { active, backlog } = g.rd,
    block = developmentBlock(g);
  const next = projectById(backlog[0]);
  const outage = cyberOutage(g);
  const message = outage
    ? "Development resumes " + date(outage.end) + "."
    : !g.teams[ictTeam].count
      ? "Hire a developer to continue. Progress and queue order are saved."
      : block === "cash"
        ? money(next!.cost - g.cash) +
          " short. Move another project up or wait for cash. Routine maintenance continues."
        : "";
  if (!active)
    return (
      <div className="rdNow">
        <small className={message ? "amber" : "good"}>
          {message ? "Waiting" : next ? "Ready to start" : "Maintenance"}
        </small>
        <h2>{next ? name(next.id) : "Routine maintenance"}</h2>
        <p>
          {message ||
            (next
              ? money(next.cost) + " will be charged on the next working day."
              : "The team reduces the highest technical debt first. Choose a maintenance sprint below to target one system.")}
        </p>
      </div>
    );
  const x = projectById(active.id)!;
  const days = developmentSchedule(g)[0].days;
  const progress = active.delay
    ? 1 - active.delay / (7 * setbackWeeks(x))
    : active.work / active.effort;
  return (
    <div className="rdNow">
      <div className="rdBetween">
        <small className={message || active.delay ? "amber" : "good"}>
          {message
            ? "Work on hold"
            : active.delay
              ? "Failed check · rework"
              : "In development"}
        </small>
        <span>{money(x.cost, true)} paid</span>
      </div>
      <button className="rdActiveName" onClick={() => pick(x.id)}>
        <h2>{name(x.id)}</h2>
      </button>
      <div className="rdBetween">
        <b>
          {Number.isFinite(days) ? duration(days) + " left" : "Progress saved"}
        </b>
        <span>{Number.isFinite(days) && date(g.day + days)}</span>
      </div>
      <div
        className="rdTrack"
        role="progressbar"
        aria-label={active.delay ? "Rework progress" : "Development progress"}
        aria-valuenow={Math.round(100 * progress)}
      >
        <div style={{ width: percent(progress) }} />
      </div>
      {message && <p className="amber">{message}</p>}
      {active.delay ? (
        <p className="amber">
          +{setbackWeeks(x)} wk setback · No additional fee
        </p>
      ) : (
        <p>
          {percent(progress)} complete
          {!message && " · " + percent(successChance(g, x, 1)) + " on time"}
        </p>
      )}
    </div>
  );
}

function move(ids: string[], from: number, to: number) {
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

function Queue({ g, pick, update }: Props) {
  const ids = g.rd.backlog;
  const [drag, setDrag] = useState<{
    ids: string[];
    from: number;
    to: number;
  }>();
  // A tick can start the head during a drag. Discard a stale gesture.
  const moving = drag?.ids === ids ? drag : undefined;
  const rows = developmentSchedule(g).slice(g.rd.active ? 1 : 0);
  const held = developmentBlock(g) === "cash";
  const { price } = developmentPreview(g, ids);
  return (
    <div className="rdNext">
      <div className="rdRow rdCaptions">
        <small>Backlog ({ids.length})</small>
        <small>Work time</small>
        <small>Delivery</small>
        <small>Start fee</small>
        <small>Edit</small>
      </div>
      <div className="rdPending" aria-label="Development backlog" role="list">
        {!rows.length && (
          <p>
            Choose a project or sprint below. Work starts automatically when the
            team is free.
          </p>
        )}
        {rows.map(({ id, duration: time, days }, i) => {
          const x = projectById(id)!,
            title = name(id);
          const up = move(ids, i, i - 1),
            down = move(ids, i, i + 1);
          const needs = ids.find((key) =>
            projectById(key)!.requires.includes(id),
          );
          const hint = needs ? "Remove " + name(needs) + " first" : "";
          const target = moving && moving.to === i && moving.from !== i;
          const allowed = target && validBacklog(g, move(ids, moving.from, i));
          return (
            <div
              key={id}
              role="listitem"
              draggable
              className={
                "rdRow s" + x.system + (moving?.from === i ? " dragging" : "")
              }
              data-drop={
                target
                  ? allowed
                    ? moving.from < i
                      ? "below"
                      : "above"
                    : "blocked"
                  : undefined
              }
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", id);
                setDrag({ ids, from: i, to: i });
              }}
              onDragOver={(e) => {
                if (!moving) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = validBacklog(
                  g,
                  move(ids, moving.from, i),
                )
                  ? "move"
                  : "none";
                if (moving.to !== i) setDrag({ ...moving, to: i });
              }}
              onDragEnd={() => setDrag(undefined)}
              onDrop={(e) => {
                e.preventDefault();
                if (moving && ids === g.rd.backlog && moving.from !== i) {
                  const next = move(ids, moving.from, i);
                  if (validBacklog(g, next)) update(next);
                }
                setDrag(undefined);
              }}
            >
              <button
                className="rdRowName"
                title={"Drag to reorder · " + title}
                onClick={() => pick(id)}
              >
                <GripVertical size={15} />
                <em>{i + 1}</em>
                <i />
                {title}
              </button>
              <span>{duration(time)}</span>
              <b
                title={
                  Number.isFinite(days) && !held
                    ? date(g.day + days)
                    : undefined
                }
              >
                {held ? "On hold" : duration(days)}
              </b>
              <span className={!i && held ? "amber" : ""}>
                {money(x.cost, true)}
              </span>
              <div className="rdEdits">
                <Control
                  icon={ArrowUp}
                  label={"Move " + title + " up"}
                  disabled={!i || !validBacklog(g, up)}
                  action={() => update(up)}
                />
                <Control
                  icon={ArrowDown}
                  label={"Move " + title + " down"}
                  disabled={i === ids.length - 1 || !validBacklog(g, down)}
                  action={() => update(down)}
                />
                <Control
                  icon={X}
                  label={hint || "Remove " + title}
                  disabled={!!needs}
                  action={() => update(ids.filter((key) => key !== id))}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="rdBetween rdQueueNote">
        {moving && !validBacklog(g, move(ids, moving.from, moving.to)) ? (
          <b className="amber">Keep prerequisites before dependent projects.</b>
        ) : (
          <span>Delivery from today · Fees charged at start</span>
        )}
        <b className={price > g.cash ? "amber" : ""}>
          Future fees · {money(price)}
        </b>
      </div>
    </div>
  );
}

export function Plan(props: Props) {
  const { g, pick } = props,
    team = g.teams[ictTeam],
    rd = g.rd;
  const last = rd.history[0];
  return (
    <>
      <section className="box rdPlan">
        <div className="rdPlanHead">
          <div>
            <h3>
              Development backlog
              <Help label="development backlog">
                Projects start automatically. Drag waiting projects to reorder
                them or use the arrows. Keep prerequisites first. Estimates
                assume today's capacity, sufficient cash and no new setbacks.
              </Help>
            </h3>
          </div>
          <div className="rdTeam">
            <small>Developers</small>
            <div className="count">
              <Control
                icon={Minus}
                label="Remove a developer"
                disabled={!team.count}
                action={() =>
                  dispatch({ kind: "staff", team: ictTeam, delta: -1 })
                }
              />
              {team.count}
              <Control
                icon={Plus}
                label="Hire a developer"
                action={() =>
                  dispatch({ kind: "staff", team: ictTeam, delta: 1 })
                }
              />
            </div>
          </div>
          <div>
            <small>Skill</small>
            <strong>{team.count ? team.skill.toFixed(1) : "—"}</strong>
          </div>
          <div
            title={
              "Effective developer-weeks per week · Staff satisfaction " +
              Math.round(satisfaction(g))
            }
          >
            <small>Velocity</small>
            <strong>
              {(cyberOutage(g) ? 0 : 7 * weeksPerDay(g)).toFixed(2)}{" "}
              <em>dev-wk / wk</em>
            </strong>
          </div>
          <div title="Current weekly pay includes training until the team reaches skill 5">
            <small>Team payroll</small>
            <strong>
              {money(developmentPreview(g, []).payroll)} <em>/ wk</em>
            </strong>
          </div>
        </div>
        {!rd.plan && <SprintControls g={g} />}
        {rd.plan ? (
          <div className="rdLegacy">
            <b>Existing quarter · Already paid</b>
            <p>
              {rd.plan.projects.map(name).join(", ") || "Maintenance"}. The
              backlog opens after this quarter ({daysLeft(g) + 1} days).
            </p>
          </div>
        ) : (
          <div className="rdBoard">
            <Active g={g} pick={pick} />
            <Queue {...props} />
          </div>
        )}
      </section>
      {last && (
        <div className="rdResults">
          <span>{date(last.day)}</span>
          <button
            onClick={() => pick(last.id)}
            className={last.delay ? "amber" : "good"}
          >
            {name(last.id)}{" "}
            {last.delay ? "set back " + last.delay + " wk" : "delivered"}
          </button>
        </div>
      )}
    </>
  );
}
