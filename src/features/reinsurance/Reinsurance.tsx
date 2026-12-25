import { Metrics } from "../../components/Metrics";
import { CloudLightning, CalendarRange } from "lucide-react";
import { Help } from "../../components/Help";
import { treatyReview } from "../../engine/review";
import { weatherStress, reserveStress } from "../../engine/weatherStress";
import { world } from "../../engine/model";
import { dispatch, useGame } from "../../stores/game";
import { money, decimal, pct, rounded } from "../../lib/format";
import { SolvencyInsight } from "../../components/SolvencyInsight";
import {
  prices,
  priceRate,
  quoteTreaty,
  renewalAdjustments,
  renewalYear,
  type Election,
} from "../../engine/reinsurance";
import { translator } from "../../lib/i18n";

const tr = translator("reinsurance");

export function Reinsurance() {
  const g = useGame(),
    r = g.reinsurance,
    active = r.years[g.period],
    year = renewalYear(g.day);
  const next = r.next,
    adjustments = renewalAdjustments(r, year),
    quote = quoteTreaty(g.annual, next, adjustments);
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
  const event = enabled ? weatherStress(g) : undefined;
  const stress = event && reserveStress(g, event.gross, quote);
  const start = 2025 + year;
  const levels = (key: keyof Election) => {
    const xl = key === "xl";
    const adjustment = adjustments[key];
    return (
      <section>
        <h3>
          {xl ? <CloudLightning /> : <CalendarRange />}
          {tr(xl ? "Event excess of loss (XL)" : "Annual stop-loss")}
          {xl && (
            <Help label={tr("covered events")}>
              {tr(
                "One incident can include a pile-up, theft spree, mass travel cancellation or weather event.",
              )}
            </Help>
          )}
        </h3>
        <Metrics
          items={[
            [
              tr(
                xl
                  ? "Above retention / event"
                  : "Above annual retention after XL",
              ),
              xl ? "100%" : "90%",
            ],
            [
              tr("Annual payout limit"),
              money(xl ? quote.xlLimit : quote.stopLimit),
            ],
            [
              tr("Limit / opening premium"),
              xl ? "30%" : decimal(31.5, 1) + "%",
            ],
            [
              tr("Projected renewal adjustment"),
              (adjustment > 0 ? "+" : "") + decimal(adjustment, 0) + "%",
            ],
          ]}
        />
        <div
          className="treatyOptions"
          role="radiogroup"
          aria-label={tr(xl ? "Event XL retention" : "Stop-loss retention")}
        >
          <small>{tr("Retention")}</small>
          <small>{tr("Annual price")}</small>
          {[
            [0, 0],
            ...Object.keys(prices[key]).map((k) => [
              Number(k),
              priceRate(key, { ...next, [key]: Number(k) }, adjustment),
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
                {tr(level ? level + "%" : "No cover")}
                {level > 0 && <em>{money((g.annual * level) / 100)}</em>}
              </span>
              <span>
                {money((g.annual * rate) / 100)}
                {level > 0 && (
                  <em>
                    {decimal(rate, 4).replace(/0+$/, "").replace(/[.,]$/, "")}%
                  </em>
                )}
              </span>
            </label>
          ))}
        </div>
      </section>
    );
  };
  return (
    <div className="treaties">
      <section>
        <div className="treatyHeader">
          <h2>
            {2025 + g.period} ·{" "}
            {tr(
              active
                ? [active.xl && "Event XL", active.stop && "Stop-loss"]
                    .filter(Boolean)
                    .join(" + ")
                : "No active cover",
            )}
          </h2>
          <small>{tr("Year to date")}</small>
        </div>
        <div className="statCards treatyStats">
          {(
            [
              ["Premium charged", spent],
              ["Cash recovered", received],
              ["Pending reserve credit", r.credit],
              ["Net cash impact", received - spent],
            ] as const
          ).map(([label, n]) => (
            <div key={label}>
              <small>{tr(label)}</small>
              <strong>{money(n)}</strong>
            </div>
          ))}
        </div>
        {active && (
          <>
            <Metrics
              items={[
                !!active.xl && [tr("XL retention"), money(active.xlRetention)],
                !!active.xl && [
                  tr("XL remaining"),
                  money(active.xlLimit - active.incurred.xl),
                  1 - active.incurred.xl / active.xlLimit,
                ],
                !!active.stop && [
                  tr("Losses / stop-loss threshold"),
                  money(active.incurred.total - active.incurred.xl) +
                    " / " +
                    money(active.stopRetention),
                  (active.incurred.total - active.incurred.xl) /
                    active.stopRetention,
                ],
                !!active.stop && [
                  tr("Stop-loss remaining"),
                  money(active.stopLimit - active.incurred.stop),
                  1 - active.incurred.stop / active.stopLimit,
                ],
              ]}
            />
            <p>
              {tr("Locked through December")}
              <Help label={tr("pending recoveries")}>
                {tr(
                  "Pending recoveries lower required capital and become cash when you pay eligible claims.",
                )}
              </Help>
            </p>
          </>
        )}
      </section>
      {open && (
        <>
          <div className="treatyHeader">
            <h2>
              {start} {tr("· Annual selection")}
            </h2>
            {!!active && (
              <button
                className="secondary"
                disabled={!enabled}
                onClick={() => choose({ xl: active.xl, stop: active.stop })}
              >
                {tr("Use current terms")}
              </button>
            )}
          </div>
          <p>
            {tr(
              enabled
                ? "Locks in January for one year · No auto-renewal"
                : "Issue policies for a quote. Cover starts next January.",
            )}{" "}
            <Help label={tr("coverage basis")}>
              {tr(
                "Prices, retentions and limits use annualised premium at inception. If the book grows, only the opening share of each new claim is covered. Events count in the year they start.",
              )}{" "}
              {tr(
                "Stop-loss prices include a 50% discount because XL pays first.",
              )}
            </Help>
          </p>
          <p>
            {tr(
              "Each cover renews separately. A year without a recovery cuts the rate by 10% of the base rate. A paid or pending recovery adds 20% instead.",
            )}{" "}
            {tr(
              "The adjustment is capped at ±50% and resets after a year without cover.",
            )}
          </p>
          {enabled && (
            <Metrics
              items={[
                [tr("Annualised premium"), money(g.annual)],
                [tr("Event XL"), money(quote.xlPremium)],
                [tr("Stop-loss"), money(quote.stopPremium)],
                !!next.xl && [tr("Stop-loss discount"), "50%"],
              ]}
            />
          )}
          <div className="treatyGrid">
            {levels("xl")}
            {levels("stop")}
          </div>
          {event && stress && (
            <section aria-live="polite">
              <h3>
                <CloudLightning />
                {tr("Weather stress test")}
                <Help label={tr("Weather stress test")}>
                  {tr(
                    "The largest estimated loss from a published storm, flood or fire on today’s book. Uses historical rates, current terms and the opening repair load. Assumes unused limits and no other new claims. Excludes premiums, future growth, campaigns and settlement delays.",
                  )}
                </Help>
              </h3>
              <p>
                {tr(
                  "{0} ({1}) · {2} exposed policies · About {3} claims",
                  tr(event.name),
                  event.year,
                  rounded(event.policies),
                  rounded(event.claims),
                )}
              </p>
              <Metrics
                items={[
                  [tr("Estimated loss"), money(event.gross)],
                  [
                    tr("Recovery with selection"),
                    money(stress.xl + stress.stop),
                  ],
                  [tr("Solvency without cover"), pct(stress.bare)],
                  [tr("Solvency with selection"), pct(stress.covered)],
                ]}
              />
              <p>
                {tr(
                  "{0} · Exposed market share {1} · Repair cost increase {2}",
                  tr(world.cities[event.area].label),
                  pct(event.share * 100),
                  pct((event.surge - 1) * 100),
                )}
              </p>
              <small>
                {tr(
                  "From year four, severe weather can raise repair costs where exposed policies exceed 0.5% of the province’s population. Adjust regional prices, run prevention or buy event cover.",
                )}
              </small>
            </section>
          )}
          <section className="treatyHeader" aria-live="polite">
            <div>
              <small>
                {start} ·{" "}
                {tr(premium ? "Scheduled premium" : "No cover scheduled")}
              </small>
              <h2>
                {money(premium)} <span> {tr("/ year")}</span>
              </h2>
            </div>
            {premium > 0 && (
              <>
                <p>
                  {money(premium / 365)} {tr("/day")}
                </p>
                <button
                  className="secondary"
                  onClick={() => choose({ xl: 0, stop: 0 })}
                >
                  {tr("Clear selection")}
                </button>
              </>
            )}
          </section>
        </>
      )}
      {Object.keys(r.years).length > 0 && (
        <section>
          <h3>
            {tr("Contract history")}
            <Help label={tr("contract history")}>
              {tr(
                "Receipts include later settlements by contract year. See Financial statement → Costs for accounting years. Headroom change includes recoveries and reserve relief less premiums. Covered losses are before recoveries.",
              )}
            </Help>
          </h3>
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
                    <th key={h}>{tr(h)}</th>
                  ))}
                  <th>
                    <SolvencyInsight />
                    {tr("Headroom change")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(r.years)
                  .reverse()
                  .map(([i, t]) => (
                    <tr key={i}>
                      <td>{2025 + Number(i)}</td>
                      <td>{tr(t.xl ? money(t.xlRetention) : "—")}</td>
                      <td>{tr(t.stop ? money(t.stopRetention) : "—")}</td>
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
