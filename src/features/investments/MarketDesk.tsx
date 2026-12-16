import { Fragment, useState } from "react";
import { CircleUserRound, Eye } from "lucide-react";
import { Screen } from "../../lib/screens";
import { Help } from "../../components/Help";
import { useGame, dispatch, go } from "../../stores/game";
import { money, pct } from "../../lib/format";
import {
  marketAdvice,
  reportDays,
  consultantTeam,
  salary,
} from "../../engine/markets";
import {
  insiderDays,
  insiderLicenceLimit,
  insiderFineRate,
} from "../../engine/audit";
import {
  world,
  required,
  capital,
  equities,
  bonds,
  equityLimit,
  equityCap,
  sectorCap,
  bondCap,
  equityWeight,
  bondWeight,
  allocationDays,
  lockedDays,
  buyLimit,
  investmentReserve,
  tradeFee,
  shorts,
  shortValue,
  shortLimit,
  shortMargin,
  shortWatchActive,
  shortCap,
  shortSectorCap,
} from "../../engine/model";
import { openingTrend } from "../../engine/marketNews";
import { Trend, signed } from "./Trend";
import { ShortTicket } from "./ShortTicket";

function ExposureCard({
  label,
  amount,
  limit,
  help,
}: {
  label: string;
  amount: number;
  limit: number;
  help: string;
}) {
  const used = limit > 0 ? Math.min(1, amount / limit) : 0;
  return (
    <div className="marketKpi">
      <div className="kpiLabel">
        <small>{label}</small>
        <Help label={label.toLowerCase()}>{help}</Help>
      </div>
      <div>
        <strong>{money(amount, true)}</strong>{" "}
        <span>/ {money(limit, true)}</span>
      </div>
      <div className="kpiTrack" aria-hidden="true">
        <div style={{ width: used * 100 + "%" }} />
      </div>
    </div>
  );
}

function ConsultantMessage({ text }: { text: string }) {
  return (
    <span className="consultantMessage">
      <CircleUserRound size={18} aria-hidden="true" />
      <span>“{text}”</span>
    </span>
  );
}

export function MarketDesk() {
  const [ticket, setTicket] = useState<number | null>(null);
  const [details, setDetails] = useState(false);
  const g = useGame(),
    locked = lockedDays(g),
    lot = g.p.investUnit,
    team = g.teams[consultantTeam];
  const { insider, quality, advice, forecasts, daysLeft, trainingLeft } =
    marketAdvice(g);
  const days = g.stocks[0].history.length;
  const book = g.shortBook,
    exposure = shorts(g);
  const net = book.gross - book.borrow - book.fees;
  const order = (sector: number, amount: number, short = false) => {
    dispatch({ kind: short ? "short" : "trade", sector, amount });
    setTicket(null);
  };
  const { leader, headlines, impulse } = g.marketNews;
  const choose = (value: number) =>
    dispatch({ kind: "rule", key: "inside", value });
  return (
    <>
      <section className="box marketDesk marketResearch">
        <div className="marketHeading">
          <h3>Investment strategy</h3>
          <button
            className="secondary small"
            onClick={() => go(Screen.Workforce)}
          >
            {team.count ? "Manage consultants" : "Hire consultants"} ↗
          </button>
        </div>
        <div
          className="strategyChoices"
          role="group"
          aria-label="Investment strategy"
        >
          <button aria-pressed={!insider} onClick={() => choose(0)}>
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
              {!insider && trainingLeft > 0 && (
                <ConsultantMessage text={advice} />
              )}
            </span>
          </button>
          <button aria-pressed={insider} onClick={() => choose(1)}>
            <Eye size={19} />
            <span>
              <strong>Evil · Trade with foresight</strong>
              <p>
                Illegal. Final audit fine of {100 * insiderFineRate}% of capital
                per day, up to 30%. Licence revoked at {insiderLicenceLimit}{" "}
                days.
              </p>
            </span>
          </button>
        </div>
        <div className="advice">
          {!locked &&
            (quality > 0 || insider) &&
            (insider ? advice : <ConsultantMessage text={advice} />)}
        </div>
        <p>
          {(insider || quality > 0) && (
            <>
              {insider
                ? "Tomorrow’s move · +" +
                  pct(100 * g.p.insiderGain) +
                  " annualised on holdings"
                : `${reportDays}-day outlook · Next report in ${daysLeft}d`}
              <Help label="forecast accuracy">
                More consultants and higher skill narrow forecast errors.
                Unexpected events can still move prices.
              </Help>
            </>
          )}
          {insiderDays(g) > 0 && (
            <strong className="bad">
              Insider access on {insiderDays(g)} days. Switching off leaves the
              evidence on file.
            </strong>
          )}
        </p>
      </section>
      <section className="box marketDesk">
        <div className="marketHeading">
          <h3>
            Sector markets
            <Help label="market trends">
              Trends start at the beginning of the chart. News shows immediate
              price moves and can shift returns for months. Forecasts use
              current conditions, with uncertainty in percentage points.
              Reputation effects apply per 10% allocation.
            </Help>
          </h3>
          <button
            type="button"
            className="secondary small"
            aria-pressed={details}
            onClick={() => setDetails(!details)}
          >
            {details ? "Hide" : "Show"} risk details
          </button>
        </div>
        {details && g.day < 730 && (
          <p>
            <strong>{world.sectors[leader]}</strong> · Early demand boost fades
            over time.
          </p>
        )}
        <div
          className="marketKpis"
          role="group"
          aria-label="Investment limits and fees"
        >
          <ExposureCard
            label="Equity exposure"
            amount={equities(g) + exposure}
            limit={equityLimit(g)}
            help={`Longs and shorts together can use up to ${pct(100 * equityCap)} of capital. Each long sector is limited to ${pct(100 * sectorCap)}, each short to ${pct(100 * shortSectorCap)}. Total shorts are limited to ${pct(100 * shortCap)}.`}
          />
          <ExposureCard
            label="Bonds"
            amount={bonds(g)}
            limit={Math.max(0, capital(g) * bondCap)}
            help={`Bonds can use up to ${pct(100 * bondCap)} of capital. Max leaves enough cash to cover required capital after fees. Bonds cannot be shorted.`}
          />
          <div className="marketKpi">
            <div className="kpiLabel">
              <small>Trading fee</small>
              <Help label="trading fee">
                Each {money(lot)} lot costs {money(lot * tradeFee)} to trade.
                Automatic sales and covers also incur fees. Short borrowing is
                charged separately.
              </Help>
            </div>
            <div>
              <strong>{pct(100 * tradeFee)}</strong> <span>each way</span>
            </div>
          </div>
        </div>
        {details && (
          <p>
            Required {money(required(g))} including{" "}
            {money(investmentReserve(g))} investment risk. Each {money(lot)}{" "}
            adds {money(lot * equityWeight(g))} for equities,{" "}
            {money(lot * bondWeight)} for bonds or {money(lot * shortMargin)}{" "}
            for shorts.
          </p>
        )}
        {book.fees > 0 && (
          <div className="shortSummary">
            <strong>Shorts {money(exposure, true)}</strong>
            <span>Margin {money(exposure * shortMargin, true)}</span>
            <span>
              Net on all shorts{" "}
              <b className={net < 0 ? "bad" : "good"}>{money(net)}</b>
              <Help label="short result">
                Price moves {money(book.gross)} less {money(book.fees)} trading
                fees and {money(book.borrow)} borrowing costs. Includes closed
                shorts. Forced covers {book.calls}.
              </Help>
            </span>
            {shortWatchActive(g) && (
              <strong className="amber">Regulator watching</strong>
            )}
          </div>
        )}
        {g.campaign?.mode === "ranked" && (
          <p className="marketLock">
            <span className="lotHint">{money(lot, true)} per lot · </span>
            <strong>
              {locked
                ? "Trading resumes in " + locked + " days"
                : g.allocation.traded === g.day
                  ? "Finish your orders today"
                  : "Ranked allocation"}
            </strong>{" "}
            ·{" "}
            {locked
              ? "Orders locked, including exits."
              : "Trade today, then wait " + allocationDays + " days."}
            <Help label="ranked trading">
              Holdings above limits are trimmed every {allocationDays} days from
              your last trade and at the finish. Shorts can be closed
              automatically during the lock and always close at the finish.
              {g.allocation.trimmed >= 1 &&
                " Automatic sales so far total " +
                  money(g.allocation.trimmed) +
                  "."}
            </Help>
          </p>
        )}
        {headlines.length > 0 && (
          <div className="advice marketHeadlines">
            <strong>
              Day {headlines[0].day} · {headlines[0].title}
            </strong>
            <span>{headlines[0].moves}</span>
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
        <div className="table marketTable">
          <table>
            <thead>
              <tr>
                {[
                  "Sector",
                  "Price",
                  days ? days + "-day trend" : "Trend",
                  ...(insider || quality
                    ? [insider ? "Tomorrow · tip" : reportDays + "-day outlook"]
                    : []),
                  ...(details
                    ? ["Expected / yr", "Volatility", "Rep / yr"]
                    : []),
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
                const name = world.sectors[i],
                  limit = buyLimit(g, i),
                  max = shortLimit(g, i);
                const value = s.price * s.units,
                  held = shortValue(s),
                  position = s.short;
                const pnl = position
                  ? (position.entry - s.price) * position.units
                  : 0;
                const open =
                  ticket === i && !value && (!!position || max >= 0.01);
                return (
                  <Fragment key={i}>
                    <tr className={open ? "selectedMarket" : ""}>
                      <td>
                        <strong>{name}</strong>
                        {g.day < 730 && leader === i && !details && (
                          <Help label="early demand boost">
                            Extra early demand lifts the expected return for
                            this sector and fades over time.
                          </Help>
                        )}
                      </td>
                      <td>€{s.price.toFixed(2)}</td>
                      <td className="marketTrend">
                        <Trend stock={s} />
                      </td>
                      {forecast && (
                        <td className="marketForecast">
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
                        </td>
                      )}
                      {details && (
                        <>
                          <td data-label="Expected / yr">
                            {pct(
                              100 *
                                (g.p["return" + i] +
                                  openingTrend(g, i, g.day + 1) +
                                  impulse[i]),
                            )}
                          </td>
                          <td data-label="Volatility">
                            {pct(100 * g.p["vol" + i])}
                          </td>
                          <td data-label="Rep / yr">
                            {g.p["image" + i] > 0 ? "+" : ""}
                            {g.p["image" + i]}
                          </td>
                        </>
                      )}
                      <td className="marketPosition">
                        {position ? (
                          <>
                            <strong className="amber">
                              Short {money(held, true)}
                            </strong>
                            <p className={pnl < 0 ? "bad" : "good"}>
                              {money(pnl)} before fees
                            </p>
                          </>
                        ) : value ? (
                          money(value, true)
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <div
                          className="actions"
                          role="group"
                          aria-label={name + " orders"}
                        >
                          {!position && (
                            <>
                              <button
                                className="primary"
                                disabled={limit < lot}
                                onClick={() => order(i, lot)}
                              >
                                Buy
                              </button>
                              <button
                                className="secondary"
                                disabled={limit < 0.01}
                                title={"Buy up to " + money(limit)}
                                onClick={() => order(i, limit)}
                              >
                                Max
                              </button>
                            </>
                          )}
                          {i > 0 && !value && (
                            <button
                              className="secondary shortButton"
                              disabled={!position && max < 0.01}
                              aria-expanded={open}
                              onClick={() => setTicket(open ? null : i)}
                            >
                              {position
                                ? locked
                                  ? "Details"
                                  : "Manage"
                                : "Short"}
                            </button>
                          )}
                          {(position || value > 0) && (
                            <>
                              <button
                                className="secondary"
                                disabled={!!locked}
                                onClick={() =>
                                  order(
                                    i,
                                    -Math.min(lot, held || value),
                                    !!position,
                                  )
                                }
                              >
                                {position ? "Cover" : "Sell"}
                              </button>
                              <button
                                className="secondary"
                                disabled={!!locked}
                                onClick={() =>
                                  order(i, -(held || value), !!position)
                                }
                              >
                                Exit
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="shortTicket">
                        <td
                          colSpan={5 + (details ? 3 : 0) + (forecast ? 1 : 0)}
                        >
                          <ShortTicket
                            game={g}
                            sector={i}
                            max={max}
                            close={() => setTicket(null)}
                            submit={(amount) => order(i, amount, true)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
