import { Screen } from "./screens";
import { Help } from "./Help";
import { roadmapPreview } from "./engine/review";
import { useEffect, useRef, useState } from "react";
import { ImpactHeadline, ImpactReview } from "./ImpactReview";
import {
  Check,
  CircleX,
  Hammer,
  LockKeyhole,
  Minus,
  Plus,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { useGame, dispatch, money, date, speed, go } from "./store";
import { world, type Game } from "./engine/model";
import {
  PAYDOWN,
  available,
  daysLeft,
  debtGrowth,
  disruptionRisk,
  forecast,
  gains,
  helpCost,
  ictTeam,
  isSprint,
  loadOf,
  missing,
  outageTitle,
  projectById,
  projects,
  quarterLabel,
  roadmapDue,
  satisfaction,
  successChance,
  systems,
  volume,
  weeksOf,
  type Project,
} from "./engine/systems";

const whole = (n: number) => Math.round(n).toLocaleString("en-GB");
const weeks = (n: number) => n.toFixed(1).replace(/\.0$/, "");
const percent = (n: number) => Math.round(100 * n) + "%";
const name = (id: string) => projectById(id)!.name;
// The draft survives a look at another screen while the clock waits.
let draft = { key: "", ids: [] as string[] };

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

export function Research() {
  const g = useGame(),
    rd = g.rd,
    key = g.seed + ":" + rd.quarter,
    open = !rd.plan;
  const [ids, setIds] = useState(() => (draft.key === key ? draft.ids : [])),
    // Open on something the player can start now.
    [picked, setPicked] = useState(
      () => (projects.find((x) => available(g, x)) ?? projects[0]).id,
    );
  useEffect(() => {
    if (draft.key !== key) {
      draft = { key, ids: [] };
      setIds([]);
    }
  }, [key]);
  const current =
    draft.key === key ? ids.filter((id) => available(g, projectById(id)!)) : [];
  const chosen = rd.plan?.projects ?? current;
  const research = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = research.current;
    const plan = root?.querySelector(".rdPlan");
    if (!root || !plan || typeof ResizeObserver === "undefined") return;
    // The pinned roadmap grows as projects are added or its controls wrap.
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--plan-height", plan.getBoundingClientRect().height + "px");
    });
    observer.observe(plan, { box: "border-box" });
    return () => observer.disconnect();
  }, []);
  function pick(id: string) {
    setPicked(id);
    // Narrow screens show the details above the graph instead of beside it.
    if (matchMedia("(max-width: 1250px)").matches)
      document.querySelector(".rdDetail")?.scrollIntoView({ block: "nearest" });
  }
  function toggle(id: string) {
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    draft = { key, ids: next };
    setIds(next);
  }
  return (
    <div className="research" ref={research}>
      <Plan g={g} ids={current} toggle={toggle} pick={pick} />
      {rd.last && <Results g={g} pick={pick} />}
      <ImpactReview />
      <div className="rdSplit">
        <div className="rdLanes">
          {systems.map((s, i) => (
            <Lane
              key={s.id}
              g={g}
              i={i}
              chosen={chosen}
              picked={picked}
              pick={pick}
              toggle={open ? toggle : undefined}
            />
          ))}
        </div>
        <Detail
          g={g}
          x={projectById(picked)!}
          ids={current}
          chosen={chosen}
          pick={pick}
          toggle={open ? toggle : undefined}
        />
      </div>
    </div>
  );
}

function Plan({
  g,
  ids,
  toggle,
  pick,
}: {
  g: Game;
  ids: string[];
  toggle: (id: string) => void;
  pick: (id: string) => void;
}) {
  const rd = g.rd,
    plan = rd.plan,
    team = g.teams[ictTeam],
    f = forecast(g, ids),
    budget = roadmapPreview(g, ids),
    due = roadmapDue(g);
  const list = plan?.projects ?? ids,
    effort = plan?.effort ?? f.effort,
    spare = Math.max(0, f.weeks - effort),
    booking = f.weeks ? effort / f.weeks : effort ? Infinity : 0;
  const problem = plan
    ? ""
    : !team.count && ids.length
      ? "Hire developers to run projects."
      : f.price > g.cash
        ? "Not enough cash for these projects."
        : !f.valid
          ? "Too much work for this team. Remove a project or hire developers."
          : "";
  const scale = Math.max(f.weeks, effort, 0.1),
    mood = satisfaction(g);
  return (
    <section className={"box rdPlan" + (due ? " due" : "")}>
      <div className="rdPlanHead">
        <div>
          <h3>Roadmap {quarterLabel(rd.quarter)}</h3>
          <p>
            {plan
              ? list.length
                ? "In development. Results follow in " + daysLeft(g) + " days."
                : "Maintenance · Next roadmap in " +
                  daysLeft(g) +
                  " days."
              : due
                ? "Paused · Pick projects or choose maintenance."
                : "First roadmap optional · Required next quarter."}
          </p>
        </div>
        <div className="rdTeam">
          <small>Developers</small>
          <div className="count">
            <button
              title="Remove a developer"
              disabled={!team.count}
              onClick={() =>
                dispatch({ kind: "staff", team: ictTeam, delta: -1 })
              }
            >
              <Minus size={14} />
            </button>
            {team.count}
            <button
              title="Hire a developer"
              onClick={() =>
                dispatch({ kind: "staff", team: ictTeam, delta: 1 })
              }
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        <div>
          <small>Skill</small>
          <strong>{team.count ? team.skill.toFixed(1) : "—"}</strong>
        </div>
        <div>
          <small>Capacity</small>
          <strong>{weeks(f.weeks)} weeks</strong>
        </div>
        <div title="Above 70, fewer people resign and work goes faster">
          <small>Staff satisfaction</small>
          <strong className={mood < 60 ? "bad" : ""}>{Math.round(mood)}</strong>
        </div>
      </div>
      <div className="rdCapacity" aria-hidden="true">
        {list.map((id) => {
          const x = projectById(id)!;
          return (
            <i
              key={id}
              className={"s" + x.system}
              style={{ width: (100 * weeksOf(g, x)) / scale + "%" }}
            />
          );
        })}
        {effort > f.weeks && f.weeks > 0 && (
          <b style={{ left: (100 * f.weeks) / scale + "%" }} />
        )}
      </div>
      {!plan && (
        <section className="decisionPreview">
          <strong>Quarter budget · {money(budget.price + budget.payroll)}</strong>
          <p>Projects {money(budget.price)} · Payroll &amp; training {money(budget.payroll)} · Upkeep on delivery +{money(budget.upkeep)}/yr</p>
          {budget.capacityValue > 0 && <p>Potential capacity +{money(budget.capacityValue)}/yr · Payroll unchanged</p>}
          <p className={budget.margin < 0 ? "bad" : ""}>
            {money(Math.abs(budget.margin))} {budget.margin < 0 ? "below" : "above"} the solvency minimum after this budget, holding other income and costs fixed.
          </p>
        </section>
      )}
      <div className="rdPlanFoot">
        <div className="rdChosen">
          {list.map((id) => {
            const x = projectById(id)!;
            return (
              <span key={id} className={"s" + x.system}>
                <button type="button" onClick={() => !isSprint(id) && pick(id)}>
                  {x.name}
                </button>
                <em>{percent(successChance(g, x, booking))}</em>
                {!plan && (
                  <button
                    type="button"
                    title={"Remove " + x.name}
                    onClick={() => toggle(id)}
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
          <p className={problem || booking > 1.005 ? "amber" : ""}>
            {problem ||
              (!team.count
                ? "Without developers, technical debt grows in every system."
                : booking > 1.005
                  ? "Overbooked: " +
                    percent(booking) +
                    " of capacity. The team works overtime and success is less likely."
                  : weeks(effort) +
                    " of " +
                    weeks(f.weeks) +
                    " weeks booked. " +
                    (spare >= 0.05
                      ? weeks(spare) +
                        " spare weeks remove up to " +
                        Math.round(PAYDOWN * spare) +
                        " technical debt."
                      : "No time left for maintenance."))}
          </p>
        </div>
        {!plan && (
          <button
            className="primary"
            disabled={!!problem}
            onClick={() => dispatch({ kind: "roadmap", projects: ids })}
          >
            {ids.length
              ? "Commit roadmap · " + money(f.price)
              : team.count
                ? "Maintenance only"
                : "Skip this quarter"}
            {due && speed > 0 ? " and continue" : ""}
          </button>
        )}
      </div>
    </section>
  );
}

function Results({ g, pick }: { g: Game; pick: (id: string) => void }) {
  const last = g.rd.last!;
  if (!last.results.length && last.paid < 1) return null;
  return (
    <section
      className="rdResults"
      aria-label={"Results " + quarterLabel(last.quarter)}
    >
      <b>Results {quarterLabel(last.quarter)}</b>
      {last.results.map((r) => (
        <button
          key={r.id}
          type="button"
          disabled={isSprint(r.id)}
          onClick={() => pick(r.id)}
        >
          {r.ok ? (
            <Check size={15} className="good" />
          ) : (
            <CircleX size={15} className="bad" />
          )}
          {name(r.id)} {r.ok ? "delivered" : "failed"}{" "}
          <em>at {percent(r.chance)}</em>
        </button>
      ))}
      {last.paid >= 1 && (
        <span>Maintenance removed {Math.round(last.paid)} debt</span>
      )}
    </section>
  );
}

const ROW = 80,
  GAP = 10;
function Lane({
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
    state = g.rd.systems[i],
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
            <h3>{s.name}</h3>
            <span className={state.outage ? "bad" : "good"}>
              {state.outage ? "Offline" : "Online"}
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
            whole(volume(g)) +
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
            <b>{outageTitle(state.outage.kind)}.</b> Back to normal around{" "}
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

function Links({ ids, pick }: { ids: string[]; pick: (id: string) => void }) {
  const g = useGame();
  return ids.map((id, i) => (
    <span key={id}>
      {i > 0 && ", "}
      <button type="button" className="link" onClick={() => pick(id)}>
        {name(id)}
      </button>
      {g.rd.done[id] !== undefined && " ✓"}
    </span>
  ));
}

function Detail({
  g,
  x,
  ids,
  chosen,
  pick,
  toggle,
}: {
  g: Game;
  x: Project;
  ids: string[];
  chosen: string[];
  pick: (id: string) => void;
  toggle?: (id: string) => void;
}) {
  const done = g.rd.done[x.id],
    needs = missing(g, x),
    active = chosen.includes(x.id),
    team = g.teams[ictTeam],
    expert = world.teams[systems[x.system].expert].toLowerCase(),
    after = projects.filter((p) => p.requires.includes(x.id)).map((p) => p.id);
  // Judge the project as part of the draft, or of the roadmap that is running.
  const f = forecast(g, active ? ids : [...ids, x.id]),
    booking = g.rd.plan
      ? active
        ? g.rd.plan.effort / Math.max(0.01, f.weeks)
        : weeksOf(g, x) / Math.max(0.01, f.weeks)
      : f.booking;
  return (
    <aside className="box rdDetail" aria-label="Project details">
      <small>{systems[x.system].name}</small>
      <h3>{x.name}<Help label={x.name}>{x.info}</Help></h3>
      <ul>
        {gains(g, x).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {x.requires.length > 0 && (
        <p>
          Builds on <Links ids={x.requires} pick={pick} />
        </p>
      )}
      {after.length > 0 && (
        <p>
          Unlocks <Links ids={after} pick={pick} />
        </p>
      )}
      {done !== undefined ? (
        <p className="good">Delivered on {date(Math.max(0, done - 1))}</p>
      ) : (
        <>
          <dl>
            <dt>Work</dt>
            <dd>{weeks(weeksOf(g, x))} weeks</dd>
            <dt>Cost</dt>
            <dd>{money(x.cost)}</dd>
            <dt>Success<Help label="project success">Skilled developers, expert staff ({expert}), low system debt and spare time improve your odds. Retrying a failed project takes less work.</Help></dt>
            <dd>
              {team.count
                ? percent(successChance(g, x, booking))
                : "No developers"}
            </dd>
          </dl>
          <p>Failure costs the budget and adds debt.</p>
          {toggle && !needs.length && (
            <button
              className={active ? "secondary" : "primary"}
              disabled={!active && !f.valid}
              onClick={() => toggle(x.id)}
            >
              {active ? "Remove from roadmap" : "Add to roadmap"}
            </button>
          )}
          {toggle && !needs.length && !active && !f.valid && (
            <p className="amber">
              {!team.count
                ? "Hire a developer first."
                : f.price > g.cash
                  ? "Not enough cash."
                  : "The roadmap would need " +
                    weeks(f.effort) +
                    " weeks and the team has " +
                    weeks(f.weeks) +
                    ". Hire developers to make room."}
            </p>
          )}
        </>
      )}
    </aside>
  );
}

// Shown on every other screen while the clock waits.
export function RoadmapNotice({ low }: { low: boolean }) {
  const g = useGame(),
    staffed = g.teams[ictTeam].count > 0,
    results = g.rd.last?.results ?? [];
  return (
    <div className={"rdNotice" + (low ? " low" : "")} role="status">
      <Hammer size={18} />
      <span>
        <b>Time is paused. Choose the {quarterLabel(g.rd.quarter)} roadmap.</b>
        {results.length
          ? results.filter((r) => r.ok).length +
            " of " +
            results.length +
            " projects delivered last quarter."
          : staffed
            ? "Decide what your developers work on."
            : "You have no developers, so technical debt is growing."}
        {g.impact.history[0] && <ImpactHeadline review={g.impact.history[0]} />}
      </span>
      <button className="primary small" onClick={() => go(Screen.Research)}>
        Open roadmap
      </button>
      <button
        className="secondary small"
        onClick={() => dispatch({ kind: "roadmap", projects: [] })}
      >
        {staffed ? "Maintenance only" : "Skip this quarter"}
      </button>
    </div>
  );
}
