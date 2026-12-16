import { type ComponentType, useEffect, useRef, useState } from "react";
import { canAdjust } from "./engine/partners";
import {
  type LucideIcon,
  Ellipsis,
  Map as MapIcon,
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
  Megaphone,
  Star,
  Landmark,
  Radio,
  X,
  History,
  FileChartColumn,
  Building2,
  BookOpen,
  ChevronRight,
  ChevronDown,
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
  type Game,
  world,
  balance,
  incurred,
  combined,
  ratio,
  mood,
} from "./engine/model";
import { Screen, screenNames, type ScreenId } from "./screens";
import { salary } from "./engine/markets";
import { Country } from "./Map";
import { NewsArchive } from "./NewsArchive";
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
import { SolvencyBreakdown } from "./SolvencyBreakdown";
import { Research, RoadmapNotice } from "./Research";
import { dataDown, roadmapDue } from "./engine/systems";
import { Prevention } from "./Prevention";
import { needsRenewal, renewalReminderDay } from "./engine/reinsurance";
import { Reinsurance } from "./Reinsurance";
import { CampaignCenter } from "./CampaignCenter";
import { scoreMoney, sections } from "./campaignUi";
import { totals, result } from "./engine/campaign";
import { AnnualReports } from "./AnnualReports";
import { CompanyTimeline } from "./CompanyTimeline";
import { lastDay } from "./engine/journal";

type ManagementPanel = {
  icon: LucideIcon;
  component: ComponentType;
  heading?: string;
  alerts?: (game: Game) => number;
};

const panels: Record<ScreenId, ManagementPanel> = {
  [Screen.Country]: { icon: MapIcon, component: Country },
  [Screen.Products]: { icon: Tags, component: Products },
  [Screen.Underwriting]: {
    icon: SlidersHorizontal,
    component: Underwriting,
    alerts: (g) => g.desk.pending.length,
  },
  [Screen.Claims]: {
    icon: FileSearch,
    component: Claims,
    alerts: (g) => g.queue.length,
  },
  [Screen.Workforce]: { icon: UsersRound, component: Workforce },
  [Screen.Investments]: { icon: ChartNoAxesCombined, component: Investments },
  [Screen.Partners]: {
    icon: Handshake,
    component: Partners,
    alerts: (g) =>
      g.offers.filter((o,i) => (o.arrives <= g.day && o.state === "pending") || canAdjust(g,i))
        .length,
  },
  [Screen.DataRoom]: {
    icon: Database,
    component: DataRoom,
    alerts: (g) =>
      g.teams[3].count && !dataDown(g) ? openAlerts(g).length : 0,
  },
  [Screen.Research]: {
    icon: Hammer,
    component: Research,
    alerts: (g) =>
      Number(roadmapDue(g)) + g.rd.systems.filter((s) => s.outage).length,
  },
  [Screen.Reinsurance]: {
    icon: ShieldPlus,
    component: Reinsurance,
    alerts: (g) =>
      Number(!g.ending && g.day % 365 >= renewalReminderDay && needsRenewal(g)),
  },
  [Screen.Campaigns]: {
    icon: Megaphone,
    component: Prevention,
    heading: "Prevention campaigns",
    alerts: (g) => g.prevention.filter((r) => r.launched && !r.finished).length,
  },
};

const navigationOrder = [
  Screen.Country,
  Screen.Products,
  Screen.Partners,
  Screen.Campaigns,
  Screen.Underwriting,
  Screen.Claims,
  Screen.Reinsurance,
  Screen.Investments,
  Screen.Workforce,
  Screen.Research,
  Screen.DataRoom,
];

function Header({
  show,
  statement,
}: {
  show: (name: string) => void;
  statement: (focus?: Section) => void;
}) {
  const g = useGame(),
    y = g.y,
    cr = combined(y) ?? 0,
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
      <div className="finance" id="financials" popover="auto">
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
            popoverTarget="financials"
            popoverTargetAction="hide"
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
        <button
          className="financialStat"
          popoverTarget="financials"
          title="Year-to-date financials and combined ratio"
        >
          <span>
            <small>
              Combined <ChevronDown size={12} />
            </small>
            <strong className={cr > 100 ? "bad" : ""}>
              {y.premium ? pct(cr) : "— %"}
            </strong>
          </span>
        </button>
        <button
          className="solvencyStat"
          title="View solvency breakdown"
          aria-haspopup="dialog"
          onClick={() => show("Solvency breakdown")}
        >
          <ShieldCheck />
          <span>
            <small>Solvency</small>
            <strong className={solv < g.p.warning ? "bad" : "good"}>
              {Math.round(solv)}%{solv < g.p.warning ? " Low" : ""}
            </strong>
          </span>
        </button>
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
      <button
        className="settings"
        title="Game settings"
        onClick={() => show("Game settings")}
      >
        <Settings size={19} />
      </button>
    </header>
  );
}
const shortcuts = new Map<ScreenId, string>([
  [Screen.Country, "Country"],
  [Screen.Products, "Products"],
  [Screen.Claims, "Claims"],
  [Screen.Workforce, "Staff"],
]);
const compactNav = window.matchMedia?.(
  "(max-width: 760px), (max-height: 570px)",
);

function Sidebar({ show }: { show: (name: string) => void }) {
  const g = useGame();
  const [compact, setCompact] = useState(compactNav?.matches ?? false);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const resize = () => setCompact(!!compactNav?.matches);
    compactNav?.addEventListener("change", resize);
    return () => compactNav?.removeEventListener("change", resize);
  }, []);

  const counts = new Map(
    navigationOrder.map((id) => [id, panels[id].alerts?.(g) ?? 0]),
  );
  function destination(id: ScreenId, short = false) {
    const Icon = panels[id].icon;
    const name = screenNames[id];
    const count = counts.get(id) ?? 0;
    const locked = id !== Screen.Country && g.office === -1;
    return (
      <button
        key={id}
        aria-label={name}
        aria-description={count ? `${count} alerts` : undefined}
        aria-current={screen === id ? "page" : undefined}
        title={locked ? "Open an office to unlock" : name}
        onClick={() => {
          menu.current?.close();
          go(id);
        }}
        data-group-start={
          id === Screen.Products ||
          id === Screen.Underwriting ||
          id === Screen.Workforce ||
          undefined
        }
        className={screen === id ? "current" : ""}
        disabled={locked}
      >
        <Icon />
        <span>
          {short
            ? shortcuts.get(id)
            : !compact && id === Screen.Research
              ? "R&D"
              : name}
        </span>
        {locked ? <LockKeyhole className="lock" /> : !!count && <b>{count}</b>}
      </button>
    );
  }
  function reference(name: string) {
    menu.current?.close();
    show(name);
  }
  const links = (
    <>
      <nav aria-label="Management">
        {!compact && <small>Management</small>}
        {navigationOrder.map((id) => destination(id))}
      </nav>
      <div className="sideEnd">
        <button
          className="boardLink"
          title="Leaderboards and company history"
          onClick={() => reference("Leaderboards")}
        >
          <Trophy size={17} />
          <span>
            Leaderboards
            <em>
              {g.campaign?.years}y · {money(totals(g).profit, true)} net
            </em>
          </span>
        </button>
        <button
          title="Company timeline"
          onClick={() => reference("Company timeline")}
        >
          <ChartNoAxesCombined size={17} /> Company timeline
        </button>
        <button
          title="Annual reports"
          onClick={() => reference("Annual reports")}
        >
          <FileChartColumn size={17} />
          Annual reports {g.reports.length || ""}
        </button>
        <button title="Field guide" onClick={() => reference("Field guide")}>
          <BookOpen size={17} />
          Field guide
        </button>
      </div>
    </>
  );
  if (!compact) return <aside className="management">{links}</aside>;

  const alerts = navigationOrder.reduce<number>(
    (sum, id) => sum + (shortcuts.has(id) ? 0 : (counts.get(id) ?? 0)),
    0,
  );
  return (
    <aside className="dock">
      <nav aria-label="Quick access">
        {Array.from(shortcuts.keys(), (id) => destination(id, true))}
        <button
          aria-haspopup="dialog"
          aria-label="More"
          aria-description={alerts ? `${alerts} alerts` : undefined}
          className={shortcuts.has(screen) ? "" : "current"}
          onClick={() => menu.current?.showModal()}
        >
          <Ellipsis />
          More
          {!!alerts && <b>{alerts}</b>}
        </button>
      </nav>
      <dialog
        className="screenMenu"
        ref={menu}
        aria-label="All screens"
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div>
          <div className="menuHeading">
            <h2>All screens</h2>
            <button
              aria-label="Close menu"
              onClick={() => menu.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          {links}
        </div>
      </dialog>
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
        role="dialog"
        aria-label={name}
        className={
          "dialog" +
          (name === "Annual reports" ||
          name === "Financial statement" ||
          name === "Company timeline"
            ? " annualDialog"
            : name === "News archive"
              ? " newsArchive"
              : "")
        }
      >
        <button
          className="close"
          aria-label="Close"
          autoFocus={name === "Solvency breakdown" || name === "News archive"}
          onClick={close}
        >
          <X />
        </button>
        {name === "News archive" ? <NewsArchive game={g} /> : <h2>{name}</h2>}
        {name === "Game settings" && (
          <>
            <p>{storageWarning || "Autosaved in this browser."}</p>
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
                {g.reports.some((r) => r.premium <= 0)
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
                Compare the four cities, then open an office. Your clock starts
                at 1×. Use Space to pause. Each year lasts {g.p.minutes}{" "}
                minutes.
              </p>
            </details>
            <details className="gameNotes">
              <summary>Decisions</summary>
              <p>
                Open routine requests beside Live news. If time runs out, the
                default response applies. You can repeat a choice automatically
                and cancel it in Game settings. Emergencies pause the clock
                until you choose a response in The Daily Paper.
              </p>
            </details>
            <details className="gameNotes">
              <summary>Quarterly results</summary>
              <p>
                Check Claims &amp; fraud or the roadmap for the last eight
                quarters. Review losses avoided, claims service and projected
                sales. Above 50, reputation fades each month and good service
                earns less credit. False flags, slow payments and long waits
                still hurt in full.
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
                You start with basic policy, fraud, office and data systems.
                Hire developers in Research & development and choose a roadmap
                each quarter; the clock waits until you do. Projects make teams
                faster, catch more fraud and open data room features. Neglected
                systems build up technical debt, which leads to disruptions and
                data breaches.
              </p>
            </details>
            <details className="gameNotes">
              <summary>Protect your capital</summary>
              <p>
                Combined ratio = (incurred claims + costs) / earned premium.
                Below 100% is an underwriting profit. Keep solvency at or above{" "}
                {g.p.solvency}% to stay in business. Click Solvency in the top
                bar to see how investments and open claims affect required
                capital.
              </p>
            </details>
            <details className="gameNotes">
              <summary>Respond in time</summary>
              <p>
                The clock continues while decisions are open. Default choices
                apply when deadlines expire. A run lasts {g.p.years} years
                unless your company fails or is taken over.
              </p>
            </details>
          </>
        )}
        {name === "Financial statement" && <Statement focus={focus} />}
        {name === "Solvency breakdown" && <SolvencyBreakdown game={g} />}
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
            {audit?.outcome === "Licence revoked" && (
              <>
                <p>A second audit found new violations after your warning.</p>
                <Findings report={audit} />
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
                {audit.final.insiderDays} days · Fine {money(audit.final.fine)}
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
              <button
                className="secondary"
                onClick={() => show("Company timeline")}
              >
                Company timeline
              </button>
              <button
                className="secondary"
                onClick={() => show("Leaderboards")}
              >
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
export function Resignations({ g }: { g: Game }) {
  if (g.ending || !g.resignations.length) return null;
  const days = (n: number) => n + (n === 1 ? " day" : " days");
  return (
    <section
      className="resignations"
      aria-label="Resignations"
      aria-live="polite"
    >
      {g.teams.map(({ count }, team) => {
        const notices = g.resignations.filter((n) => n.team === team);
        const notice = notices[0];
        if (!notice) return null;
        const { day, tenure, workload, satisfaction } = notice;
        const name = world.teams[team];
        return (
          <div className="departure" key={team} data-empty={!count}>
            <div>
              <strong>
                {name} ·{" "}
                {notices.length === 1
                  ? "Employee resigned"
                  : notices.length + " resignations"}
              </strong>
              {" · "}
              {count ? count + " remaining" : "No staff remaining"}
              <div>
                {notices.length > 1 && "Oldest vacancy · "}
                {date(day)} ·{" "}
                {day === g.day ? "Today" : days(g.day - day) + " ago"}
                {" · "}
                {tenure === null
                  ? "Tenure unknown"
                  : "Left after " + days(tenure)}
              </div>
              <div>{notice.reason ?? "Reason unknown"}</div>
              <small>
                Workload {pct(workload * 100)} · Staff satisfaction{" "}
                {Math.round(satisfaction)}/100
                {notice.hrSkill !== undefined &&
                  " · HR effectiveness " + notice.hrSkill.toFixed(1) + "/5"}
              </small>
            </div>
            <button
              className="primary"
              onClick={() => dispatch({ kind: "staff", team, delta: 1 })}
            >
              Hire replacement · {money((salary(g.p, team) * 7) / 365)}
            </button>
            <button
              aria-label={"Dismiss resignation for " + name}
              onClick={() =>
                dispatch({ kind: "dismissResignation", team, day })
              }
            >
              <X size={18} />
            </button>
          </div>
        );
      })}
    </section>
  );
}
export function App() {
  const g = useGame(),
    [dialog, setDialog] = useState(g.campaign ? "" : "New company"),
    [focus, setFocus] = useState<Section>(),
    { component: Panel, heading } = panels[screen];
  function show(name: string) {
    if ((sections.includes(name) || name === "Company timeline") && speed)
      changeSpeed(0);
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
      <Header
        show={show}
        statement={(section) => {
          setFocus(section);
          show("Financial statement");
        }}
      />
      <Sidebar show={show} />
      <div className="gameWorkspace">
        <Resignations g={g} />
        <main>
          {screen === Screen.Country ? (
            <Panel key={g.campaign?.id ?? g.seed} />
          ) : (
            <div className="page" key={screen}>
              <div className="pageHeading">
                <h1>{heading ?? screenNames[screen]}</h1>
                <span>
                  <Building2 size={16} /> {city(g.office)} HQ ·{" "}
                  {g.policies.toLocaleString()} policies
                </span>
              </div>
              <Panel />
            </div>
          )}
          {roadmapDue(g) && screen !== Screen.Research && (
            <RoadmapNotice low={screen !== Screen.Country} />
          )}
          {g.ending && (
            <button className="end" onClick={() => show("New company")}>
              {g.ending} · Start new game
            </button>
          )}
        </main>
      </div>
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
