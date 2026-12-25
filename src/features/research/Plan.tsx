import { Metrics } from "../../components/Metrics";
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
import { date, money, decimal } from "../../lib/format";
import type { Game } from "../../engine/model";
import {
  cyberOutage,
  developmentBlock,
  developmentSchedule,
  helpCost,
  ictTeam,
  maintainedSystem,
  projectById,
  satisfaction,
  setbackWeeks,
  safeSprintCapacity,
  sprintLimits,
  sprintTarget,
  sprintWorkload,
  successChance,
  systems,
  validBacklog,
  weeksPerDay,
} from "../../engine/systems";
import { name, duration, percent } from "./labels";
import { translator } from "../../lib/i18n";

const tr = translator("research");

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
      aria-label={tr(label)}
      title={tr(label)}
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
        <label htmlFor="sprint-capacity">{tr("Sprint capacity")}</label>
        <Help label={tr("sprint capacity")} descriptionId="sprint-help">
          {tr("Above 100% the team works overtime. The teal marker targets")}{" "}
          {percent(sprintTarget(g))}{" "}
          {tr(
            "workload. Click Safe to apply it once. Your pace carries over to the next project. Payroll stays the same.",
          )}
        </Help>
        <div className="rdRange">
          <input
            id="sprint-capacity"
            type="range"
            min={min}
            max={max}
            value={g.rd.sprintCapacity}
            aria-valuetext={tr(g.rd.sprintCapacity + "%")}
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
        {tr("Safe")} {tr(safe !== null ? safe + "%" : "—")}
      </button>
      <div className="rdSprintStats">
        <span>
          {tr("Sprint load")}{" "}
          <b className={load > g.p.load ? "bad" : ""}>
            {team.count ? percent(load) : "—"}
          </b>
          <Help label={tr("sprint load")}>
            {tr(
              "Projected workload during a sprint. Above {0}, developers are more likely to resign. After {1} weeks of overload, sick leave rises at weekly checks. Reduce capacity to let the team recover.",
              percent(g.p.load),
              g.p.weeks,
            )}
          </Help>
        </span>
        <span>
          {tr("Sick leave")} <b>{team.count ? percent(team.sick) : "—"}</b>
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
    ? tr("Development resumes {0}.", date(outage.end - 1))
    : !g.teams[ictTeam].count
      ? "Hire a developer to continue. Progress and queue order are saved."
      : block === "cash"
        ? tr(
            "{0} short. Move another project up or wait for cash. Routine maintenance continues.",
            money(next!.cost - g.cash),
          )
        : "";
  // A project waiting for cash keeps its own heading.
  const maintained = next ? undefined : systems[maintainedSystem(g)];
  if (!active)
    return (
      <div className="rdNow">
        <small className={message ? "amber" : "good"}>
          {tr(message ? "Waiting" : next ? "Ready to start" : "Maintenance")}
        </small>
        <h2>
          {tr(next ? name(next.id) : "Routine maintenance")}
          {maintained && (
            <>
              {" · "}
              {tr(maintained.name)}
              <i className="rdSpinner" aria-hidden="true" />
            </>
          )}
        </h2>
        {next || message ? (
          <p>
            {tr(
              message ||
                tr(
                  "{0} will be charged on the next working day.",
                  money(next!.cost),
                ),
            )}
          </p>
        ) : null}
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
          {tr(
            message
              ? "Work on hold"
              : active.delay
                ? "Failed check · rework"
                : "In development",
          )}
        </small>
        <span>
          {money(x.cost, true)} {tr("paid")}
        </span>
      </div>
      <button className="rdActiveName" onClick={() => pick(x.id)}>
        <h2>{tr(name(x.id))}</h2>
      </button>
      <div className="rdBetween">
        <b>
          {tr(
            Number.isFinite(days) ? duration(days) + " left" : "Progress saved",
          )}
        </b>
        <span>{tr(Number.isFinite(days) && date(g.day + days))}</span>
      </div>
      <div
        className="rdTrack"
        role="progressbar"
        aria-label={tr(
          active.delay ? "Rework progress" : "Development progress",
        )}
        aria-valuenow={Math.round(100 * progress)}
      >
        <div style={{ width: percent(progress) }} />
      </div>
      {message && <p className="amber">{tr(message)}</p>}
      {active.delay ? (
        <p className="amber">
          +{setbackWeeks(x)} {tr("wk setback · No additional fee")}
        </p>
      ) : (
        <Metrics
          items={[
            [tr("Complete"), percent(progress)],
            !message && [tr("On time"), percent(successChance(g, x, 1))],
          ]}
        />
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
        <small>
          {tr("Backlog (")}
          {ids.length})
        </small>
        <small>{tr("Work time")}</small>
        <small>{tr("Delivery")}</small>
        <small>{tr("Start fee")}</small>
        <small>{tr("Edit")}</small>
      </div>
      <div
        className="rdPending"
        aria-label={tr("Development backlog")}
        role="list"
      >
        {!rows.length && <p>{tr("Choose a project below to start.")}</p>}
        {rows.map(({ id, duration: time, days }, i) => {
          const x = projectById(id)!,
            title = name(id);
          const up = move(ids, i, i - 1),
            down = move(ids, i, i + 1);
          const needs = ids.find((key) =>
            projectById(key)!.requires.includes(id),
          );
          const hint = needs ? tr("Remove {0} first", tr(name(needs))) : "";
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
                title={tr("Drag to reorder · {0}", tr(title))}
                onClick={() => pick(id)}
              >
                <GripVertical size={15} />
                <em>{i + 1}</em>
                <i />
                {tr(title)}
              </button>
              <span>{duration(time)}</span>
              <b
                title={
                  Number.isFinite(days) && !held
                    ? date(g.day + days)
                    : undefined
                }
              >
                {tr(held ? "On hold" : duration(days))}
              </b>
              <span className={!i && held ? "amber" : ""}>
                {money(x.cost, true)}
              </span>
              <div className="rdEdits">
                <Control
                  icon={ArrowUp}
                  label={tr("Move {0} up", tr(title))}
                  disabled={!i || !validBacklog(g, up)}
                  action={() => update(up)}
                />
                <Control
                  icon={ArrowDown}
                  label={tr("Move {0} down", tr(title))}
                  disabled={i === ids.length - 1 || !validBacklog(g, down)}
                  action={() => update(down)}
                />
                <Control
                  icon={X}
                  label={hint || tr("Remove {0}", tr(title))}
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
          <b className="amber">
            {tr("Keep prerequisites before dependent projects.")}
          </b>
        ) : (
          <span>{tr("Delivery from today · Fees charged at start")}</span>
        )}
        <b className={price > g.cash ? "amber" : ""}>
          {tr("Future fees ·")} {money(price)}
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
        <div className="rdPlanHead statRow">
          <div>
            <h3>
              {tr("Development backlog")}
              <Help label={tr("development backlog")}>
                {tr(
                  "Projects start automatically. Drag waiting projects to reorder them or use the arrows. Keep prerequisites first. Estimates assume today's capacity, sufficient cash and no new setbacks.",
                )}
              </Help>
            </h3>
          </div>
          <div className="rdTeam">
            <small>{tr("Developers")}</small>
            <div className="count">
              <Control
                icon={Minus}
                label={tr("Remove a developer")}
                disabled={!team.count}
                action={() =>
                  dispatch({ kind: "staff", team: ictTeam, delta: -1 })
                }
              />
              {team.count}
              <Control
                icon={Plus}
                label={tr("Hire a developer")}
                action={() =>
                  dispatch({ kind: "staff", team: ictTeam, delta: 1 })
                }
              />
            </div>
          </div>
          <div>
            <small>{tr("Skill")}</small>
            <strong>{team.count ? decimal(team.skill, 1) : "—"}</strong>
          </div>
          <div
            title={tr(
              "Effective developer-weeks per week · Staff satisfaction {0}",
              Math.round(satisfaction(g)),
            )}
          >
            <small>{tr("Velocity")}</small>
            <strong>
              {decimal(cyberOutage(g) ? 0 : 7 * weeksPerDay(g), 2)}{" "}
              <em>{tr("dev-wk / wk")}</em>
            </strong>
          </div>
          <div
            title={tr(
              "Current weekly pay includes training until the team reaches skill 5",
            )}
          >
            <small>{tr("Team payroll")}</small>
            <strong>
              {money(developmentPreview(g, []).payroll)} <em>{tr("/ wk")}</em>
            </strong>
          </div>
        </div>
        <SprintControls g={g} />
        <div className="rdHelp">
          <label htmlFor="outage-help">{tr("Outside specialists")}</label>
          <select
            id="outage-help"
            value={g.rules.outageHelp ?? 0}
            onChange={(e) =>
              dispatch({
                kind: "rule",
                key: "outageHelp",
                value: Number(e.target.value),
              })
            }
          >
            <option value="0">{tr("Manual")}</option>
            <option value="1">{tr("Breaches and ransomware")}</option>
            <option value="2">{tr("All outages")}</option>
          </select>
          <small>
            {tr(
              "Halve new outages for {0} each. Automatic calls leave required cash intact.",
              money(helpCost(g)),
            )}
          </small>
        </div>
        <div className="rdBoard">
          <Active g={g} pick={pick} />
          <Queue {...props} />
        </div>
      </section>
      {last && (
        <div className="rdResults">
          <span>{date(last.day)}</span>
          <button
            onClick={() => pick(last.id)}
            className={last.delay ? "amber" : "good"}
          >
            {tr(name(last.id))}{" "}
            {tr(last.delay ? tr("set back {0} wk", last.delay) : "delivered")}
          </button>
        </div>
      )}
    </>
  );
}
