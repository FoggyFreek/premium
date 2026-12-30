import {
  Settings,
  ChartGantt,
  FileChartColumn,
  CalendarDays,
  Pause,
  Wallet,
  ShieldCheck,
  Star,
  Landmark,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { useGame, speed, reviewing, changeSpeed } from "../stores/game";
import { money, date, pct, decimal } from "../lib/format";
import {
  incurred,
  combined,
  cumulativeCombined,
  ratio,
  mood,
} from "../engine/model";
import { splitCosts } from "../engine/performance";
import type { Section } from "../features/finance/Statement";
import { lastDay } from "../engine/journal";
import { translator } from "../lib/i18n";
import { CompanyLogo } from "../components/CompanyLogo";

const tr = translator("app");

export function Header({
  show,
  statement,
}: {
  show: (name: string) => void;
  statement: (focus?: Section) => void;
}) {
  const g = useGame(),
    y = g.y,
    cr = combined(y) ?? 0,
    cumulative = cumulativeCombined(g),
    solv = ratio(g),
    state = mood(g);
  return (
    <header>
      <div className="brand" title={g.campaign?.name}>
        {g.campaign?.logo ? (
          <CompanyLogo logo={g.campaign.logo} />
        ) : (
          <img src="/shield.svg" alt="" />
        )}
        {tr("PREMIUM")}
      </div>
      <div className="date">
        <CalendarDays />
        {date(lastDay(g))}
      </div>
      <div className="speed">
        {[0, 1, 2, 4].map((n) => (
          <button
            key={n}
            title={tr(n ? n + "× speed" : "Pause")}
            className={(reviewing !== null ? 0 : speed) === n ? "on" : ""}
            onClick={() => changeSpeed(n)}
          >
            {n ? n + "×" : <Pause size={15} fill="currentColor" />}
          </button>
        ))}
      </div>
      <div className="finance" id="financials" popover="auto">
        <small>
          {tr("Financials")} <em>{tr("YTD")}</em>
        </small>
        {(
          [
            ["premium", "Premium", y.premium, "Earned premium by product"],
            ["incurred", "Incurred", incurred(y), "Claims incurred by product"],
            [
              "costs",
              "Costs",
              splitCosts(y.costs, y.items).operating,
              "Operating costs by category",
            ],
          ] as const
        ).map(([key, label, value, title]) => (
          <button
            popoverTarget="financials"
            popoverTargetAction="hide"
            key={key}
            title={tr(title)}
            onClick={() => statement(key)}
          >
            {tr(label)}
            <span className={key === "premium" ? "good" : ""}>
              {money(value, true)}
              <ChevronRight size={13} />
            </span>
          </button>
        ))}
        <div
          className="ratio"
          title={tr("(Incurred claims + costs) / earned premium")}
        >
          {tr("Combined ratio")}{" "}
          <strong className={cr > 100 ? "bad" : ""}>
            {tr(y.premium ? pct(cr) : "— %")}
          </strong>
        </div>
        <div className="meter">
          <i style={{ width: Math.min(100, Math.max(0, cr) / 1.5) + "%" }} />
        </div>
        <div className="ratio cumulative">
          {tr("Cumulative COR")}
          <strong
            className={cumulative !== null && cumulative > 100 ? "bad" : ""}
          >
            {cumulative === null ? tr("— %") : pct(cumulative)}
          </strong>
        </div>
      </div>
      <div className="stats">
        <div>
          <Wallet />
          <div>
            <small>{tr("Cash")}</small>
            <strong>
              {Math.abs(g.cash) >= 1e6
                ? tr("€{0}M", decimal(g.cash / 1e6, 2))
                : money(g.cash, true)}
            </strong>
          </div>
        </div>
        <button
          className="financialStat"
          popoverTarget="financials"
          title={tr("Year-to-date financials and cumulative combined ratio")}
        >
          <span>
            <small>
              {tr("Combined")} <ChevronDown size={12} />
            </small>
            <strong className={cr > 100 ? "bad" : ""}>
              {tr(y.premium ? pct(cr) : "— %")}
            </strong>
          </span>
        </button>
        <button
          className="solvencyStat"
          title={tr("View solvency breakdown")}
          aria-haspopup="dialog"
          onClick={() => show("Solvency breakdown")}
        >
          <ShieldCheck />
          <span>
            <small>{tr("Solvency")}</small>
            <strong className={solv < g.p.warning ? "bad" : "good"}>
              {Math.round(solv)}%{tr(solv < g.p.warning ? " Low" : "")}
            </strong>
          </span>
        </button>
        <div>
          <Star />
          <div>
            <small
              title={tr(
                "Goodwill above 50 fades monthly. See the quarterly breakdown in Claims & fraud.",
              )}
            >
              {tr("Reputation")}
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
            <small>{tr("Regulator")}</small>
            <strong className={state === "Calm" ? "good" : "bad"}>
              <i className="dot" />
              {tr(state)}
            </strong>
          </div>
        </div>
      </div>
      <div className="headerTools">
        {(
          [
            ["Company timeline", ChartGantt],
            ["Annual reports", FileChartColumn],
            ["Game settings", Settings],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            data-tool={name}
            aria-label={tr(name)}
            aria-haspopup="dialog"
            onClick={() => show(name)}
          >
            <Icon size={19} />
            {name === "Annual reports" && g.reports.length > 0 && (
              <b>{g.reports.length}</b>
            )}
          </button>
        ))}
      </div>
    </header>
  );
}
