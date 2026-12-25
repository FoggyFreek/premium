import { Metrics } from "../../components/Metrics";
import { useState } from "react";
import { useGame, reviewClaims, go } from "../../stores/game";
import { Screen } from "../../lib/screens";
import { productResearch } from "../../engine/productResearch";
import { operatingBudget } from "../../engine/review";
import { opportunity } from "../../engine/underwriting";
import { openingSchedule } from "./openingSchedule";
import { money, pct, decimal, grouped } from "../../lib/format";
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
  const g = useGame(),
    r = productResearch(g),
    focus = r.lines[line];
  const budget = operatingBudget(g);
  const offer = opportunity(
    g,
    line,
    g.products[line] ?? openingSchedule(g, line),
  );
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
        <div className="researchScroll">
          <table>
            <thead>
              <tr>
                {[
                  "Product",
                  "Market / yr",
                  "Main exposure",
                  String(r.through),
                  "3 yr mean",
                  "Change",
                  "Earned",
                  "Reports",
                  "Loss ratio",
                ].map((v) => (
                  <th key={v}>{tr(v)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.lines.map((row) => {
                const h = row.national[0];
                return (
                  <tr
                    className={line === row.line ? "chosen" : ""}
                    key={row.line}
                  >
                    <td>
                      <button
                        className="link"
                        onClick={() => {
                          pick(row.line);
                          choose(0);
                        }}
                      >
                        {tr(row.name)}
                      </button>
                    </td>
                    <td>{money(row.market)}</td>
                    <td title={tr(h.unit)}>{tr(h.label)}</td>
                    <td>{decimal(h.latest, 1)}</td>
                    <td>{decimal(h.recent, 1)}</td>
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>{tr("All books · {0} closed months", r.months)}</p>
      </section>
      <section className="box">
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
        <div className="researchScroll">
          <table>
            <thead>
              <tr>
                <th>{tr("Province")}</th>
                <th>{r.through}</th>
                <th>{tr("3 yr mean")}</th>
                <th>{tr("Change")}</th>
                <th>{tr("Earned")}</th>
                <th>{tr("Reports")}</th>
                <th>{tr("Loss ratio")}</th>
              </tr>
            </thead>
            <tbody>
              {focus.provinces.map((p, i) => {
                const h = p.rates[index] ?? p.rates[0];
                return (
                  <tr key={p.name}>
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="tariffTitle">
          <h3>{tr("Reported losses by peril")}</h3>
          <button className="link" onClick={() => reviewClaims(line, -1)}>
            {tr("Data room ↗")}
          </button>
        </div>
        {r.detail ? (
          <div className="researchScroll">
            <table>
              <thead>
                <tr>
                  {["Peril", "Reports", "Policy-years", "Total", "Average"].map(
                    (key) => (
                      <th key={key}>{tr(key)}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {focus.perils.map((p) => (
                  <tr key={p.name}>
                    <th scope="row">{tr(p.name)}</th>
                    <td>{grouped(p.claims)}</td>
                    <td>{decimal(p.exposure, 1)}</td>
                    <td>{money(p.cost, true)}</td>
                    <td>{p.average === null ? "—" : money(p.average)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {tr(
              "Reported losses are unavailable while the Data room is offline.",
            )}
          </p>
        )}
      </section>
    </div>
  );
}
