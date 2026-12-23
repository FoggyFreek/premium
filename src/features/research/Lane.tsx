import {
  Database,
  FileCheck,
  Network,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { Help } from "../../components/Help";
import { dispatch } from "../../stores/game";
import { money, date, rounded, decimal } from "../../lib/format";
import { ProjectCard, type TreeProps } from "./Detail";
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
  maintainedSystem,
  outageTitle,
  projectById,
  projects,
  systems,
  volume,
  type Project,
} from "../../engine/systems";
import { percent } from "./labels";
import { translator } from "../../lib/i18n";

const tr = translator("research");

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
const ROW = 100,
  GAP = 10;

// Each 104-unit column has an 88-unit card and a 16-unit wiring gap.
// Separate diagonal links from horizontal ones at the card edges.
function connector(from: Project, to: Project, list: Project[]) {
  const left = 104 * from.col + 88,
    right = 104 * to.col;
  const direction = Math.sign(to.row - from.row);
  const start = from.row * (ROW + GAP) + ROW / 2 + direction * 11;
  const end = to.row * (ROW + GAP) + ROW / 2 - direction * 11;
  if (!direction) return `M${left} ${start} H${right}`;
  const blocked = list.some(
    (p) => p.row === from.row && p.col > from.col && p.col < to.col,
  );
  const turn = (blocked ? left + 8 : right - 8) + direction * 2;
  const radius = 4;
  return `M${left} ${start} H${turn - radius}
    Q${turn} ${start} ${turn} ${start + direction * radius}
    V${end - direction * radius}
    Q${turn} ${end} ${turn + radius} ${end} H${right}`;
}

export function Lane({ i, ...tree }: TreeProps & { i: number }) {
  const { g, preview } = tree;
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
    wanted = new Set(preview ? projectById(preview)?.requires : []);
  const links = list.flatMap((to) =>
    to.requires
      .map((id) => projectById(id)!)
      .filter((from) => from.system === i)
      .map((from) => ({
        from,
        to,
        highlight:
          to.id === preview
            ? "incoming"
            : from.id === preview
              ? "outgoing"
              : "",
      })),
  );
  const tone = (n: number, warn: number, bad: number) =>
    n > bad ? "red" : n > warn ? "gold" : "teal";
  return (
    <section className={"box rdLane s" + i}>
      <div className="rdSystem statRow">
        <div className="rdName">
          <div className="rdHeading">
            <h3>
              <SystemIcon size={18} aria-hidden="true" />
              {tr(s.name)}
              <Help label={tr(s.name)}>{tr(s.role)}</Help>
            </h3>
            <span className={offline ? "bad" : "good"}>
              {tr(offline ? "Offline" : "Online")}
            </span>
            {maintainedSystem(g) === i && (
              <span className="amber">{tr("Maintenance")}</span>
            )}
          </div>
          <p>
            {tr("Delivered")} ·{" "}
            {list.filter((x) => g.rd.done[x.id] !== undefined).length} /{" "}
            {list.length}
          </p>
        </div>
        <div
          title={tr(
            "Delivered projects raise quality. Higher quality handles more data.",
          )}
        >
          <small>{tr("Quality")}</small>
          <strong>{Math.round(state.quality)}</strong>
          <Bar value={state.quality / 100} tone="teal" />
        </div>
        <div
          title={tr(
            "{0} records in policies and archives. Above 100% the system slows down.",
            rounded(volume(g)),
          )}
        >
          <small>{tr("Data load")}</small>
          <strong className={load > 1 ? "bad" : ""}>{percent(load)}</strong>
          <Bar value={load} tone={tone(load, 0.8, 1)} />
        </div>
        <div
          title={tr(
            "Without work on this system: +{0} a quarter",
            decimal(debtGrowth(g, i), 1),
          )}
        >
          <small>{tr("Tech debt")}</small>
          <strong className={state.debt > 50 ? "bad" : ""}>
            {Math.round(state.debt)}
          </strong>
          <Bar value={state.debt / 100} tone={tone(state.debt, 25, 50)} />
        </div>
        <div
          title={tr(
            "{0}. Chance per quarter.",
            tr(s.failure).replace(/\.$/, ""),
          )}
        >
          <small>{tr("Disruption")}</small>
          <strong className={risk > 0.15 ? "bad" : ""}>{percent(risk)}</strong>
          <Bar value={risk} tone={tone(risk, 0.06, 0.15)} />
        </div>
        <ProjectCard {...tree} x={sprint} />
      </div>
      {state.outage && (
        <div className="rdOutage" role="status">
          <TriangleAlert size={16} />
          <span>
            <b>{tr(outageTitle(state.outage.kind))}.</b>{" "}
            {i === ARCHITECTURE && cyber && (
              <>
                {operationsPaused(g) &&
                  (cyber.kind === "breach" ? (
                    <>
                      {tr("Direct sales and in-house settlements resume")}{" "}
                      {date(operationsResume(g) - 1)}.{" "}
                    </>
                  ) : (
                    tr("Direct sales and in-house settlements are on hold. ")
                  ))}
                {tr("Development, fraud checks and studies are paused.")}{" "}
              </>
            )}
            {tr("Back to normal around")} {date(state.outage.end - 1)}.
            {tr(!state.outage.helped && " Specialists halve the time left.")}
          </span>
          {state.outage.helped ? (
            <em>{tr("Specialists are on site")}</em>
          ) : (
            <button
              type="button"
              className="danger small"
              disabled={g.cash < helpCost(g)}
              onClick={() => dispatch({ kind: "hotfix", system: i })}
            >
              {tr("Call specialists ·")} {money(helpCost(g), true)}
            </button>
          )}
        </div>
      )}
      <div className="rdScroll">
        <div className="rdGraph" style={{ height }}>
          <svg
            className={links.some((link) => link.highlight) ? "tracing" : ""}
            viewBox={"0 0 400 " + height}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {links
              .sort((a, b) => Number(!!a.highlight) - Number(!!b.highlight))
              .map(({ from, to, highlight }) => (
                <path
                  key={from.id + to.id}
                  className={
                    highlight ||
                    (g.rd.done[from.id] !== undefined ? "done" : "")
                  }
                  d={connector(from, to, list)}
                />
              ))}
          </svg>
          {list.map((x) => (
            <ProjectCard
              key={x.id}
              {...tree}
              x={x}
              wanted={wanted.has(x.id)}
              style={{
                left: 26 * x.col + "%",
                top: x.row * (ROW + GAP),
                height: ROW,
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
