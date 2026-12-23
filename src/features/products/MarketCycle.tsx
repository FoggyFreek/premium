import { Help } from "../../components/Help";
import type { Game } from "../../engine/model";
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
  Balanced: { label: "Flat market", tone: "" },
  Soft: { label: "Soft market", tone: "bad" },
};
const advice = {
  Hard: "Rates leave extra room for claims. A good time to grow this product.",
  Balanced: "Rates and claims costs are in line with an average product.",
  Soft: "Competitors accept thin margins. Protect your price or grow elsewhere.",
};
const signed = (change: number) =>
  (change < 0 ? "−" : "+") + decimal(Math.abs(100 * change), 1) + "%";

const width = 84,
  height = 44;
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
      <circle cx={x} cy={y} r={3} />
    </svg>
  );
}

export function MarketCycle({ line }: { line: number }) {
  const g = useGame();
  const phase = marketPhase(g, line),
    outlook = rateOutlook(g, line);
  return (
    <div className="marketCycle" role="group" aria-label={tr("Market cycle")}>
      <RateHistory game={g} line={line} />
      <div>
        <strong>{tr("Market cycle")}</strong>
        <Help label={tr("Market cycle")}>
          <b>{tr(phases[phase].label)}</b>{" "}
          {tr("· Benchmark {0}", money(benchmark(g, line)))}
          <p>{tr(advice[phase])}</p>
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
          <p>
            {tr(
              "The graph shows three years of benchmark rates. The market phase compares this product’s rates and claims costs with the average this year.",
            )}
          </p>
        </Help>
        <p className={phases[phase].tone}>{tr(phases[phase].label)}</p>
        <p>
          {tr("Past year")} {signed(yearlyChange(g, line))}
        </p>
      </div>
    </div>
  );
}
