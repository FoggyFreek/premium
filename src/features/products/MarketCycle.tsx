import { Help } from "../../components/Help";
import { lineIcons } from "../../components/lineIcons";
import { world, type Game } from "../../engine/model";
import {
  benchmark,
  marketPhase,
  rateOutlook,
  yearlyChange,
} from "../../engine/marketOutlook";
import { decimal, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { useGame } from "../../stores/game";

const tr = translator("products");

const phases = {
  Hard: { label: "Hard market", tone: "good" },
  Balanced: { label: "Balanced market", tone: "" },
  Soft: { label: "Soft market", tone: "bad" },
};
const advice = {
  Hard: "Rates leave extra room for claims. A good time to grow this product.",
  Balanced: "Rates and claims costs are in line with an average product.",
  Soft: "Competitors accept thin margins. Protect your price or grow elsewhere.",
};
const signed = (change: number) =>
  (change < 0 ? "−" : "+") + decimal(Math.abs(100 * change), 1) + "%";

const width = 240,
  height = 64;
// Three years of quarterly benchmark rates up to today.
function RateHistory({ game, line }: { game: Game; line: number }) {
  const rates = Array.from({ length: 13 }, (_, i) =>
    benchmark(game, line, game.day - (12 - i) * 91),
  );
  const low = Math.min(...rates),
    span = Math.max(...rates) - low || 1;
  const points = rates.map((rate, i) => [
    4 + (i / 12) * (width - 8),
    height - 6 - ((rate - low) / span) * (height - 12),
  ]);
  const [x, y] = points[points.length - 1];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={tr(
        "Benchmark rate over three years, from {0} to {1}",
        money(rates[0]),
        money(rates[12]),
      )}
    >
      <polyline points={points.map((p) => p.join(",")).join(" ")} />
      <circle cx={x} cy={y} r={3.5} />
    </svg>
  );
}

export function MarketCycle({
  line,
  pick,
}: {
  line: number;
  pick: (line: number) => void;
}) {
  const g = useGame();
  const phase = marketPhase(g, line),
    outlook = rateOutlook(g, line);
  return (
    <section className="box marketCycle" aria-label={tr("Market cycle")}>
      <div className="cycleNow">
        <h3>
          {tr("Market cycle")}{" "}
          <Help label={tr("About the market cycle")}>
            {tr(
              "Each product moves between soft markets with thin margins and hard markets with room to earn. The phase compares its rate and claims costs with an average product this year. From year six claims costs rise faster than market rates, so prevention and terms must make up the difference. Rivals match your low rates once you hold a large share.",
            )}
          </Help>
        </h3>
        <p>
          <b className={phases[phase].tone}>{tr(phases[phase].label)}</b>{" "}
          {tr("· Benchmark {0}", money(benchmark(g, line)))}
        </p>
        <p>{tr(advice[phase])}</p>
      </div>
      <div className="cycleTrend">
        <RateHistory game={g} line={line} />
        <p>
          {tr("Past year")} <b>{signed(yearlyChange(g, line))}</b>
        </p>
        <p>
          {outlook ? (
            <>
              {tr("Analyst outlook")} <b>{signed(outlook.change)}</b>{" "}
              {tr(
                "± {0} pp next year",
                decimal(Math.abs(100 * outlook.margin), 1),
              )}
            </>
          ) : (
            tr("Hire an analyst for a 12-month outlook.")
          )}
        </p>
      </div>
      <div
        className="cycleProducts"
        role="group"
        aria-label={tr("Compare product markets")}
      >
        {world.lines.map((name, i) => {
          const Icon = lineIcons[i],
            state = marketPhase(g, i);
          return (
            <button
              key={name}
              aria-pressed={i === line}
              className={g.products[i] ? "onSale" : undefined}
              onClick={() => pick(i)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tr(name)}</span>
              <b className={phases[state].tone}>
                {tr(state)} {signed(yearlyChange(g, i))}
              </b>
            </button>
          );
        })}
      </div>
    </section>
  );
}
