import { Fragment, useRef, useState } from "react";
import { CircleUserRound, Eye } from "lucide-react";
import { Screen } from "../../lib/screens";
import { Help } from "../../components/Help";
import { useGame, dispatch, go } from "../../stores/game";
import { money, pct, decimal, grouped } from "../../lib/format";
import {
  marketAdvice,
  reportDays,
  consultantTeam,
  annualSalary,
} from "../../engine/markets";
import {
  insiderDays,
  insiderLicenceLimit,
  insiderFineRate,
} from "../../engine/audit";
import {
  world,
  capital,
  equities,
  bonds,
  equityLimit,
  equityCap,
  sectorCap,
  bondCap,
  allocationDays,
  lockedDays,
  buyLimit,
  tradeFee,
  shorts,
  shortValue,
  shortLimit,
  shortMargin,
  shortWatchActive,
  shortCap,
  shortSectorCap,
} from "../../engine/model";
import { MarketPulse, sectorConditions } from "./MarketPulse";
import { Trend, signed } from "./Trend";
import { ShortTicket } from "./ShortTicket";
import { translator } from "../../lib/i18n";

const tr = translator("investments");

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
    <div>
      <small>
        {tr(label)}
        <Help label={tr(label.toLowerCase())}>{tr(help)}</Help>
      </small>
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
      <span>“{tr(text)}”</span>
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
  const sectors = sectorConditions(g);
  const headers = [
    tr("Sector") + " · " + tr(days ? days + "-day trend" : "Trend"),
    ...(insider || quality
      ? [insider ? "Tomorrow · tip" : reportDays + "-day outlook"]
      : []),
    ...(details ? ["Expected / yr", "Volatility"] : []),
    "Reputation / yr",
    "Position",
    "Trade " + money(lot, true),
  ];
  const tickers = useRef<(HTMLTableRowElement | null)[]>([]);
  function inspect(i: number) {
    const ticker = tickers.current[i];
    ticker?.focus({ preventScroll: true });
    ticker?.scrollIntoView?.({ block: "center" });
  }
  const recordedDays = insiderDays(g);
  const warning = useRef<HTMLDialogElement>(null);
  const choose = (value: 0 | 1) => {
    if (insider !== Boolean(value))
      dispatch({ kind: "rule", key: "inside", value });
  };
  return (
    <>
      <dialog
        ref={warning}
        className="dialog"
        role="alertdialog"
        aria-labelledby="foresightTitle"
        aria-describedby="foresightWarning"
      >
        <h2 id="foresightTitle">
          <Eye size={20} className="bad" aria-hidden />{" "}
          {tr("Trade with foresight?")}
        </h2>
        <p id="foresightWarning">
          <strong className="bad">{tr("Even one day stays on file.")}</strong>{" "}
          {tr(
            "Turning on foresight immediately records a day of insider access, even if you switch it off before making a trade.",
          )}
        </p>
        <div className="actions">
          <button
            className="secondary"
            onClick={() => warning.current?.close()}
          >
            {tr("Cancel")}
          </button>
          <button
            className="danger"
            onClick={() => {
              warning.current?.close();
              choose(1);
            }}
          >
            {tr("Enable foresight")}
          </button>
        </div>
      </dialog>
      <section className="box marketDesk marketResearch">
        <div className="marketHeading">
          <h3>{tr("Investment strategy")}</h3>
          <button
            className="secondary small"
            onClick={() => go(Screen.Workforce)}
          >
            {tr(team.count ? "Manage investment team" : "Hire investment team")}{" "}
            ↗
          </button>
        </div>
        <div
          className="strategyChoices"
          role="group"
          aria-label={tr("Investment strategy")}
        >
          <button aria-pressed={!insider} onClick={() => choose(0)}>
            <span>
              <strong>{tr("Good · Investment team research")}</strong>
              <p>
                {team.count
                  ? tr(
                      "{0} staff · Skill {1}/5 · {2}/yr",
                      team.count,
                      decimal(team.skill, 1),
                      money(team.count * annualSalary(g, consultantTeam), true),
                    )
                  : tr(
                      "{0} / hire per year",
                      money(annualSalary(g, consultantTeam), true),
                    )}
              </p>
              {!insider && trainingLeft > 0 && (
                <ConsultantMessage text={advice} />
              )}
            </span>
          </button>
          <button
            aria-pressed={insider}
            aria-haspopup="dialog"
            onClick={() => {
              if (!insider) warning.current?.showModal();
            }}
          >
            <Eye size={19} />
            <span>
              <strong>{tr("Evil · Trade with foresight")}</strong>
              <p>
                {tr(
                  "Illegal · Final fine {0}% of capital/day, capped at 30% · Licence revoked at {1} days",
                  decimal(100 * insiderFineRate, 1),
                  insiderLicenceLimit,
                )}
              </p>
            </span>
          </button>
        </div>
        <div className="advice">
          {!locked &&
            (quality > 0 || insider) &&
            (insider ? tr(advice) : <ConsultantMessage text={advice} />)}
        </div>
        <p>
          {(insider || quality > 0) && (
            <>
              {tr(
                insider
                  ? "Tomorrow’s move · +" +
                      pct(100 * g.p.insiderGain) +
                      " annualised on holdings"
                  : `${reportDays}-day outlook · Next report in ${daysLeft}d`,
              )}
              <Help label={tr("forecast accuracy")}>
                {tr(
                  "A larger, more skilled investment team makes more accurate forecasts. Unexpected events can still move prices.",
                )}
              </Help>
            </>
          )}
          {recordedDays > 0 && (
            <strong className="bad">
              {recordedDays === 1
                ? tr(
                    "Insider access on 1 day. Switching off leaves the evidence on file.",
                  )
                : tr(
                    "Insider access on {0} days. Switching off leaves the evidence on file.",
                    grouped(recordedDays),
                  )}
            </strong>
          )}
        </p>
      </section>
      <section className="box marketDesk">
        <div className="marketHeading">
          <h3>
            {tr("Sector markets")}
            <Help label={tr("market trends")}>
              {tr(
                "Trends start at the beginning of the chart. News shows immediate price moves and can shift returns for months. Forecasts use current conditions, with uncertainty in percentage points. Reputation effects apply per 10% allocation.",
              )}
            </Help>
          </h3>
          <button
            type="button"
            className="secondary small"
            aria-pressed={details}
            onClick={() => setDetails(!details)}
          >
            {tr(details ? "Hide" : "Show")} {tr("risk details")}
          </button>
        </div>
        <MarketPulse g={g} sectors={sectors} inspect={inspect} />
        <div
          className="marketKpis statCards statTiles"
          role="group"
          aria-label={tr("Investment limits and fees")}
        >
          <ExposureCard
            label={tr("Equity exposure")}
            amount={equities(g) + exposure}
            limit={equityLimit(g)}
            help={tr(
              `Longs and shorts together can use up to ${pct(100 * equityCap)} of capital. Each long sector is limited to ${pct(100 * sectorCap)}, each short to ${pct(100 * shortSectorCap)}. Total shorts are limited to ${pct(100 * shortCap)}.`,
            )}
          />
          <ExposureCard
            label={tr("Bonds")}
            amount={bonds(g)}
            limit={Math.max(0, capital(g) * bondCap)}
            help={tr(
              `Bonds can use up to ${pct(100 * bondCap)} of capital. Max leaves enough cash to cover required capital after fees. Bonds cannot be shorted.`,
            )}
          />
          <div>
            <small>
              {tr("Trading fee")}
              <Help label={tr("trading fee")}>
                {tr("Each")} {money(lot)} {tr("lot costs")}{" "}
                {money(lot * tradeFee)}{" "}
                {tr(
                  "to trade. Automatic sales and covers also incur fees. Short borrowing is charged separately.",
                )}
              </Help>
            </small>
            <div>
              <strong>{pct(100 * tradeFee)}</strong>{" "}
              <span>{tr("each way")}</span>
            </div>
          </div>
        </div>
        {book.fees > 0 && (
          <div className="shortSummary">
            <strong>
              {tr("Shorts")} {money(exposure, true)}
            </strong>
            <span>
              {tr("Margin")} {money(exposure * shortMargin, true)}
            </span>
            <span>
              {tr("Net on all shorts")}{" "}
              <b className={net < 0 ? "bad" : "good"}>{money(net)}</b>
              <Help label={tr("short result")}>
                {tr("Price moves")} {money(book.gross)} {tr("less")}{" "}
                {money(book.fees)} {tr("trading fees and")} {money(book.borrow)}{" "}
                {tr("borrowing costs. Includes closed shorts. Forced covers")}{" "}
                {book.calls}.
              </Help>
            </span>
            {shortWatchActive(g) && (
              <strong className="amber">{tr("Regulator watching")}</strong>
            )}
          </div>
        )}
        {g.campaign?.mode === "ranked" && (
          <p className="marketLock">
            <span className="lotHint">
              {money(lot, true)} {tr("per lot ·")}{" "}
            </span>
            <strong>
              {tr(
                locked
                  ? "Trading resumes in " + locked + " days"
                  : g.allocation.traded === g.day
                    ? "Finish your orders today"
                    : "Ranked allocation",
              )}
            </strong>{" "}
            ·{" "}
            {tr(
              locked
                ? "Orders locked, including exits."
                : "Trade today, then wait " + allocationDays + " days.",
            )}
            <Help label={tr("ranked trading")}>
              {tr("Holdings above limits are trimmed every")} {allocationDays}{" "}
              {tr(
                "days from your last trade and at the finish. Shorts can be closed automatically during the lock and always close at the finish.",
              )}
              {tr(
                g.allocation.trimmed >= 1 &&
                  " Automatic sales so far total " +
                    money(g.allocation.trimmed) +
                    ".",
              )}
            </Help>
          </p>
        )}
        <div className="table marketTable">
          <table>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{tr(h)}</th>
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
                const reputation = g.p["image" + i];
                return (
                  <Fragment key={i}>
                    <tr
                      ref={(node) => {
                        tickers.current[i] = node;
                      }}
                      tabIndex={-1}
                      className={open ? "selectedMarket" : ""}
                    >
                      <td className="marketTrend">
                        <Trend stock={s}>
                          <strong>{tr(name)}</strong>
                        </Trend>
                      </td>
                      {forecast && (
                        <td className="marketForecast">
                          <>
                            <strong className="amber">
                              {tr(forecast.action)}
                            </strong>
                            <p>
                              {signed(100 * forecast.estimate)}
                              {tr(
                                !insider &&
                                  " ±" +
                                    decimal(100 * forecast.uncertainty, 2) +
                                    " pp",
                              )}
                            </p>
                          </>
                        </td>
                      )}
                      {details && (
                        <>
                          <td data-label={tr("Expected / yr")}>
                            {pct(100 * sectors[i].expected)}
                          </td>
                          <td data-label={tr("Volatility")}>
                            {pct(100 * sectors[i].volatility)}
                          </td>
                        </>
                      )}
                      <td
                        className="marketReputation"
                        data-label={tr("Reputation / yr")}
                      >
                        <span
                          className={
                            reputation > 0
                              ? "tickerGain"
                              : reputation < 0
                                ? "tickerLoss"
                                : undefined
                          }
                        >
                          {reputation > 0 ? "+" : ""}
                          {grouped(reputation)}
                        </span>
                      </td>
                      <td className="marketPosition">
                        {position ? (
                          <>
                            <strong className="amber">
                              {tr("Short")} {money(held, true)}
                            </strong>
                            <p className={pnl < 0 ? "bad" : "good"}>
                              {money(pnl)} {tr("before fees")}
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
                          aria-label={tr(name + " orders")}
                        >
                          {!position && (
                            <>
                              <button
                                className="primary"
                                disabled={limit < lot}
                                onClick={() => order(i, lot)}
                              >
                                {tr("Buy")}
                              </button>
                              <button
                                className="secondary"
                                disabled={limit < 0.01}
                                title={tr("Buy up to " + money(limit))}
                                onClick={() => order(i, limit)}
                              >
                                {tr("Max")}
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
                              {tr(
                                position
                                  ? locked
                                    ? "Details"
                                    : "Manage"
                                  : "Short",
                              )}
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
                                {tr(position ? "Cover" : "Sell")}
                              </button>
                              <button
                                className="secondary"
                                disabled={!!locked}
                                onClick={() =>
                                  order(i, -(held || value), !!position)
                                }
                              >
                                {tr("Exit")}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="shortTicket">
                        <td colSpan={headers.length}>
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
