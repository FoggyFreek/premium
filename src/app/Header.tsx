import {
  Settings,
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
import { money, date, pct } from "../lib/format";
import { incurred, combined, ratio, mood } from "../engine/model";
import type { Section } from "../features/finance/Statement";
import { lastDay } from "../engine/journal";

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
