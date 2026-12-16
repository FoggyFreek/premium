import { Help } from "./Help";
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
import { insiderDays, insiderLicenceLimit, insiderFineRate } from "./engine/audit";
import { type Game, world, required, capital, equities, equityLimit, equityCap, lockedDays, premiumLimit, buyLimit, investmentReserve, tradeFee } from "./engine/model";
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
    locked = lockedDays(g),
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
                Illegal. Final audit fines {pct(100 * insiderFineRate)} of capital per day
                of access, up to 30%. At {insiderLicenceLimit} days you lose your licence.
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
            ? "Tomorrow’s move · +" + pct(100 * g.p.insiderGain) + " annualised on holdings"
            : `${reportDays}-day outlook · Next report in ${daysLeft}d`}
          <Help label="forecast accuracy">More consultants and higher skill narrow forecast errors. Unexpected events can still move prices.</Help>{" "}
          {insiderDays(g) > 0 && <strong className="bad">
            Insider access on {insiderDays(g)} days. Switching off leaves the evidence on file.
          </strong>}
        </p>
      </section>
      <section className="box marketDesk">
        <div className="marketHeading">
          <h3>Sector markets<Help label="market trends">Trends start at the beginning of the chart. News shows immediate price moves and can shift returns for months. Forecasts use current conditions, with uncertainty in percentage points. Reputation effects apply per 10% allocation.</Help></h3>
          <span>Required {money(required(g))} including {money(investmentReserve(g))} investment risk</span>
        </div>
        {g.day < 730 && <p><strong>{world.sectors[leader]}</strong> · Early demand boost fades over time.</p>}
        <p>
          <strong>Equities {money(equities(g))} / {money(equityLimit(g))}</strong>
          {" "}· Bonds {money(g.stocks[0].price * g.stocks[0].units)} / {money(Math.max(0, Math.min(capital(g)*0.4, premiumLimit(g,true))))}
          {" "}· Fee {pct(100 * tradeFee)} each way
          <Help label="trading limits">Capital limits · {pct(100 * equityCap)} equities, 15% per sector and 40% bonds.
            Max buys to the limit. Gains can take holdings above it. Exit sells the entire position.
            Reserves include 15% of equities and 3% of bonds.</Help>
        </p>
        {g.campaign?.mode === "ranked" && (
          <>
            <p>
              <strong>{locked ? "Trading resumes in " + locked + " days" :
                g.allocation.traded === g.day ? "Finish your orders today" : "Ranked allocation"}</strong>
              {" "}· First order locks holdings for 90 days. Edit same day only. Excess sells at each close and campaign end.
            </p>
            <details>
              <summary>Limits based on {money(g.allocation.earned)} earned over the last 365 days</summary>
              <p>Equities are limited to 15% of these premiums and bonds to 25%. The lower of the
              capital and premium limits applies. Earn premiums before investing.</p>
              <p>For each equity sector, the portion above 5% of premiums at allocation earns
              40% of its gains and bears all losses. The 5% button buys or sells toward
              that threshold within available capacity. Investment results include this adjustment.
              Automatic sales so far total {money(g.allocation.trimmed)}.</p>
            </details>
          </>
        )}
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
                const toThreshold = 0.05 * g.allocation.earned - s.units * s.price;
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
                        {i > 0 && g.campaign?.mode === "ranked" && (
                          <button
                            className="secondary"
                            disabled={locked > 0 || Math.abs(toThreshold) < 0.01 || (toThreshold > 0 && buyLimit(g,i) < 0.01)}
                            title={"Adjust toward 5% of earned premiums (" + money(0.05*g.allocation.earned) + ")"}
                            onClick={() => dispatch({kind:"trade",sector:i,amount:toThreshold})}
                          >5%</button>
                        )}
                        {[1, -1, 2, -2].map((n) => (
                          <button
                            key={n}
                            title={n === 2 ? "Buy up to " + money(buyLimit(g, i)) : undefined}
                            className={n === 1 ? "primary" : "secondary"}
                            disabled={
                              locked > 0 || (n > 0
                                ? buyLimit(g, i) < (n === 1 ? lot : 0.01)
                                : s.units <= 0.000001)
                            }
                            onClick={() =>
                              dispatch({
                                kind: "trade",
                                sector: i,
                                amount: n === 2 ? buyLimit(g, i) : n === -2 ? -s.units * s.price : n * lot,
                              })
                            }
                          >
                            {n === 1 ? "Buy" : n === -1 ? "Sell" : n === 2 ? "Max" : "Exit"}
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
      </section>
    </>
  );
}
