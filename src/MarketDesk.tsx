import {
  TrendingUp,
  TrendingDown,
  Minus,
  BriefcaseBusiness,
  Eye,
} from "lucide-react";
import { useGame, dispatch, go, money, pct } from "./store";
import {
  marketAdvice,
  reportDays,
  movement,
  consultantTeam,
  salary,
} from "./engine/markets";
import { type Game, world, required } from "./engine/model";
import { openingTrend } from "./engine/marketNews";

function signed(n: number) {
  return (n > 0 ? "+" : "") + n.toFixed(2) + "%";
}

function Trend({ stock }: { stock: Game["stocks"][number] }) {
  const change = movement(stock);
  if (change === null) return <span className="trend">Awaiting close</span>;
  const prices = [...stock.history, stock.price];
  const low = Math.min(...prices),
    range = Math.max(...prices) - low;
  const points = prices
    .map((p, i) =>
      [
        (i * 54) / (prices.length - 1),
        range ? 20 - (18 * (p - low)) / range : 11,
      ].join(","),
    )
    .join(" ");
  const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
  return (
    <div className={"trend " + (change > 0 ? "good" : change < 0 ? "bad" : "")}>
      <svg aria-hidden="true" width="56" height="24" viewBox="-1 0 56 24">
        <polyline
          points={points}
          stroke="currentColor"
          fill="none"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      <div>
        <Icon size={14} /> {change > 0 ? "Up" : change < 0 ? "Down" : "Flat"}
        <br />
        {signed(change)}
      </div>
    </div>
  );
}

export function MarketDesk() {
  const g = useGame(),
    lot = g.p.investUnit,
    team = g.teams[consultantTeam];
  const { insider, quality, advice, forecasts, daysLeft } = marketAdvice(g);
  const days = g.stocks[0].history.length;
  const { leader, headlines, impulse } = g.marketNews;
  const choose = (value: number) =>
    dispatch({ kind: "rule", key: "inside", value });
  return (
    <>
      <section className="box marketDesk">
        <div className="marketHeading">
          <h3>Investment strategy</h3>
          <button className="secondary" onClick={() => go(4)}>
            {team.count ? "Manage consultants" : "Hire consultants"} ↗
          </button>
        </div>
        <div className="strategyChoices">
          <button aria-pressed={!insider} onClick={() => choose(0)}>
            <BriefcaseBusiness size={19} />
            <span>
              <strong>Good · Consultant research</strong>
              <p>
                {team.count
                  ? team.count +
                    " on staff · Skill " +
                    team.skill.toFixed(1) +
                    "/5 · " +
                    money(team.count * salary(g.p, consultantTeam), true) +
                    " per year"
                  : "Hire in Workforce for " +
                    money(salary(g.p, consultantTeam), true) +
                    " per year each."}
              </p>
            </span>
          </button>
          <button aria-pressed={insider} onClick={() => choose(1)}>
            <Eye size={19} />
            <span>
              <strong>Evil · Trade with foresight</strong>
              <p>
                Illegal insider tips. Harms ethics and risks fines or licence
                loss.
              </p>
            </span>
          </button>
        </div>
        <div className="advice">
          <strong>
            {insider
              ? "Insider tip"
              : quality
                ? "Consultant’s advice"
                : "Cash & research"}
          </strong>{" "}
          {advice}
        </div>
        <p>
          {insider
            ? "Tomorrow’s regular move is revealed. Insider trading also pays " +
              pct(100 * g.p.insiderGain) +
              " annualised on holdings. "
            : `Outlook covers the full ${reportDays}-day period. Next report in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}. More consultants and higher skill levels narrow the forecast error. `}
          Unexpected events can still move prices.{" "}
          {g.insideUsed &&
            !insider &&
            "Past insider activity remains subject to review this month."}
        </p>
      </section>
      <section className="box marketDesk">
        <div className="marketHeading">
          <h3>Sector markets</h3>
          <span>Liquid reserve {money(required(g))}</span>
        </div>
        <p>
          {g.day < 730 && (
            <>
              <strong>{world.sectors[leader]}</strong> started with strong
              investment demand. That advantage fades over time.{" "}
            </>
          )}
          News can shift returns for months and influence later stories.
        </p>
        {headlines.length > 0 && (
          <div className="advice">
            <strong>
              Day {headlines[0].day} · {headlines[0].title}
            </strong>
            <div>{headlines[0].moves}</div>
            {headlines.length > 1 && (
              <details>
                <summary>Earlier market news ({headlines.length - 1})</summary>
                {headlines.slice(1).map((item, index) => (
                  <p key={index}>
                    <strong>
                      Day {item.day} · {item.title}
                    </strong>
                    <br />
                    {item.moves}
                  </p>
                ))}
              </details>
            )}
          </div>
        )}
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "Sector",
                  "Price",
                  days ? days + "-day trend" : "Trend",
                  insider ? "Tomorrow · tip" : reportDays + "-day outlook",
                  "Expected / yr",
                  "Volatility",
                  "Rep / yr",
                  "Position",
                  "Trade " + money(lot, true),
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {g.stocks.map((s, i) => {
                const forecast = forecasts[i];
                return (
                  <tr key={i}>
                    <td>{world.sectors[i]}</td>
                    <td>€{s.price.toFixed(2)}</td>
                    <td>
                      <Trend stock={s} />
                    </td>
                    <td>
                      {forecast ? (
                        <>
                          <strong className="amber">{forecast.action}</strong>
                          <p>
                            {signed(100 * forecast.estimate)}
                            {!insider &&
                              " ±" +
                                (100 * forecast.uncertainty).toFixed(2) +
                                " pp"}
                          </p>
                        </>
                      ) : (
                        <em>No adviser</em>
                      )}
                    </td>
                    <td>
                      {pct(
                        100 *
                          (g.p["return" + i] +
                            openingTrend(g, i, g.day + 1) +
                            impulse[i]),
                      )}
                    </td>
                    <td>{pct(100 * g.p["vol" + i])}</td>
                    <td>
                      {g.p["image" + i] > 0 ? "+" : ""}
                      {g.p["image" + i]}
                    </td>
                    <td>{money(s.units * s.price)}</td>
                    <td>
                      <div className="actions">
                        {[1, -1].map((n) => (
                          <button
                            key={n}
                            className={n === 1 ? "primary" : "secondary"}
                            disabled={
                              n === 1
                                ? g.cash - required(g) < lot
                                : s.units <= 0
                            }
                            onClick={() =>
                              dispatch({
                                kind: "trade",
                                sector: i,
                                amount: n * lot,
                              })
                            }
                          >
                            {n === 1 ? "Buy" : "Sell"}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          Trends compare the latest price with the start of the displayed
          period. News percentages show the immediate price impact. Expected
          annual returns include current conditions, which can change before the
          next report. Forecast uncertainty is in percentage points. Reputation
          effects apply per 10% allocation.
        </p>
      </section>
    </>
  );
}
