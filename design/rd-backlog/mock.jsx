import { createRoot } from "react-dom/client";
import { useReducer } from "react";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "../../src/app/styles/index.css";
import "./preview.css";
import {
  Map,
  Tags,
  Handshake,
  Megaphone,
  SlidersHorizontal,
  FileSearch,
  ShieldPlus,
  ChartNoAxesCombined,
  UsersRound,
  Hammer,
  Database,
  Trophy,
  FileChartColumn,
  Award,
  BookOpen,
  Radio,
  History,
  Plus,
  Minus,
  ArrowUp,
  ArrowDown,
  X,
  RotateCcw,
  RefreshCw,
  Check,
  LockKeyhole,
  FileCheck,
  ShieldCheck,
  Network,
  Wrench,
  Clock3,
  ArrowRight,
} from "lucide-react";
import { Header } from "../../src/app/Header";
import { Research } from "../../src/features/research/Research";
import { date, money } from "../../src/lib/format";
import {
  ictTeam,
  projectById as project,
  projects,
  systems,
  gains,
  weeksOf,
  successChance,
  isSprint,
  loadOf,
  disruptionRisk,
} from "../../src/engine/systems";
import { game as g } from "./fixture";
import {
  state as s,
  scenario,
  staff,
  payroll,
  rate,
  delay,
  weeks,
  fees,
  scheduled,
  chain,
  valid,
  edit,
  forecast,
  advance,
} from "./preview";

const modes = ["Backlog", "Setback", "Low cash", "Maintenance", "Current UI"];
const nav = [
  Map,
  Tags,
  Handshake,
  Megaphone,
  SlidersHorizontal,
  FileSearch,
  ShieldPlus,
  ChartNoAxesCombined,
  UsersRound,
  Hammer,
  Database,
];
const labels = [
  "Country",
  "Products & pricing",
  "Partners & offers",
  "Campaigns",
  "Underwriting",
  "Claims & fraud",
  "Reinsurance",
  "Investments",
  "Workforce",
  "R&D",
  "Data room",
];
const title = (id) =>
  isSprint(id)
    ? systems[project(id).system].name + " sprint"
    : project(id).name;
const pct = (n) => Math.round(n * 100) + "%";
const estimate = (days) =>
  Number.isFinite(days) ? date(g.day + days) : "Awaiting staff";
const short = (n) => money(n, true);
const blocked = () =>
  !s.active && s.queue.length && project(s.queue[0]).cost > g.cash;
let render;
function pick(id) {
  s.selected = id;
  render();
  if (matchMedia("(max-width:1110px)").matches)
    document.querySelector(".rdDetail")?.scrollIntoView({ block: "nearest" });
}
function reset(mode) {
  scenario(mode);
  document.querySelector(".page")?.scrollTo(0, 0);
  render();
}
function update(ids, message) {
  const added = ids.length > s.queue.length;
  s.queue = ids;
  s.replace = null;
  s.news = message;
  render();
  if (added)
    requestAnimationFrame(() => {
      const list = document.querySelector(".pending");
      if (list) list.scrollTop = list.scrollHeight;
    });
}
function IconButton({ icon: Icon, label, action, disabled }) {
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

function Active({ row }) {
  const x = project(s.active);
  const pctDone = x ? pct(s.work / weeksOf(g, x)) : "";
  const hold = !staff() || blocked();
  const next = project(s.queue[0]);
  if (!x)
    return (
      <div className="now">
        <small className={hold ? "amber" : "good"}>
          {hold ? "Waiting to start" : next ? "Ready to start" : "Maintenance"}
        </small>
        <h2>
          {!staff()
            ? "No developers"
            : next
              ? title(next.id)
              : "Routine maintenance"}
        </h2>
        <p>
          {!staff()
            ? "Hire a developer to begin. Your backlog stays in order."
            : blocked()
              ? money(next.cost - g.cash) +
                " short. Move another project up or wait for cash. The team handles routine maintenance meanwhile."
              : next
                ? money(next.cost) + " will be charged on the next working day."
                : "The team works on the system with the most debt. Choose a maintenance sprint below to target one system."}
        </p>
      </div>
    );
  return (
    <div className={"now s" + x.system}>
      <div className="between">
        <small className={s.extra || !staff() ? "amber" : "good"}>
          {!staff()
            ? "Waiting for developers"
            : s.extra
              ? "Failed check · rework"
              : "In development"}
        </small>
        <span>{short(x.cost)} paid</span>
      </div>
      <button className="activeName" onClick={() => pick(x.id)}>
        <h2>{title(x.id)}</h2>
      </button>
      <div className="between">
        <b>{!staff() ? "Progress saved" : weeks(row.days) + " left"}</b>
        <span>{!staff() ? "" : estimate(row.days)}</span>
      </div>
      <div className="track">
        <div
          style={{ width: s.extra ? pct(s.extra / (7 * delay(x))) : pctDone }}
        />
      </div>
      {s.extra ? (
        <p className="amber">+{delay(x)} wk setback · No additional fee</p>
      ) : (
        <p>
          {pctDone} complete ·{" "}
          {staff()
            ? pct(successChance(g, x, 1)) + " on time"
            : "No work until staffed"}
        </p>
      )}
    </div>
  );
}
function Queue({ rows }) {
  return (
    <div className="upNext">
      <div className="line captions">
        <small>Backlog ({rows.length})</small>
        <small>Work time</small>
        <small>Delivery</small>
        <small>Start fee</small>
        <small>Edit</small>
      </div>
      <div className="pending">
        {!rows.length && (
          <p>
            Choose a project or sprint below. Work starts automatically when the
            team is free.
          </p>
        )}
        {rows.map(({ id, duration, days }, i) => {
          const x = project(id);
          const up = edit(i, -1),
            down = edit(i, 1),
            remove = edit(i, 0);
          const needs = s.queue.find((key) =>
            project(key).requires.includes(id),
          );
          return (
            <div
              className={
                "line s" + x.system + (s.replace === id ? " swapping" : "")
              }
              key={id}
            >
              <button className="rowName" onClick={() => pick(id)}>
                <em>{i + 1}</em>
                <i />
                {title(id)}
              </button>
              <span>{weeks(duration)}</span>
              <b title={estimate(days)}>
                {blocked() ? "On hold" : weeks(days)}
              </b>
              <span className={!i && blocked() ? "amber" : ""}>
                {short(x.cost)}
              </span>
              <div className="edits">
                <IconButton
                  icon={ArrowUp}
                  label={"Move " + title(id) + " up"}
                  disabled={!i || !valid(up)}
                  action={() => update(up, "Delivery estimates updated.")}
                />
                <IconButton
                  icon={ArrowDown}
                  label={"Move " + title(id) + " down"}
                  disabled={i === rows.length - 1 || !valid(down)}
                  action={() => update(down, "Delivery estimates updated.")}
                />
                <IconButton
                  icon={RefreshCw}
                  label={
                    needs
                      ? "Remove " + title(needs) + " first"
                      : "Replace " + title(id)
                  }
                  disabled={!!needs}
                  action={() => {
                    s.replace = s.replace === id ? null : id;
                    pick(id);
                  }}
                />
                <IconButton
                  icon={X}
                  label={
                    needs
                      ? "Remove " + title(needs) + " first"
                      : "Remove " + title(id)
                  }
                  disabled={!valid(remove)}
                  action={() =>
                    update(remove, title(id) + " removed. No fee charged.")
                  }
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="between queueNote">
        <span>
          {rows.length
            ? "Delivery from today · Fees charged at start"
            : "No upcoming charges"}
        </span>
        <b>Future fees · {money(fees(s.queue))}</b>
      </div>
    </div>
  );
}
function Backlog() {
  const rows = forecast();
  function change(n) {
    g.teams[ictTeam].count += n;
    s.news = "Team size changed · Delivery estimates and payroll updated.";
    render();
  }
  return (
    <section className="box plan">
      <div className="rdPlanHead">
        <div>
          <h3>Development backlog</h3>
          <p>Projects start automatically. Edit until work begins.</p>
        </div>
        <div>
          <small>Developers</small>
          <div className="count">
            <IconButton
              icon={Minus}
              label="Remove a developer"
              disabled={!staff()}
              action={() => change(-1)}
            />
            {staff()}
            <IconButton
              icon={Plus}
              label="Hire a developer"
              action={() => change(1)}
            />
          </div>
        </div>
        <div>
          <small>Skill</small>
          <strong>{staff() ? "3.0" : "—"}</strong>
        </div>
        <div title="Effective developer-weeks completed each calendar week">
          <small>Velocity</small>
          <strong>
            {(rate() * 7).toFixed(2)} <em>dev-wk / wk</em>
          </strong>
        </div>
        <div>
          <small>Team payroll</small>
          <strong>
            {money(payroll() * 7)} <em>/ wk</em>
          </strong>
        </div>
      </div>
      <div className="board">
        <Active row={rows[0]} />
        <Queue rows={rows.slice(s.active ? 1 : 0)} />
      </div>
    </section>
  );
}
function Lane({ i }) {
  const sys = systems[i],
    st = g.rd.systems[i],
    Icon = [FileCheck, ShieldCheck, Network, Database][i];
  const list = projects.filter((x) => x.system === i);
  const height = 90 * Math.max(...list.map((x) => x.row)) + 80;
  const sprint = "refactor" + i;
  const metrics = [
    ["Quality", st.quality / 100],
    ["Data load", loadOf(g, i)],
    ["Tech debt", st.debt / 100],
    ["Disruption", disruptionRisk(g, i)],
  ];
  return (
    <section className={"box rdLane s" + i}>
      <div className="rdSystem">
        <div className="rdName">
          <div className="rdHeading">
            <h3>
              <Icon size={18} />
              {sys.name}
            </h3>
            <span className="good">Online</span>
          </div>
          <p>{sys.role}</p>
        </div>
        {metrics.map(([label, value], j) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{j % 2 ? pct(value) : Math.round(value * 100)}</strong>
            <i className="rdBar">
              <i
                className={j === 2 && value > 0.25 ? "gold" : "teal"}
                style={{ width: pct(value) }}
              />
            </i>
          </div>
        ))}
        <button
          className={
            "small " + (s.selected === sprint ? "primary" : "secondary")
          }
          title={"Maintenance sprint · " + sys.name}
          onClick={() => pick(sprint)}
        >
          <Wrench size={14} />
          Maintenance sprint
        </button>
      </div>
      <div className="rdScroll">
        <div className="rdGraph" style={{ height }}>
          <svg
            viewBox={"0 0 400 " + height}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {list.flatMap((x) =>
              x.requires
                .map(project)
                .filter((y) => y.system === i)
                .map((y) => {
                  const a = 104 * y.col + 88,
                    b = 104 * x.col,
                    start = 90 * y.row + 40,
                    end = 90 * x.row + 40;
                  const bend = list.some(
                    (p) => p.row === y.row && p.col > y.col && p.col < x.col,
                  )
                    ? a
                    : b - 16;
                  return (
                    <path
                      key={x.id + y.id}
                      className={g.rd.done[y.id] ? "done" : ""}
                      d={
                        "M" +
                        a +
                        " " +
                        start +
                        " H" +
                        bend +
                        " C" +
                        (bend + 8) +
                        " " +
                        start +
                        " " +
                        (bend + 8) +
                        " " +
                        end +
                        " " +
                        (bend + 16) +
                        " " +
                        end +
                        " H" +
                        b
                      }
                    />
                  );
                }),
            )}
          </svg>
          {list.map((x) => {
            const id = x.id,
              done = g.rd.done[id],
              active = s.active === id,
              index = s.queue.indexOf(id);
            const missing = chain(id).length - 1;
            return (
              <button
                key={id}
                style={{ left: x.col * 26 + "%", top: x.row * 90, height: 80 }}
                className={
                  "rdNode" +
                  (done
                    ? " done"
                    : active || index >= 0
                      ? " active"
                      : missing > 0
                        ? " shut"
                        : "") +
                  (s.selected === id ? " picked" : "")
                }
                onClick={() => pick(id)}
              >
                <span>
                  {done ? (
                    <Check size={14} />
                  ) : active ? (
                    <Hammer size={14} />
                  ) : missing > 0 ? (
                    <LockKeyhole size={13} />
                  ) : null}
                  <b>{x.name}</b>
                </span>
                <em>
                  {done
                    ? "Delivered"
                    : active
                      ? "In development"
                      : index >= 0
                        ? "Queued · #" + (index + 1)
                        : missing > 0
                          ? "Needs " + missing + " more"
                          : weeks(Math.ceil(weeksOf(g, x) / rate())) +
                            " · " +
                            short(x.cost)}
                </em>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
function Detail() {
  const id = s.selected,
    x = project(id),
    add = chain(id),
    active = s.active === id,
    index = s.queue.indexOf(id);
  const row = forecast(add).find((r) => r.id === id);
  const replacement = s.queue.map((key) => (key === s.replace ? id : key));
  const canReplace = add.length > 0 && valid(replacement);
  const eta =
    s.replace && canReplace
      ? forecast([], replacement).find((r) => r.id === id)
      : row;
  const sprint = isSprint(id);
  const fee = fees(add);
  const dependent = s.queue.find((key) => project(key).requires.includes(id));
  return (
    <aside className="box rdDetail">
      <small>{systems[x.system].name}</small>
      <h3>{sprint ? "Maintenance sprint" : x.name}</h3>
      {sprint ? (
        <p>
          Tech debt{" "}
          <b className="good">
            {Math.round(g.rd.systems[x.system].debt)} →{" "}
            {Math.max(0, Math.round(g.rd.systems[x.system].debt) - x.debt)}
          </b>{" "}
          at today's levels. +{x.quality} quality. Repeat after delivery.
        </p>
      ) : (
        <ul>
          {gains(g, x).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      {row ? (
        <>
          <dl>
            <dt>{active ? "Time left" : "Work time"}</dt>
            <dd>{weeks(eta.duration)}</dd>
            <dt>Delivery from today</dt>
            <dd>
              {blocked() && !active && !s.replace ? "On hold" : weeks(eta.days)}
            </dd>
            <dt>{active ? "Paid at start" : "Start fee"}</dt>
            <dd>{money(x.cost)}</dd>
            {!sprint && (
              <>
                <dt>Upkeep after delivery</dt>
                <dd>{money(x.cost * g.p.maintenance)}/yr</dd>
              </>
            )}
            <dt>On-time chance</dt>
            <dd>
              {active && s.extra
                ? "In rework"
                : staff()
                  ? pct(successChance(g, x, 1))
                  : "—"}
            </dd>
          </dl>
          {!(active && s.extra) && (
            <p>
              <Clock3 size={13} /> Setback · +{delay(x)} wk, no extra fee
            </p>
          )}
          {s.replace ? (
            <>
              <p className="amber">
                Replacing {title(s.replace)}.{" "}
                {canReplace
                  ? ""
                  : "Choose an available project that fits this position."}
              </p>
              <button
                className="primary"
                disabled={!canReplace}
                onClick={() =>
                  update(replacement, "Backlog updated. No fee charged.")
                }
              >
                Replace project
              </button>
              <button
                className="secondary"
                onClick={() => {
                  s.replace = null;
                  render();
                }}
              >
                Cancel
              </button>
            </>
          ) : active ? (
            <p className="good">Started · Position locked</p>
          ) : index >= 0 ? (
            <>
              {dependent ? (
                <p>Remove {title(dependent)} first.</p>
              ) : (
                <button
                  className="secondary"
                  onClick={() =>
                    update(edit(index, 0), title(id) + " removed.")
                  }
                >
                  Remove from backlog
                </button>
              )}
            </>
          ) : (
            <>
              {add.length > 1 && (
                <p>
                  Add first, in order{" "}
                  <b>{add.slice(0, -1).map(title).join(" → ")}</b>. Fees total{" "}
                  {money(fee)} including this project.
                </p>
              )}
              {fees(s.queue) + fee > g.cash && (
                <p className="amber">
                  Planned fees exceed current cash. Work waits if funds run
                  short.
                </p>
              )}
              <button
                className="primary"
                onClick={() =>
                  update(
                    [...s.queue, ...add],
                    title(id) + " queued · No charge until work starts.",
                  )
                }
              >
                <Plus size={16} />
                {add.length > 1
                  ? "Add " + add.length + " projects"
                  : "Add to backlog"}
              </button>
            </>
          )}
        </>
      ) : (
        <p className="good">Delivered {date(g.rd.done[id])}</p>
      )}
      {index >= 0 && (
        <button
          className="link"
          onClick={() => document.querySelector(".page").scrollTo(0, 0)}
        >
          View backlog · #{index + 1}
        </button>
      )}
      {!!x.requires.length && (
        <p>
          Requires{" "}
          {x.requires.map((key) => (
            <button key={key} className="link" onClick={() => pick(key)}>
              {title(key)}{" "}
              {g.rd.done[key]
                ? "✓"
                : s.active === key
                  ? "(active)"
                  : s.queue.includes(key)
                    ? "(#" + (s.queue.indexOf(key) + 1) + ")"
                    : ""}
            </button>
          ))}
        </p>
      )}
      {!sprint && <p>{x.info}</p>}
    </aside>
  );
}
function App() {
  render = useReducer((n) => n + 1, 0)[1];
  const current = s.mode === "Current UI";
  return (
    <>
      <div style={{ display: "contents" }} inert>
        <Header />
      </div>
      <aside className="management" inert>
        <nav>
          <small>Management</small>
          {nav.map((Icon, i) => (
            <button
              key={i}
              className={i === 9 ? "current" : ""}
              data-group-start={[1, 4, 8].includes(i) || undefined}
            >
              <Icon />
              {labels[i]}
              {i === 9 &&
              (current || blocked() || (!staff() && scheduled().length > 0)) ? (
                <b>1</b>
              ) : null}
            </button>
          ))}
        </nav>
        <div className="sideEnd">
          {[Trophy, ChartNoAxesCombined, FileChartColumn, Award, BookOpen].map(
            (Icon, i) => (
              <button key={i}>
                <Icon size={17} />
                {
                  [
                    "Leaderboards",
                    "Company timeline",
                    "Annual reports",
                    "Achievements",
                    "Field guide",
                  ][i]
                }
              </button>
            ),
          )}
        </div>
      </aside>
      <div className="gameWorkspace">
        <main>
          <div className="page">
            <div className="pageHeading">
              <h1>Research &amp; development</h1>
              <div className="demo">
                <small>Prototype</small>
                <select
                  aria-label="Preview scenario"
                  value={s.mode}
                  onChange={(e) => reset(e.target.value)}
                >
                  {modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                {!current && (
                  <button
                    className="secondary"
                    onClick={() => {
                      advance(1);
                      render();
                    }}
                  >
                    +1 day
                  </button>
                )}
                {!current && (
                  <button
                    className="secondary nextWeek"
                    onClick={() => {
                      advance(7);
                      render();
                    }}
                  >
                    +1 week <ArrowRight size={14} />
                  </button>
                )}
                <IconButton
                  icon={RotateCcw}
                  label="Reset preview"
                  action={() => reset(s.mode)}
                />
              </div>
            </div>
            {current ? (
              <div inert>
                <Research />
              </div>
            ) : (
              <div className="research proposed">
                <Backlog />
                {s.replace && (
                  <div className="swapNote">
                    <RefreshCw size={15} /> Choose a replacement for{" "}
                    {title(s.replace)} below.
                    <button
                      className="link"
                      onClick={() => {
                        s.replace = null;
                        render();
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
                <div className="rdSplit">
                  <div className="rdLanes">
                    {systems.map((sys, i) => (
                      <Lane key={i} i={i} />
                    ))}
                  </div>
                  <Detail />
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
      <footer>
        <button inert>
          <Radio size={18} />
          Live news
        </button>
        <div className="feed" aria-live="polite">
          <span>
            {current ? "Time is paused. Choose the Q2 2025 roadmap." : s.news}
          </span>
        </div>
        <button inert>
          <History size={17} />
        </button>
      </footer>
    </>
  );
}
const initial = new URLSearchParams(location.search).get("view");
scenario(modes.includes(initial) ? initial : "Backlog");
createRoot(document.getElementById("root")).render(<App />);
