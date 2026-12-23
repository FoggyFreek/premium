import { useLayoutEffect, useRef, useState } from "react";
import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { Help } from "../../components/Help";
import { world, type Game } from "../../engine/model";
import { openingTrend } from "../../engine/marketNews";
import { sectorReturn } from "../../engine/markets";
import { economicYear, shortBorrowRate } from "../../engine/economy";
import { rateDecision, shiftPoints } from "../../lib/economicLabels";
import { decimal, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("investments");

export function sectorConditions(g: Game) {
  return world.sectors.map((name, i) => {
    const base = sectorReturn(g, i);
    const demand = openingTrend(g, i, g.day + 1);
    const news = g.marketNews.impulse[i];
    return {
      i,
      name,
      demand,
      news,
      expected: base + demand + news,
      volatility: g.p["vol" + i],
    };
  });
}

type Conditions = ReturnType<typeof sectorConditions>;
type PulseProps = {
  g: Game;
  sectors: Conditions;
  inspect: (i: number) => void;
};

function EconomicOutlook({ g, sectors, inspect }: PulseProps) {
  const [open, setOpen] = useState(false);
  const year = economicYear(g.seed, g.period);
  const { bank, climateReturns, developments } = year;
  return (
    <div className="policyOutlook">
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{tr(g.period ? year.climate : "Launch")}</b>
        <span>{tr("Inflation {0}%", decimal(year.inflation, 2))}</span>
        <span>{rateDecision(year, g.period === 0)}</span>
        <strong>
          {tr("Sector outlook")} {open ? "▴" : "▾"}
        </strong>
      </button>
      {open && (
        <>
          <p>
            {g.period > 0 &&
              tr(
                "Last year’s average provincial unemployment was {0}.",
                pct(year.unemployment),
              )}{" "}
            {tr(
              "The bank targets 2% inflation. Higher rates slow demand and cool prices with a delay.",
            )}{" "}
            {tr(
              "Short borrowing costs {0}% a year, one point above the bank rate.",
              decimal(shortBorrowRate(g) * 100, 2),
            )}
          </p>
          <div className="table">
            <table aria-label={tr("Sources of expected annual returns")}>
              <thead>
                <tr>
                  <th>{tr("Sector")}</th>
                  <th>{tr("Base / yr")}</th>
                  <th>{tr("Climate")}</th>
                  <th>{tr("National eras")}</th>
                  <th>{tr("Bank rate")}</th>
                  <th>{tr("Demand and news")}</th>
                  <th>{tr("Expected / yr")}</th>
                </tr>
              </thead>
              <tbody>
                {sectors.map(({ i, name, expected, demand, news }) => {
                  const events = developments.filter((e) => e.sector === i);
                  return (
                    <tr key={name}>
                      <th scope="row">
                        <button onClick={() => inspect(i)}>{tr(name)}</button>
                      </th>
                      <td>{pct(100 * g.p["return" + i])}</td>
                      {[
                        climateReturns[i],
                        events.reduce((s, e) => s + e.shift, 0),
                        bank.returns[i],
                        demand + news,
                      ].map((shift, k) => (
                        <td key={k} className={tone(shift)}>
                          {shiftPoints(shift)}
                          {k === 1 &&
                            events.map((e) => (
                              <small key={e.name}>{tr(e.name)}</small>
                            ))}
                        </td>
                      ))}
                      <td>
                        <b>{decimal(100 * expected, 2)}%</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p>
            {tr(
              "Changes are annual percentage points. Rate rises weigh on existing bonds and property, while higher yields support bond income. Compare past decisions in Country → History → Economy.",
            )}
          </p>
        </>
      )}
    </div>
  );
}
function points(value: number) {
  return tr("{0} pp", (value > 0 ? "+" : "") + decimal(value * 100, 1));
}
function tone(value: number) {
  return value > 0 ? "tickerGain" : value < 0 ? "tickerLoss" : "";
}

type Headline = Game["marketNews"]["headlines"][number];

function PulseStory({ story }: { story: Headline }) {
  return (
    <article className="pulseStory">
      <h4>
        <span>
          {tr("Day")} {story.day}
        </span>{" "}
        {tr(story.title)}
        <Help label={tr("sector impact of {0}", tr(story.title))}>
          <div className="pulseMoves">
            {story.moves.split(" · ").map((move) => {
              const i = world.sectors.findIndex((name) =>
                move.startsWith(name + " "),
              );
              if (i < 0) return <span key={move}>{tr(move)}</span>;
              const change = Number.parseFloat(
                move.slice(world.sectors[i].length),
              );
              return (
                <span key={move}>
                  {tr(world.sectors[i])}{" "}
                  <b className={tone(change)}>
                    {change > 0 ? "+" : ""}
                    {pct(change)}
                  </b>
                </span>
              );
            })}
          </div>
        </Help>
      </h4>
      {story.gain !== 0 && (
        <div className="pulseImpact" title={tr("Portfolio impact")}>
          {tr("Portfolio")}{" "}
          <b className={tone(story.gain)}>
            {story.gain > 0 ? "+" : ""}
            {money(story.gain)}
          </b>
        </div>
      )}
    </article>
  );
}

export function MarketPulse({ g, sectors, inspect }: PulseProps) {
  const { leader } = g.marketNews;
  // Lead with the largest portfolio impact when several stories break on one day.
  const headlines = [...g.marketNews.headlines].sort(
    (a, b) => b.day - a.day || Math.abs(b.gain) - Math.abs(a.gain),
  );
  const banner = useRef<HTMLElement>(null);
  const [pageSize, setPageSize] = useState(3);
  useLayoutEffect(() => {
    if (!banner.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      // Allow 144px for a story plus the 16px gutter between stories.
      setPageSize(
        Math.max(1, Math.floor((entry.contentRect.width + 16) / 160)),
      );
    });
    observer.observe(banner.current);
    return () => observer.disconnect();
  }, []);
  const [selected, setSelected] = useState<Headline>();
  // Follow new headlines unless the player is reading an older one.
  const index = selected ? Math.max(0, headlines.indexOf(selected)) : 0;
  const visible = headlines.slice(index, index + pageSize);
  const end = index + visible.length;
  const best = sectors.reduce((a, b) => (a.expected >= b.expected ? a : b));
  const volatile = sectors.reduce((a, b) =>
    a.volatility >= b.volatility ? a : b,
  );
  const shift = sectors.reduce((a, b) =>
    Math.abs(a.news) >= Math.abs(b.news) ? a : b,
  );
  const signals = [
    {
      label: tr("Highest expected return / yr"),
      sector: best,
      value: pct(best.expected * 100),
      color: tone(best.expected),
    },
    {
      label: tr("Highest volatility"),
      sector: volatile,
      value: pct(volatile.volatility * 100),
      color: "amber",
    },
    Math.abs(shift.news) >= 0.0005
      ? {
          label: tr("News effect / yr"),
          sector: shift,
          value: points(shift.news),
          color: tone(shift.news),
        }
      : {
          label: tr("Early demand"),
          sector: sectors[leader],
          value: points(sectors[leader].demand),
          color: "tickerGain",
        },
  ];
  return (
    <section
      ref={banner}
      className="marketPulse"
      aria-label={tr("Market Pulse")}
    >
      <div className="pulseHeader">
        <strong>
          <Activity size={16} aria-hidden="true" />
          {tr("Market Pulse")}
        </strong>
        {!headlines.length && (
          <b>{tr("Early demand favours {0}", tr(world.sectors[leader]))}</b>
        )}
        {(index > 0 || end < headlines.length) && (
          <div className="pulseNav">
            <button
              aria-label={tr("Newer market news")}
              disabled={!index}
              onClick={() =>
                setSelected(
                  index <= pageSize ? undefined : headlines[index - pageSize],
                )
              }
            >
              <ChevronLeft size={16} />
            </button>
            <span aria-live="polite">
              {index + 1}
              {end > index + 1 && "–" + end} / {headlines.length}
            </span>
            <button
              aria-label={tr("Older market news")}
              disabled={end === headlines.length}
              onClick={() => setSelected(headlines[end])}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
      <EconomicOutlook g={g} sectors={sectors} inspect={inspect} />
      {visible.length > 0 && (
        <div
          className="pulseStories"
          style={{
            gridTemplateColumns: `repeat(${Math.min(pageSize, headlines.length)}, minmax(0, 1fr))`,
          }}
        >
          {visible.map((story) => (
            <PulseStory key={story.day + story.title} story={story} />
          ))}
        </div>
      )}
      <div className="pulseSignals">
        <span>{tr("Now")}</span>
        {signals.map(({ label, sector, value, color }) => (
          <button key={label} onClick={() => inspect(sector.i)}>
            <span>{label}</span>
            <strong>
              {tr(sector.name)} <b className={color}>{value}</b>
            </strong>
          </button>
        ))}
      </div>
    </section>
  );
}
