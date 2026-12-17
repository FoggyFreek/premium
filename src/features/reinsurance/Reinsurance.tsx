import { CloudLightning, CalendarRange } from "lucide-react";
import { Help } from "../../components/Help";
import { treatyReview } from "../../engine/review";
import { dispatch, useGame } from "../../stores/game";
import { money } from "../../lib/format";
import { SolvencyInsight } from "../../components/SolvencyInsight";
import {
  prices,
  priceRate,
  quoteTreaty,
  renewalYear,
  type Election,
} from "../../engine/reinsurance";

export function Reinsurance() {
  const g = useGame(),
    r = g.reinsurance,
    active = r.years[g.period],
    year = renewalYear(g.day);
  const next = r.next,
    quote = quoteTreaty(g.annual, next);
  const items = g.y.items;
  const spent = (items.xlPremium ?? 0) + (items.stopPremium ?? 0);
  const received = Math.abs(
    (items.xlRecovery ?? 0) + (items.stopRecovery ?? 0),
  );
  const open = !g.ending && year < g.p.years;
  const enabled = open && g.annual > 0;
  const choose = (choice: Election) =>
    dispatch({ kind: "reinsurance", year, choice });
  const premium = quote.xlPremium + quote.stopPremium;
  const start = 2025 + year;
  const levels = (key: keyof Election) => {
    const xl = key === "xl";
    return (
      <section>
        <h3>
          {xl ? <CloudLightning /> : <CalendarRange />}
          {xl ? "Event excess of loss (XL)" : "Annual stop-loss"}
          {xl && <Help label="covered events">One incident can include a pile-up, theft spree, mass travel cancellation or weather event.</Help>}
        </h3>
        <p>
          {xl
            ? "Pays 100% above the retention per event."
            : "Pays 90% above the annual retention after XL."}
        </p>
        <div
          className="treatyOptions"
          role="radiogroup"
          aria-label={xl ? "Event XL retention" : "Stop-loss retention"}
        >
          <small>Retention</small>
          <small>Annual price</small>
          {[
            [0, 0],
            ...Object.keys(prices[key]).map((k) => [
              Number(k),
              priceRate(key, { ...next, [key]: Number(k) }),
            ]),
          ].map(([level, rate]) => (
            <label key={level} className={next[key] === level ? "chosen" : ""}>
              <input
                type="radio"
                name={key}
                disabled={!enabled}
                checked={next[key] === level}
                onChange={() => choose({ ...next, [key]: level })}
              />
              <span>
                {level ? level + "%" : "No cover"}
                {level > 0 && <em>{money((g.annual * level) / 100)}</em>}
              </span>
              <span>
                {money((g.annual * rate) / 100)}
                {level > 0 && <em>{rate}%</em>}
              </span>
            </label>
          ))}
        </div>
        <p>
          Annual payout limit{" "}
          <strong>{money(xl ? quote.xlLimit : quote.stopLimit)}</strong> ·{" "}
          {xl ? "30%" : "31.5%"} of opening premium
        </p>
      </section>
    );
  };
  return (
    <div className="treaties">
      <section>
        <div className="treatyHeader">
          <h2>
            {2025 + g.period} ·{" "}
            {active
              ? [active.xl && "Event XL", active.stop && "Stop-loss"]
                  .filter(Boolean)
                  .join(" + ")
              : "No active cover"}
          </h2>
          <small>Year to date</small>
        </div>
        <div className="treatyStats">
          {(
            [
              ["Premium charged", spent],
              ["Cash recovered", received],
              ["Pending reserve credit", r.credit],
              ["Net cash impact", received - spent],
            ] as const
          ).map(([label, n]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{money(n)}</strong>
            </div>
          ))}
        </div>
        {active && (
          <>
            {!!active.xl && (
              <p>
                XL · You retain {money(active.xlRetention)} per event.{" "}
                {money(active.xlLimit - active.incurred.xl)} of cover remains
                after open claims.
              </p>
            )}
            {!!active.stop && (
              <p>
                Stop-loss · {money(active.incurred.total - active.incurred.xl)}{" "}
                of losses toward the {money(active.stopRetention)} threshold.{" "}
                {money(active.stopLimit - active.incurred.stop)} of cover
                remains.
              </p>
            )}
            <p>Locked through December<Help label="pending recoveries">Pending recoveries lower required capital and become cash when you pay eligible claims.</Help></p>
          </>
        )}
      </section>
      {open && (
        <>
          <div className="treatyHeader">
            <h2>{start} · Annual selection</h2>
            {!!active && (
              <button
                className="secondary"
                disabled={!enabled}
                onClick={() => choose({ xl: active.xl, stop: active.stop })}
              >
                Use current terms
              </button>
            )}
          </div>
          <p>
            {enabled
              ? "Pick one or both · Autosaves · Locks for one year in January · No auto-renewal"
              : "Issue policies for a quote. Cover starts next January."}
          </p>
          <p>Annualised premium {money(g.annual)} · Growth reduces the share covered
            <Help label="coverage basis">Prices, retentions and limits use annualised premium at inception. If the book grows, only the opening share of each new claim is covered. Events count in the year they start.</Help>
          </p>
          {!!next.xl && (
            <p className="good">
              Stop-loss prices include a 50% discount because XL pays first.
            </p>
          )}
          <div className="treatyGrid">
            {levels("xl")}
            {levels("stop")}
          </div>
          <section className="treatyHeader" aria-live="polite">
            <div>
              <small>
                {start} · {premium ? "Scheduled premium" : "No cover scheduled"}
              </small>
              <h2>
                {money(premium)} <span> / year</span>
              </h2>
            </div>
            {premium > 0 && (
              <>
                <p>Charged daily · about {money(premium / 365)} per day</p>
                <button
                  className="secondary"
                  onClick={() => choose({ xl: 0, stop: 0 })}
                >
                  Clear selection
                </button>
              </>
            )}
          </section>
        </>
      )}
      {Object.keys(r.years).length > 0 && (
        <section>
          <h3>Contract history<Help label="contract history">Receipts include later settlements by contract year. See Financial statement → Costs for accounting years. Headroom change includes recoveries and reserve relief less premiums. Covered losses are before recoveries.</Help></h3>
          <div className="treatyHistory pinnedTable">
            <table>
              <thead>
                <tr>
                  {[
                    "Year",
                    "XL retention",
                    "Stop-loss retention",
                    "Annual price",
                    "XL received",
                    "Stop-loss received",
                    "Covered losses",
                    "Premium charged",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                  <th>
                    <SolvencyInsight />
                    Headroom change
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(r.years)
                  .reverse()
                  .map(([i, t]) => (
                    <tr key={i}>
                      <td>{2025 + Number(i)}</td>
                      <td>{t.xl ? money(t.xlRetention) : "—"}</td>
                      <td>{t.stop ? money(t.stopRetention) : "—"}</td>
                      <td>{money(t.xlPremium + t.stopPremium)}</td>
                      <td>{money(t.paid.xl)}</td>
                      <td>{money(t.paid.stop)}</td>
                      <td>{money(t.incurred.total)}</td>
                      <td>{money(treatyReview(g, Number(i)).premium)}</td>
                      <td>{money(treatyReview(g, Number(i)).marginChange)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
