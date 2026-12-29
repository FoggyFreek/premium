import { Help } from "../../components/Help";
import type { Game } from "../../engine/model";
import { marketLevel } from "../../engine/marketCycle";
import {
  benchmark,
  forecastDays,
  marketDirection,
  marketPhase,
  phaseOdds,
  rateForecast,
} from "../../engine/marketOutlook";
import { skill } from "../../engine/state";
import { decimal, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { useGame } from "../../stores/game";

const tr = translator("products");

const phases = {
  Hard: {
    label: "Hard market",
    short: "Hard",
    Rising: {
      label: "Hard market, rising",
      tone: "good",
      advice:
        "Rates leave extra room for claims and are likely to rise further. A good time to grow this product.",
    },
    Falling: {
      label: "Hard market, falling",
      tone: "amber",
      advice:
        "Rates still leave extra room for claims but are likely to fall. Earn now and prepare for thinner margins.",
    },
  },
  Balanced: {
    label: "Flat market",
    short: "Flat",
    Rising: {
      label: "Flat market, rising",
      tone: "good",
      advice:
        "Margins are average and likely to improve. Build your book early.",
    },
    Falling: {
      label: "Flat market, falling",
      tone: "bad",
      advice:
        "Margins are average and likely to shrink. Take care with growth.",
    },
  },
  Soft: {
    label: "Soft market",
    short: "Soft",
    Rising: {
      label: "Soft market, rising",
      tone: "amber",
      advice:
        "Margins are thin but likely to recover. Get in early if you can afford the wait.",
    },
    Falling: {
      label: "Soft market, falling",
      tone: "bad",
      advice:
        "Margins are thin and likely to shrink further. Protect your price or grow elsewhere.",
    },
  },
};
// Whole percentages: a forecast is never accurate to a decimal.
const pct = (n: number) => decimal(n, 0) + "%";
const signed = (change: number) =>
  (change < 0 ? "−" : "+") + pct(Math.abs(100 * change));

const width = 84,
  height = 44;
// Two years back and two ahead, on one scale for every product. The line
// stops at the end of the company's term.
function RateChart({
  game,
  line,
  ahead,
  label,
}: {
  game: Game;
  line: number;
  ahead: number;
  label: string;
}) {
  const swing = game.p.cycle || 1;
  const x = (days: number) => width / 2 + (days / forecastDays) * 39;
  const y = (level: number) => height / 2 - ((level - 1) / swing) * 19;
  const path = (points: [number, number][]) =>
    points
      .map(([days, level]) => x(days).toFixed(1) + "," + y(level).toFixed(1))
      .join(" ");
  const steps = Array.from({ length: 17 }, (_, i) => i / 16);
  const past = steps.map((n): [number, number] => {
    const days = (n - 1) * forecastDays;
    return [days, marketLevel(game.p, game.seed, line, game.day + days)];
  });
  const future = steps.map((n) => rateForecast(game, line, n * ahead));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {ahead > 0 && (
        <>
          <polygon
            points={path([
              ...future.map((f): [number, number] => [f.days, f.high]),
              ...future.map((f): [number, number] => [f.days, f.low]).reverse(),
            ])}
          />
          <polyline
            className="future"
            points={path(future.map((f) => [f.days, f.level]))}
          />
        </>
      )}
      <polyline points={path(past)} />
      <circle cx={x(0)} cy={y(past[16][1])} r={2.5} />
    </svg>
  );
}

function PhaseOdds({
  game,
  line,
  ahead,
}: {
  game: Game;
  line: number;
  ahead: number;
}) {
  return (
    <table className="phaseOdds">
      <thead>
        <tr>
          <th scope="col">{tr("Chance")}</th>
          {Object.values(phases).map((p) => (
            <th scope="col" key={p.short}>
              {tr(p.short)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[1, 2]
          .filter((year) => year * 365 <= ahead)
          .map((year) => {
            const odds = phaseOdds(game, line, year * 365);
            return (
              <tr key={year}>
                <th scope="row">
                  {tr(year === 1 ? "In 1 year" : "In 2 years")}
                </th>
                <td>{pct(100 * odds.Hard)}</td>
                <td>{pct(100 * odds.Balanced)}</td>
                <td>{pct(100 * odds.Soft)}</td>
              </tr>
            );
          })}
      </tbody>
    </table>
  );
}

export function MarketCycle({ line }: { line: number }) {
  const g = useGame();
  const phase = phases[marketPhase(g, line)],
    direction = marketDirection(g, line),
    state = direction && phase[direction];
  const left = Math.max(0, g.p.years * 365 - g.day),
    ahead = direction ? Math.min(forecastDays, left) : 0;
  // A few remaining weeks say nothing about the coming year.
  const next =
    ahead >= 30 ? rateForecast(g, line, Math.min(365, ahead)) : undefined;
  const now = marketLevel(g.p, g.seed, line, g.day);
  const period = tr(left < 365 ? "Until finish" : "Next year");
  const name = tr(state ? state.label : phase.label);
  return (
    <div className="marketCycle" role="group" aria-label={tr("Market cycle")}>
      <RateChart
        game={g}
        line={line}
        ahead={ahead}
        label={
          next
            ? tr(
                "{0}. {1}: {2} expected, likely between {3} and {4}",
                name,
                period,
                signed(next.level / now - 1),
                signed(next.low / now - 1),
                signed(next.high / now - 1),
              )
            : name
        }
      />
      <div>
        <strong>{tr("Market cycle")}</strong>
        <Help label={tr("Market cycle")}>
          <b>{name}</b>
          {state && <p>{tr(state.advice)}</p>}
          {ahead >= 365 && <PhaseOdds game={g} line={line} ahead={ahead} />}
          <p>
            {tr("Benchmark")} <b>{money(benchmark(g, line))}</b>
          </p>
          {next && (
            <p>
              {tr(
                "Solid line: the past two years. Dotted line: the forecast. Rates end up inside the shaded band about four times in five. General inflation is left out.",
              )}{" "}
              {tr(
                skill(g, 3) > 0
                  ? "Your analysts narrow the band."
                  : "Hire an analyst to narrow the band.",
              )}
            </p>
          )}
        </Help>
        <p className={state?.tone}>{name}</p>
        {next && (
          <p>
            {period} {signed(next.level / now - 1)} ±{" "}
            {pct((50 * (next.high - next.low)) / now)}
          </p>
        )}
      </div>
    </div>
  );
}
