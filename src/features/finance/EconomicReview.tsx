import { economicYear } from "../../engine/economy";
import { world } from "../../engine/model";
import { decimal, pct } from "../../lib/format";
import { shiftPoints } from "../../lib/economicLabels";
import { translator } from "../../lib/i18n";

const tr = translator("finance");
const demand = (factor: number) => {
  const change = (factor - 1) * 100;
  return (change > 0 ? "+" : "") + pct(change);
};

export function EconomicReview({
  seed,
  period,
}: {
  seed: number;
  period: number;
}) {
  const year = economicYear(seed, period);
  const { pressure, returns } = year;
  const best = Math.max(...returns);
  const worst = Math.min(...returns);
  const history = Array.from({ length: period + 1 }, (_, i) =>
    economicYear(seed, period - i),
  );
  return (
    <>
      {pressure.points > 0 && (
        <div className="amber">
          {tr(
            "Extra claims costs · {0} & {1} +{2} pp",
            tr(world.lines[pressure.lines[0]]),
            tr(world.lines[pressure.lines[1]]),
            pressure.points,
          )}
        </div>
      )}
      <details className="economicReview">
        <summary>{tr("Compare economic periods")}</summary>
        <div>
          {tr(
            "Inflation target 2% · Avg. unemployment ({0}) {1}",
            2024 + period,
            pct(year.unemployment),
          )}
        </div>
        {best > 0 && worst < 0 && (
          <div>
            {tr(
              "Impact on expected annual returns · {0} {1} · {2} {3}",
              tr(world.sectors[returns.indexOf(best)]),
              shiftPoints(best),
              tr(world.sectors[returns.indexOf(worst)]),
              shiftPoints(worst),
            )}
          </div>
        )}
        <div className="economicHistory">
          <table aria-label={tr("Economic periods")}>
            <thead>
              <tr>
                <th>{tr("Year")}</th>
                <th>{tr("Economy")}</th>
                <th>{tr("Inflation")}</th>
                <th>{tr("Bank rate")}</th>
                <th>{tr("Demand")}</th>
                <th>{tr("Wages since launch")}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row, i) => (
                <tr key={i}>
                  <td>{2025 + period - i}</td>
                  <td>{i === period ? tr("Launch") : tr(row.climate)}</td>
                  <td>
                    <span
                      className="inflationBar"
                      style={{ width: row.inflation * 7 }}
                    />
                    {decimal(row.inflation, 2)}%
                  </td>
                  <td>{decimal(row.bank.rate, 2)}%</td>
                  <td>{demand(row.demand)}</td>
                  <td>{pct(100 * (row.wages - 1))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
