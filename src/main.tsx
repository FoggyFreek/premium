import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/special-elite/latin-400.css";
import "@fontsource/im-fell-english-sc/latin-400.css";
import {
  Map,
  Tags,
  SlidersHorizontal,
  FileSearch,
  UsersRound,
  ChartNoAxesCombined,
  Handshake,
  Database,
  Settings,
  LockKeyhole,
  CalendarDays,
  Pause,
  Wallet,
  ShieldCheck,
  Star,
  Landmark,
  Radio,
  ChevronUp,
  X,
  History,
  Clock,
  ChevronDown,
  FileChartColumn,
  Building2,
  BookOpen,
  ChevronRight,
} from "lucide-react";
import {
  useGame,
  screen,
  speed,
  changeSpeed,
  dispatch,
  go,
  money,
  date,
  pct,
  restart,
  telemetry,
  storageWarning,
  city,
} from "./store";
import {
  balance,
  incurred,
  combined,
  ratio,
  mood,
  events,
  world,
} from "./engine/model";
import { Country } from "./Map";
import { DailyPaper } from "./DailyPaper";
import { paperDue } from "./engine/marketNews";
import { openAlerts } from "./engine/analytics";
import {
  Products,
  Underwriting,
  Claims,
  Workforce,
  Investments,
  Partners,
  DataRoom,
} from "./Panels";
import { Statement, type Section } from "./Statement";
import "./style.css";

const menu = [
  "Country",
  "Products & pricing",
  "Underwriting",
  "Claims & fraud",
  "Workforce",
  "Investments",
  "Partners & offers",
  "Data room",
];
const icons = [
  Map,
  Tags,
  SlidersHorizontal,
  FileSearch,
  UsersRound,
  ChartNoAxesCombined,
  Handshake,
  Database,
];
const panels = [
  Country,
  Products,
  Underwriting,
  Claims,
  Workforce,
  Investments,
  Partners,
  DataRoom,
];
function Header({ settings }: { settings: () => void }) {
  const g = useGame(),
    solv = ratio(g),
    state = mood(g);
  return (
    <header>
      <div className="brand">
        <img src="/shield.svg" />
        PREMIUM
      </div>
      <div className="date">
        <CalendarDays />
        {date(g.day)}
      </div>
      <div className="speed">
        {[0, 1, 2, 4].map((n) => (
          <button
            key={n}
            title={n ? n + "× speed" : "Pause"}
            className={speed === n ? "on" : ""}
            onClick={() => changeSpeed(n)}
          >
            {n ? n + "×" : <Pause size={15} fill="currentColor" />}
          </button>
        ))}
      </div>
      <div className="mobileRatio">
        Combined {g.y.premium ? pct(combined(g.y)!) : "— %"}
      </div>
      <div className="stats">
        <div>
          <Wallet />
          <div>
            <small>Cash</small>
            <strong>
              {Math.abs(g.cash) >= 1e6
                ? "€" + (g.cash / 1e6).toFixed(2) + "M"
                : money(g.cash, true)}
            </strong>
          </div>
        </div>
        <div>
          <ShieldCheck />
          <div>
            <small>Solvency</small>
            <strong className={solv < g.p.warning ? "bad" : "good"}>
              {Math.round(solv)}%{solv < g.p.warning ? " Low" : ""}
            </strong>
          </div>
        </div>
        <div>
          <Star />
          <div>
            <small>Reputation</small>
            <strong>
              {Math.round(g.rep)}
              <em> / 100</em>
            </strong>
          </div>
        </div>
        <div>
          <Landmark />
          <div>
            <small>Regulator</small>
            <strong className={state === "Calm" ? "good" : "bad"}>
              <i className="dot" />
              {state}
            </strong>
          </div>
        </div>
      </div>
      <button className="settings" title="Game settings" onClick={settings}>
        <Settings size={19} />
      </button>
    </header>
  );
}
function Sidebar({
  show,
  statement,
}: {
  show: (name: string) => void;
  statement: (focus?: Section) => void;
}) {
  const g = useGame(),
    y = g.y,
    cr = combined(y) ?? 0;
  const alerts = [
    0,
    0,
    g.desk.pending.length,
    g.queue.length,
    0,
    0,
    g.offers.filter((o) => o.arrives <= g.day && o.state === "pending").length,
    g.teams[3].count ? openAlerts(g).length : 0,
  ];
  return (
    <aside>
      <nav>
        <small>Management</small>
        {menu.map((name, i) => {
          const Icon = icons[i];
          return (
            <button
              key={name}
              aria-label={name}
              title={i && g.office === -1 ? "Open an office to unlock" : name}
              onClick={() => go(i)}
              className={screen === i ? "current" : ""}
              disabled={i !== 0 && g.office === -1}
            >
              <Icon />
              <span>{name}</span>
              {i !== 0 && g.office === -1 ? (
                <LockKeyhole className="lock" />
              ) : (
                !!alerts[i] && <b>{alerts[i]}</b>
              )}
            </button>
          );
        })}
      </nav>
      <div className="sideEnd">
        <div className="finance">
          <small>
            Financials <em>YTD</em>
          </small>
          {(
            [
              ["premium", "Premium", y.premium, "Earned premium by product"],
              ["incurred", "Incurred", incurred(y), "Claims incurred by product"],
              ["costs", "Costs", y.costs, "Costs by category"],
            ] as const
          ).map(([key, label, value, title]) => (
            <button
              key={key}
              title={title}
              onClick={() => statement(key)}
            >
              {label}
              <span className={key === "premium" ? "good" : ""}>
                {money(value, true)}
                <ChevronRight size={13} />
              </span>
            </button>
          ))}
          <div
            className="ratio"
            title="(Incurred claims + costs) / earned premium"
          >
            Combined ratio{" "}
            <strong className={cr > 100 ? "bad" : ""}>
              {y.premium ? pct(cr) : "— %"}
            </strong>
          </div>
          <div className="meter">
            <i style={{ width: Math.min(100, Math.max(0, cr) / 1.5) + "%" }} />
          </div>
        </div>
        <button title="Annual reports" onClick={() => show("Annual reports")}>
          <FileChartColumn size={17} />
          Annual reports {g.reports.length || ""}
        </button>
        <button title="Field guide" onClick={() => show("Field guide")}>
          <BookOpen size={17} />
          Field guide
        </button>
      </div>
    </aside>
  );
}
function Decisions() {
  const g = useGame(),
    [mini, minimize] = useState(false);
  const current = g.cards[0];
  if (!current) return null;
  const card = events.cards[current.type];
  return (
    <div className="decisions">
      <button onClick={() => minimize(!mini)}>
        <Clock size={17} />
        {current.due - g.day} days left · {g.cards.length} pending{" "}
        {mini ? <ChevronUp /> : <ChevronDown />}
      </button>
      {!mini && (
        <>
          <h2>{current.title}</h2>
          <p>{card.body}</p>
          {card.options.map((o, i) => {
            const e = events.choices[i];
            return (
              <button
                key={i}
                onClick={() =>
                  dispatch({ kind: "respond", id: current.id, choice: i })
                }
              >
                {o}
                <small>
                  {i === card.default
                    ? "Default"
                    : (e.cost > 0 ? "Cost " : "Earn ") +
                      money(
                        Math.abs(e.cost * g.p.responseCost * card.impact),
                        true,
                      )}
                </small>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
function Dialog({
  close,
  name,
  focus,
}: {
  close: () => void;
  name: string;
  focus?: Section;
}) {
  const g = useGame(),
    [seed, setSeed] = useState(g.seed),
    [confirm, ask] = useState(false),
    [search, filter] = useState("");
  const [reportId, pick] = useState(g.reports.length - 1);
  const y = g.reports[reportId];
  function download() {
    const link = document.createElement("a");
    link.download = "premium-" + g.seed + ".json";
    link.href = URL.createObjectURL(
      new Blob([telemetry()], { type: "application/json" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={"dialog" + (name === "Financial statement" ? " wide" : "")}
      >
        <button className="close" onClick={close}>
          <X />
        </button>
        <h2>{name}</h2>
        {name === "Game settings" && (
          <>
            <p>
              {storageWarning ||
                "This company saves automatically in this browser."}
            </p>
            <p>
              Seed {g.seed} · Balance {g.balanceVersion}
            </p>
            <button className="secondary" onClick={download}>
              Export playtest telemetry
            </button>
            <h3>New company</h3>{g.balanceVersion!==balance.version&&<p>This save keeps its original rates. New companies start with balance {balance.version}.</p>}
            <label>
              World seed
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(+e.target.value)}
              />
            </label>
            {confirm && (
              <p>Starting again will replace this company’s local save.</p>
            )}
            <button
              className="primary"
              onClick={() => {
                if (!confirm) ask(true);
                else {
                  restart(seed);
                  close();
                }
              }}
            >
              {confirm ? "Replace save and restart" : "Start new game"}
            </button>
            {import.meta.env.DEV && (
              <p>Ctrl + Shift + B opens balance controls.</p>
            )}
          </>
        )}
        {name === "Field guide" && (
          <>
            <h3>Found your company</h3>
            <p>
              Compare the four cities, then open an office. Your clock starts at
              1×. Use Space to pause. Each year lasts {g.p.minutes} minutes.
            </p>
            <h3>Write policies</h3>
            <p>
              Launch cover in Products & pricing. Hire claims handlers in
              Workforce before the queue grows. Study trends in the data room
              and add locks, trackers or exclusions when claims rise. Analysts
              flag unusual patterns and unlock map layers.
            </p>
            <h3>Protect your capital</h3>
            <p>
              Combined ratio = (incurred claims + costs) / earned premium. Below
              100% is an underwriting profit. Keep solvency above {g.p.solvency}
              % to stay in business. Investments can help.
            </p>
            <h3>Respond in time</h3>
            <p>
              The clock continues while decisions are open. Default choices
              apply when deadlines expire. A run lasts {g.p.years} years unless
              your company fails or is taken over.
            </p>
          </>
        )}
        {name === "Financial statement" && <Statement focus={focus} />}
        {name === "News archive" && g.news.map((n, i) => <p key={i}>{n}</p>)}
        {name === "Annual reports" &&
          (!y ? (
            <p>Your first report will be published at the end of the year.</p>
          ) : (
            <>
              <select value={reportId} onChange={(e) => pick(+e.target.value)}>
                {g.reports.map((r, i) => (
                  <option value={i} key={i}>
                    {2024 + r.year} annual report
                  </option>
                ))}
              </select>
              {Object.entries(y)
                .slice(1)
                .map(([k, v]) => (
                  <label key={k}>
                    {k === "claims"
                      ? y.paid == null
                        ? "Claims paid (legacy)"
                        : "Claims incurred"
                      : k === "paid"
                        ? "Claims paid"
                        : k}
                    <strong>
                      {v === null
                        ? "—"
                        : ["combined", "share", "fraud", "solvency"].includes(k)
                          ? k === "combined" && !y.premium
                            ? "—"
                            : pct(+v)
                          : [
                                "claims",
                                "paid",
                                "costs",
                                "cash",
                                "profit",
                                "investments",
                                "capital",
                                "premium",
                              ].includes(k)
                            ? money(+v)
                            : k === "step"
                              ? world.steps[+v]
                              : v || "—"}
                    </strong>
                  </label>
                ))}
            </>
          ))}
        {name === "Balance controls" && import.meta.env.DEV && (
          <>
            <p>
              Changes apply to this company. Opening and population values apply
              during setup.
            </p>
            {g.office >= 0 && (
              <button
                className="secondary"
                onClick={() => {
                  if (!confirm) ask(true);
                  else {
                    restart(g.seed, g.p);
                    close();
                  }
                }}
              >
                {confirm
                  ? "Confirm replacement of current save"
                  : "Restart with tuned values"}
              </button>
            )}
            <input
              placeholder="Filter parameters"
              onChange={(e) => filter(e.target.value)}
            />
            {Object.entries(balance.values)
              .filter(([k, v]) =>
                (k + " " + v.comment)
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map(([k, v]) => (
                <label key={k}>
                  <div>
                    {k}
                    <p>
                      {v.comment} ({v.min} – {v.max})
                    </p>
                  </div>
                  <input
                    type="number"
                    key={k}
                    min={v.min}
                    max={v.max}
                    step="any"
                    defaultValue={g.p[k]}
                    onBlur={(e) => {
                      dispatch({
                        kind: "tune",
                        key: k,
                        value: +e.target.value,
                      });
                      e.target.value = String(g.p[k]);
                    }}
                  />
                </label>
              ))}
          </>
        )}
        {name === g.ending && (
          <>
            <p>
              Your run ended on {date(g.day)}. Capital{" "}
              {money(g.reports.at(-1)?.capital ?? 0)} · Reputation{" "}
              {Math.round(g.rep)} · Ethics {Math.round(g.ethics)}.
            </p>
            <button className="primary" onClick={close}>
              Review company
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function App() {
  const g = useGame(),
    [dialog, show] = useState(""),
    [focus, setFocus] = useState<Section>(),
    Panel = panels[screen];
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") show("");
      if (import.meta.env.DEV && e.ctrlKey && e.shiftKey && e.code === "KeyB") {
        e.preventDefault();
        show("Balance controls");
      }
      if (e.code === "Space" && e.target === document.body) {
        e.preventDefault();
        changeSpeed(speed ? 0 : 1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (g.ending) show(g.ending);
  }, [g.ending]);
  return (
    <>
      <Header settings={() => show("Game settings")} />
      <Sidebar
        show={show}
        statement={(section) => {
          setFocus(section);
          show("Financial statement");
        }}
      />
      <main>
        {screen === 0 ? (
          <Country key={g.seed} />
        ) : (
          <div className="page">
            <div className="pageHeading">
              <h1>{menu[screen]}</h1>
              <span>
                <Building2 size={16} /> {city(g.office)} HQ ·{" "}
                {g.policies.toLocaleString()}{" "}
                policies
              </span>
            </div>
            <Panel />
          </div>
        )}
        {g.cards.length > 0 && !g.ending && <Decisions />}
        {g.ending && (
          <button className="end" onClick={() => show("Game settings")}>
            {g.ending} · Start new game
          </button>
        )}
      </main>
      <footer>
        <button onClick={() => show("News archive")}>
          <Radio size={18} />
          Live news
        </button>
        <div className="feed" aria-live="polite">
          {g.news.map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
        <button title="News archive" onClick={() => show("News archive")}>
          <History size={17} />
        </button>
      </footer>
      {dialog && (
        <Dialog close={() => show("")} name={dialog} focus={focus} />
      )}
      {paperDue(g) && <DailyPaper />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
