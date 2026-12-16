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
  Hammer,
  Settings,
  Trophy,
  LockKeyhole,
  CalendarDays,
  Pause,
  Wallet,
  ShieldCheck,
  ShieldPlus,
  Star,
  Landmark,
  Radio,
  X,
  History,
  FileChartColumn,
  Building2,
  BookOpen,
  ChevronRight,
} from "lucide-react";
import {
  useGame,
  screen,
  speed,
  reviewing,
  changeSpeed,
  editionDue,
  dispatch,
  go,
  money,
  date,
  pct,
  archiveStatus,
  retryArchive,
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
} from "./engine/model";
import { Country } from "./Map";
import { DailyPaper } from "./DailyPaper";
import { AuditNotice, Findings } from "./AuditNotice";
import { RoutineDecision, StandingResponses } from "./Decisions";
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
import { Research, RoadmapNotice } from "./Research";
import { dataDown, roadmapDue } from "./engine/systems";
import { Reinsurance } from "./Reinsurance";
import { CampaignCenter, sections, scoreMoney } from "./CampaignCenter";
import { totals, result } from "./engine/campaign";
import "./style.css";
import "./campaign.css";
import "./reinsurance.css";
import { AnnualReports } from "./AnnualReports";
import { CompanyTimeline } from "./CompanyTimeline";
import { lastDay } from "./engine/journal";
import "./timeline.css";
import "./annual.css";

const menu = [
  "Country",
  "Products & pricing",
  "Underwriting",
  "Claims & fraud",
  "Workforce",
  "Investments",
  "Partners & offers",
  "Data room",
  "Research & development",
  "Reinsurance",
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
  Hammer,
  ShieldPlus,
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
  Research,
  Reinsurance,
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
        {date(lastDay(g))}
      </div>
      <div className="speed">
        {[0, 1, 2, 4].map((n) => (
          <button
            key={n}
            title={n ? n + "× speed" : "Pause"}
            className={(reviewing !== null ? 0 : speed) === n ? "on" : ""}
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
            <small title="Goodwill above 50 fades monthly. See the quarterly breakdown in Claims & fraud.">
              Reputation
            </small>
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
    g.teams[3].count && !dataDown(g) ? openAlerts(g).length : 0,
    // Open decisions: a roadmap to choose and systems that are down.
    Number(roadmapDue(g)) + g.rd.systems.filter((s) => s.outage).length,
    Number(
      !g.ending &&
        g.day % 365 >= 335 &&
        g.period + 1 < g.p.years &&
        !g.reinsurance.next.xl &&
        !g.reinsurance.next.stop &&
        g.annual > 0,
    ),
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
              [
                "incurred",
                "Incurred",
                incurred(y),
                "Claims incurred by product",
              ],
              ["costs", "Costs", y.costs, "Costs by category"],
            ] as const
          ).map(([key, label, value, title]) => (
            <button key={key} title={title} onClick={() => statement(key)}>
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
        <button
          className="boardLink"
          title="Leaderboards and company history"
          onClick={() => show("Leaderboards")}
        >
          <Trophy size={17} />
          <span>
            Leaderboards
            <em>
              {g.campaign?.years}y · {money(totals(g).profit, true)} net
            </em>
          </span>
        </button>
        <button title="Company timeline" onClick={() => show("Company timeline")}>
          <ChartNoAxesCombined size={17} /> Company timeline
        </button>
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
function Dialog({
  show,
  close,
  name,
  focus,
}: {
  show: (name: string) => void;
  close: () => void;
  name: string;
  focus?: Section;
}) {
  const g = useGame(),
    audit = g.audit.reports.at(-1),
    [search, filter] = useState("");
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
        className={
          "dialog" +
          (name === "Annual reports" || name === "Financial statement" || name === "Company timeline"
            ? " annualDialog"
            : "")
        }
      >
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        <h2>{name}</h2>
        {name === "Game settings" && (
          <>
            <p>
              {storageWarning || "Autosaved in this browser."}
            </p>
            <p>
              Seed {g.seed} · Balance {g.balanceVersion}
            </p>
            <button className="secondary" onClick={download}>
              Export playtest telemetry
            </button>
            <StandingResponses />
            <h3>{g.campaign?.name}</h3>
            <p>
              {g.campaign?.mode} · {g.p.years} years ·{" "}
              {scoreMoney(totals(g).profit)} cumulative net profit
            </p>
            {g.campaign?.mode === "ranked" && (
              <p>
                {scoreMoney(totals(g).underwriting)} underwriting profit ·{" "}
                {g.policies.toLocaleString()} active policies.{" "}
                {g.reports.some(r => r.premium <= 0)
                  ? "Unranked · A year ended without earned premiums."
                  : "Earn premiums each year and finish with active policies and positive underwriting profit to rank."}
              </p>
            )}
            {sections.map((key, i) => (
              <button
                key={key}
                className={i ? "secondary" : "primary"}
                onClick={() => show(key)}
              >
                {key}
              </button>
            ))}
            {import.meta.env.DEV && g.campaign?.mode === "sandbox" && (
              <p>Ctrl + Shift + B opens balance controls.</p>
            )}
          </>
        )}
        {name === "Field guide" && (
          <>
            <details className="gameNotes">
              <summary>Found your company</summary>
              <p>
              Compare the four cities, then open an office. Your clock starts at
              1×. Use Space to pause. Each year lasts {g.p.minutes} minutes.
            </p>
            </details>
            <details className="gameNotes">
              <summary>Decisions</summary>
              <p>
              Open routine requests beside Live news. If time runs out, the
              default response applies. You can repeat a choice automatically
              and cancel it in Game settings. Emergencies pause the clock until
              you choose a response in The Daily Paper.
            </p>
            </details>
            <details className="gameNotes">
              <summary>Quarterly results</summary>
              <p>
              Check Claims &amp; fraud or the roadmap for the last eight
              quarters. Review losses avoided, claims service and projected
              sales. Above 50, reputation fades each month and good service
              earns less credit. False flags, slow payments and long waits still
              hurt in full.
            </p>
            </details>
            <details className="gameNotes">
              <summary>Write policies</summary>
              <p>
              Launch cover in Products & pricing. Hire claims handlers in
              Workforce before the queue grows. Study trends in the data room
              and add locks, trackers or exclusions when claims rise. Analysts
              flag unusual patterns and unlock map layers.
            </p>
            </details>
            <details className="gameNotes">
              <summary>Develop your systems</summary>
              <p>
              You start with basic policy, fraud, office and data systems. Hire
              developers in Research & development and choose a roadmap each
              quarter; the clock waits until you do. Projects make teams faster,
              catch more fraud and open data room features. Neglected systems
              build up technical debt, which leads to disruptions and data
              breaches.
            </p>
            </details>
            <details className="gameNotes">
              <summary>Protect your capital</summary>
              <p>
              Combined ratio = (incurred claims + costs) / earned premium. Below
              100% is an underwriting profit. Keep solvency above {g.p.solvency}
              % to stay in business. Investments can help.
            </p>
            </details>
            <details className="gameNotes">
              <summary>Respond in time</summary>
              <p>
              The clock continues while decisions are open. Default choices
              apply when deadlines expire. A run lasts {g.p.years} years unless
              your company fails or is taken over.
            </p>
            </details>
          </>
        )}
        {name === "Financial statement" && <Statement focus={focus} />}
        {name === "News archive" && g.news.map((n, i) => <p key={i}>{n}</p>)}
        {name === "Annual reports" && <AnnualReports game={g} />}
        {name === "Company timeline" && <CompanyTimeline game={g} />}
        {name === "Balance controls" && import.meta.env.DEV && (
          <>
            <p>
              Changes apply to this company. Opening and population values apply
              during setup.
            </p>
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
                    disabled={k === "years"}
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
            {g.audit.reports.at(-1)?.outcome === "Licence revoked" && (
              <>
                <p>A second audit found new violations after your warning.</p>
                <Findings report={g.audit.reports.at(-1)!} />
              </>
            )}
            <p>
              Your run ended on {date(Math.max(0, g.day - 1))}. Capital{" "}
              {money(g.reports.at(-1)?.capital ?? 0)} · Reputation{" "}
              {Math.round(g.rep)} · Ethics {Math.round(g.ethics)}.
            </p>
            <h3>
              {g.campaign?.name} · {scoreMoney(totals(g).profit)}
            </h3>
            <p>
              Cumulative net profit · {g.p.years} years ·{" "}
              {result(g).eligible ? "Ranked" : result(g).reason}
            </p>
            {audit?.final && (
              <p>
                Final audit · {audit.outcome} · Insider access on{" "}
                {audit.final.insiderDays} days · Fine{" "}
                {money(audit.final.fine)}
              </p>
            )}
            <p role="status">
              {archiveStatus === "saved"
                ? "Saved to local company history"
                : archiveStatus === "failed"
                  ? "Could not archive this company"
                  : "Archiving final state·"}
            </p>
            {archiveStatus === "failed" && (
              <button className="secondary" onClick={retryArchive}>
                Retry archive
              </button>
            )}
            <div className="endingActions">
              <button className="secondary" onClick={() => show("Company timeline")}>
                Company timeline
              </button>
              <button className="secondary" onClick={() => show("Leaderboards")}>
                Leaderboards
              </button>
              <button className="primary" onClick={close}>
                Review company
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
function App() {
  const g = useGame(),
    [dialog, setDialog] = useState(g.campaign ? "" : "New company"),
    [focus, setFocus] = useState<Section>(),
    Panel = panels[screen];
  function show(name: string) {
    if ((sections.includes(name) || name === "Company timeline") && speed) changeSpeed(0);
    setDialog(name);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (sections.includes(dialog)) return;
      if (e.key === "Escape") show("");
      if (
        g.campaign?.mode === "sandbox" &&
        !g.ending &&
        import.meta.env.DEV &&
        e.ctrlKey &&
        e.shiftKey &&
        e.code === "KeyB"
      ) {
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
  }, [dialog, g]);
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
          <Country key={g.campaign?.id ?? g.seed} />
        ) : (
          <div className="page" key={screen}>
            <div className="pageHeading">
              <h1>{menu[screen]}</h1>
              <span>
                <Building2 size={16} /> {city(g.office)} HQ ·{" "}
                {g.policies.toLocaleString()} policies
              </span>
            </div>
            <Panel />
          </div>
        )}
        {roadmapDue(g) && screen !== 8 && <RoadmapNotice low={screen !== 0} />}
        {g.ending && (
          <button className="end" onClick={() => show("New company")}>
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
        {!g.ending && g.cards.length > 0 && !editionDue(g) && (
          <RoutineDecision key={g.cards[0].id} card={g.cards[0]} />
        )}
        <button title="News archive" onClick={() => show("News archive")}>
          <History size={17} />
        </button>
      </footer>
      {sections.includes(dialog) ? (
        <CampaignCenter initial={dialog} close={() => show("")} />
      ) : (
        dialog && (
          <Dialog
            show={show}
            close={() => show("")}
            name={dialog}
            focus={focus}
          />
        )
      )}
      {g.audit.pending && !g.ending ? (
        <AuditNotice close={() => show("")} />
      ) : (
        !g.ending && editionDue(g) && <DailyPaper />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
