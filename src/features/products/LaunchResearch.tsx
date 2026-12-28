import { Comparison, ComparisonRow } from "./Comparison";
import { usePhone } from "../../components/usePhone";
import { Metrics } from "../../components/Metrics";
import { useRef, useState } from "react";
import { useGame, reviewClaims, go } from "../../stores/game";
import { Screen } from "../../lib/screens";
import { productResearch } from "../../engine/productResearch";
import { operatingBudget } from "../../engine/review";
import { opportunity } from "../../engine/underwriting";
import { openingSchedule } from "./openingSchedule";
import { money, pct, decimal, grouped, scoreMoney } from "../../lib/format";
import { world } from "../../engine/model";
import { ArrowUpRight } from "lucide-react";
import { Help } from "../../components/Help";
import { translator } from "../../lib/i18n";

const tr = translator("products");

const change = (v: number | null) =>
  v == null ? "—" : (v > 0 ? "+" : "") + pct(v);
const loss = (v: number | null) => (v == null ? "—" : pct(v * 100));
export function LaunchResearch({
  line,
  pick,
  edit,
}: {
  line: number;
  pick: (l: number) => void;
  edit: () => void;
}) {
  const phone = usePhone();
  const regional = useRef<HTMLElement>(null);
  const g = useGame(),
    r = productResearch(g),
    focus = r.lines[line];
  const budget = operatingBudget(g);
  const offer = opportunity(
    g,
    line,
    g.products[line] ?? openingSchedule(g, line),
  );
  const { expectedPolicies, expectedLoss, perilForecast } = offer;
  const total = {
    name: "Total",
    claims: perilForecast.reduce((sum, p) => sum + p.claims, 0),
    cost: expectedLoss,
  };
  const [index, choose] = useState(0);
  const metric = focus.national[index] ?? focus.national[0];
  return (
    <div className="launchResearch stack">
      <section className="box">
        <div className="tariffTitle">
          <h3>{tr("Which line to launch?")}</h3>
          <button className="link" onClick={() => go(Screen.Country)}>
            {tr("Country history")} <ArrowUpRight size={14} />
          </button>
        </div>
        <p>
          {tr("Published through")} {r.through}{" "}
          <Help label={tr("Launch research")}>
            {tr(
              "Compare each risk with its own previous three years. Rates use different exposure units.",
            )}{" "}
            {tr(
              "A dash indicates missing exposure. Small samples can be misleading.",
            )}
          </Help>{" "}
          {tr(r.analyst ? "" : "Hire an analyst to compare periods.")}
        </p>
        <Comparison
          label={tr("Compare products by")}
          initial="Main exposure"
          columns={[
            "Product",
            "Market / yr",
            "Main exposure",
            String(r.through),
            "3 yr mean",
            "Change",
            "Earned",
            "Reports",
            "Loss ratio",
          ]}
        >
          {r.lines.map((row) => {
            const h = row.national[0];
            return (
              <ComparisonRow
                className={line === row.line ? "chosen" : ""}
                key={row.line}
              >
                <td>
                  <button
                    className="link"
                    aria-pressed={phone ? line === row.line : undefined}
                    onClick={() => {
                      pick(row.line);
                      choose(0);
                      if (phone)
                        regional.current?.scrollIntoView?.({ block: "start" });
                    }}
                  >
                    {tr(row.name)}
                  </button>
                </td>
                <td>{money(row.market)}</td>
                <td title={tr(h.unit)}>
                  {tr(h.label)}
                  {phone && <Help label={tr(h.label)}>{tr(h.unit)}</Help>}
                </td>
                <td>
                  {phone && <small>{tr(h.label)}</small>}
                  {decimal(h.latest, 1)}
                </td>
                <td>
                  {phone && <small>{tr(h.label)}</small>}
                  {decimal(h.recent, 1)}
                </td>
                <td
                  className={
                    (h.change ?? 0) > 5
                      ? "bad"
                      : (h.change ?? 0) < -5
                        ? "good"
                        : ""
                  }
                >
                  {change(h.change)}
                </td>
                <td>{money(row.book.earned, true)}</td>
                <td>{row.book.claims}</td>
                <td>{loss(row.book.loss)}</td>
              </ComparisonRow>
            );
          })}
        </Comparison>
        <p>{tr("All books · {0} closed months", r.months)}</p>
      </section>
      <section className="box" ref={regional}>
        <div className="tariffTitle">
          <h3>
            {tr(focus.name)} {tr("· Regional evidence")}
          </h3>
          <button className="primary" onClick={edit}>
            {tr("Price")} {tr(world.lines[line])} <ArrowUpRight size={15} />
          </button>
        </div>
        <p className="lineContribution">
          <strong>
            {tr(g.products[line] ? "On sale" : "Opening terms")} ·{" "}
            {money(offer.contribution, true)}
            {tr("/yr contribution")}
          </strong>
          {" · "}
          {tr("Company running costs")} {money(budget.total, true)}
          {tr("/yr")}
        </p>
        <Metrics
          items={[
            [
              tr("Expected policies"),
              grouped(Math.round(offer.expectedPolicies)),
            ],
            [tr("Annual premium"), money(offer.expectedPremium, true)],
            [tr("Expected claims"), money(offer.expectedLoss, true)],
            [
              tr("Broker commissions and devices"),
              money(offer.expectedDirectCosts, true),
            ],
          ]}
        />
        <div className="actions">
          {focus.national.map((v, i) => (
            <button
              className={v === metric ? "primary small" : "secondary small"}
              key={v.label}
              aria-pressed={phone ? v === metric : undefined}
              onClick={() => choose(i)}
            >
              {tr(v.label)} · {decimal(v.recent, 1)}
            </button>
          ))}
        </div>
        <p>
          {tr(metric.label)} {tr(metric.unit)}{" "}
          {tr("· Three-year national mean")} {decimal(metric.recent, 1)} ·{" "}
          {change(metric.change)} {tr("from prior period")}
        </p>
        <Comparison
          label={tr("Compare provinces by")}
          initial="3 yr mean"
          columns={[
            "Province",
            String(r.through),
            "3 yr mean",
            "Change",
            "Earned",
            "Reports",
            "Loss ratio",
          ]}
        >
          {focus.provinces.map((p, i) => {
            const h = p.rates[index] ?? p.rates[0];
            return (
              <ComparisonRow key={p.name}>
                <td>
                  <button
                    className="link"
                    onClick={() => reviewClaims(line, i)}
                  >
                    {tr(p.name)} ↗
                  </button>
                </td>
                <td>{decimal(h.latest, 1)}</td>
                <td>{decimal(h.recent, 1)}</td>
                <td>{change(h.change)}</td>
                <td>{money(p.earned, true)}</td>
                <td>{p.claims}</td>
                <td>{loss(p.loss)}</td>
              </ComparisonRow>
            );
          })}
        </Comparison>
        <div className="tariffTitle">
          <h3>
            {tr("Annual forecast by peril")}{" "}
            <Help label={tr("Annual forecast by peril")}>
              {tr(
                "Estimates use your current or opening terms. Only claims with a payout count. Costs and claim rates are spread across all projected direct policies, including those without the cover.",
              )}
            </Help>
          </h3>
          <button className="link" onClick={() => reviewClaims(line, -1)}>
            {tr("Data room ↗")}
          </button>
        </div>
        <Comparison
          label={tr("Compare perils by")}
          initial="Cost / policy"
          columns={[
            "Peril",
            "Claims / 100 policies",
            "Avg claim",
            "Cost / policy",
            "Loss share",
          ]}
        >
          {[...perilForecast, total].map((p) => (
            <ComparisonRow
              key={p.name}
              className={p === total ? "forecastTotal" : undefined}
            >
              <th scope="row">{tr(p.name)}</th>
              <td>
                {expectedPolicies
                  ? decimal((100 * p.claims) / expectedPolicies, 2)
                  : "—"}
              </td>
              <td>{p.claims ? money(p.cost / p.claims) : "—"}</td>
              <td>
                {expectedPolicies ? scoreMoney(p.cost / expectedPolicies) : "—"}
              </td>
              <td>{expectedLoss ? pct((100 * p.cost) / expectedLoss) : "—"}</td>
            </ComparisonRow>
          ))}
        </Comparison>
      </section>
    </div>
  );
}
