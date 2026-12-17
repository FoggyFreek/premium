import {
  Check,
  Database,
  FileCheck,
  Hammer,
  LockKeyhole,
  Network,
  ShieldCheck,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { dispatch } from "../../stores/game";
import { money, date, rounded } from "../../lib/format";
import type { Game } from "../../engine/model";
import {
  debtGrowth,
  cyberOutage,
  operationsPaused,
  operationsResume,
  POLICY,
  ARCHITECTURE,
  disruptionRisk,
  helpCost,
  loadOf,
  missing,
  outageTitle,
  projectById,
  projects,
  systems,
  volume,
  weeksOf,
} from "../../engine/systems";
import { percent, weeks, name } from "./labels";

function Bar({ value, tone }: { value: number; tone: string }) {
  return (
    <i className="rdBar">
      <i
        className={tone}
        style={{ width: 100 * Math.min(1, Math.max(0, value)) + "%" }}
      />
    </i>
  );
}

const systemIcons = [FileCheck, ShieldCheck, Network, Database];
const ROW = 80,
  GAP = 10;
export function Lane({
  g,
  i,
  chosen,
  picked,
  pick,
  toggle,
}: {
  g: Game;
  i: number;
  chosen: string[];
  picked: string;
  pick: (id: string) => void;
  toggle?: (id: string) => void;
}) {
  const s = systems[i],
    SystemIcon = systemIcons[i],
    state = g.rd.systems[i],
    cyber = cyberOutage(g),
    offline = !!state.outage || (i === POLICY ? operationsPaused(g) : !!cyber),
    load = loadOf(g, i),
    risk = disruptionRisk(g, i),
    list = projects.filter((x) => x.system === i),
    rows = 1 + Math.max(...list.map((x) => x.row)),
    height = rows * ROW + (rows - 1) * GAP,
    sprint = projectById("refactor" + i)!,
    planned = chosen.includes(sprint.id),
    wanted = new Set(projectById(picked)?.requires);
  const y = (row: number) => row * (ROW + GAP) + ROW / 2;
  const tone = (n: number, warn: number, bad: number) =>
    n > bad ? "red" : n > warn ? "gold" : "teal";
  return (
    <section className={"box rdLane s" + i}>
      <div className="rdSystem">
        <div className="rdName">
          <div className="rdHeading">
            <h3>
              <SystemIcon size={18} aria-hidden="true" />
              {s.name}
            </h3>
            <span className={offline ? "bad" : "good"}>
              {offline ? "Offline" : "Online"}
            </span>
          </div>
          <p>{s.role}</p>
        </div>
        <div title="Delivered projects raise quality. Higher quality handles more data.">
          <small>Quality</small>
          <strong>{Math.round(state.quality)}</strong>
          <Bar value={state.quality / 100} tone="teal" />
        </div>
        <div
          title={
            rounded(volume(g)) +
            " records in policies and archives. Above 100% the system slows down."
          }
        >
          <small>Data load</small>
          <strong className={load > 1 ? "bad" : ""}>{percent(load)}</strong>
          <Bar value={load} tone={tone(load, 0.8, 1)} />
        </div>
        <div
          title={
            "Without work on this system: +" +
            debtGrowth(g, i).toFixed(1) +
            " a quarter"
          }
        >
          <small>Tech debt</small>
          <strong className={state.debt > 50 ? "bad" : ""}>
            {Math.round(state.debt)}
          </strong>
          <Bar value={state.debt / 100} tone={tone(state.debt, 25, 50)} />
        </div>
        <div title={s.failure + ". Chance per quarter."}>
          <small>Disruption</small>
          <strong className={risk > 0.15 ? "bad" : ""}>{percent(risk)}</strong>
          <Bar value={risk} tone={tone(risk, 0.06, 0.15)} />
        </div>
        <button
          type="button"
          className={"small " + (planned ? "primary" : "secondary")}
          disabled={!toggle}
          aria-pressed={planned}
          title={
            sprint.info +
            " −" +
            sprint.debt +
            " debt for " +
            weeks(weeksOf(g, sprint)) +
            " weeks and " +
            money(sprint.cost) +
            "."
          }
          onClick={() => toggle?.(sprint.id)}
        >
          <Wrench size={13} /> Refactor
        </button>
      </div>
      {state.outage && (
        <div className="rdOutage" role="status">
          <TriangleAlert size={16} />
          <span>
            <b>{outageTitle(state.outage.kind)}.</b>{" "}
            {i === ARCHITECTURE && cyber && (
              <>
                {operationsPaused(g) && (cyber.kind === "breach"
                  ? <>Direct sales and in-house settlements resume {date(operationsResume(g) - 1)}. </>
                  : "Direct sales and in-house settlements are on hold. ")}
                Development, fraud checks and studies are paused.{" "}
              </>
            )}
            Back to normal around{" "}
            {date(state.outage.end - 1)}.
            {!state.outage.helped && " Specialists halve the time left."}
          </span>
          {state.outage.helped ? (
            <em>Specialists are on site</em>
          ) : (
            <button
              type="button"
              className="danger small"
              disabled={g.cash < helpCost(g)}
              onClick={() => dispatch({ kind: "hotfix", system: i })}
            >
              Call specialists · {money(helpCost(g), true)}
            </button>
          )}
        </div>
      )}
      <div className="rdScroll">
        <div className="rdGraph" style={{ height }}>
          <svg
            viewBox={"0 0 400 " + height}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {list.flatMap((x) =>
              x.requires
                .map((id) => projectById(id)!)
                .filter((from) => from.system === i)
                .map((from) => {
                  // Bend in the last gap, or in the first when a project is in the way.
                  const blocked = list.some(
                      (p) =>
                        p.row === from.row && p.col > from.col && p.col < x.col,
                    ),
                    a = 104 * from.col + 88,
                    b = 104 * x.col,
                    bend = blocked ? a : b - 16,
                    m = bend + 8;
                  return (
                    <path
                      key={from.id + x.id}
                      className={g.rd.done[from.id] !== undefined ? "done" : ""}
                      d={`M${a} ${y(from.row)} H${bend} C${m} ${y(from.row)} ${m} ${y(x.row)} ${bend + 16} ${y(x.row)} H${b}`}
                    />
                  );
                }),
            )}
          </svg>
          {list.map((x) => {
            const done = g.rd.done[x.id] !== undefined,
              needs = missing(g, x),
              active = chosen.includes(x.id),
              fails = g.rd.fails[x.id] ?? 0;
            return (
              <button
                key={x.id}
                type="button"
                className={
                  "rdNode" +
                  (done ? " done" : needs.length ? " shut" : "") +
                  (active ? " active" : "") +
                  (picked === x.id ? " picked" : "") +
                  (wanted.has(x.id) ? " wanted" : "")
                }
                style={{
                  left: 26 * x.col + "%",
                  top: x.row * (ROW + GAP),
                  height: ROW,
                }}
                aria-pressed={picked === x.id}
                onClick={() => pick(x.id)}
              >
                <span>
                  {done ? (
                    <Check size={14} />
                  ) : needs.length ? (
                    <LockKeyhole size={13} />
                  ) : active ? (
                    <Hammer size={13} />
                  ) : null}
                  <b>{x.name}</b>
                </span>
                <em>
                  {done
                    ? "Delivered"
                    : needs.length
                      ? "Needs " +
                        name(needs[0]) +
                        (needs.length > 1 ? " +" + (needs.length - 1) : "")
                      : weeks(weeksOf(g, x)) +
                        " wks · " +
                        money(x.cost, true) +
                        (fails ? " · failed " + fails + "×" : "")}
                </em>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
