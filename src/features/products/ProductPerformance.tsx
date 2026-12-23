import { Help } from "../../components/Help";
import { CustomerReviews } from "./CustomerReviews";
import { CarrierText } from "../../components/Carrier";
import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  lineResults,
  tenure,
  underwritingRatio,
} from "../../engine/performance";
import { partnerResults } from "../../engine/partners";
import { world } from "../../engine/model";
import { useGame } from "../../stores/game";
import { money, pct, grouped, decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");

type Row = ReturnType<typeof lineResults>[number];
function Ratio({ row }: { row: Pick<Row, "combined"> }) {
  if (row.combined === null) return <em>—</em>;
  return (
    <span className={row.combined > 100 ? "bad" : "good"}>
      {pct(row.combined)} ·{" "}
      {tr(
        row.combined > 100
          ? "Loss"
          : row.combined === 100
            ? "Break-even"
            : "Profit",
      )}
    </span>
  );
}
function duration(days: number) {
  return days < 365
    ? tr(Math.floor(days) === 1 ? "1 day" : "{0} days", Math.floor(days))
    : tr("{0} years", decimal(days / 365, 1));
}

export function ProductPerformance({
  line,
  pick,
}: {
  line: number;
  pick: (i: number) => void;
}) {
  const g = useGame(),
    [year, setYear] = useState(0);
  const snapshot = g.lineHistory.find((x) => x.year === year);
  const rows = lineResults(g, snapshot);
  const [all, setAll] = useState(false);
  const visible = rows.map((r, i) =>
    Boolean(
      r.active ||
      r.policyDays ||
      r.paid ||
      r.incurred ||
      r.eligible ||
      (!snapshot && g.products[i]),
    ),
  );
  const canFilter = visible.some(Boolean) && !visible.every(Boolean);
  const selected =
    all || !canFilter || visible[line] ? line : visible.indexOf(true);
  // Partner portfolios are part of their line; they show as sub-rows, not extra totals.
  const partners = partnerResults(g, snapshot?.year).filter(
    (r) => r.earned > 0 || r.claims > 0 || r.active > 0,
  );
  const sum = (f: (r: Row) => number) => rows.reduce((s, r) => s + f(r), 0);
  const totals = {
    active: sum((r) => r.active),
    earned: sum((r) => r.earned),
    paid: sum((r) => r.paid),
    incurred: sum((r) => r.incurred),
    costs: sum((r) => r.costs),
    claims: sum((r) => r.claims ?? 0),
    claimed: sum((r) => r.claimed ?? 0),
  };
  const totalCombined = underwritingRatio(
    totals.earned,
    totals.incurred,
    totals.costs,
  );
  return (
    <div className="stack">
      <section className="box productBook">
        <div className="marketHeading">
          <h3>{tr("Product performance")}</h3>
          <div className="actions">
            {canFilter && (
              <label>
                <input
                  type="checkbox"
                  checked={all}
                  onChange={(e) => setAll(e.target.checked)}
                />
                {tr("Show all products")}
              </label>
            )}
            <select
              aria-label={tr("Reporting period")}
              value={year}
              onChange={(e) => setYear(+e.target.value)}
            >
              <option value={0}>
                {2025 + Math.floor(g.day / 365)} {tr("· Year to date")}
              </option>
              {g.lineHistory
                .slice()
                .reverse()
                .map((y) => (
                  <option key={y.year} value={y.year}>
                    {2024 + y.year} {tr("· Full year")}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <div className="table pinnedTable">
          <table>
            <thead>
              <tr>
                {[
                  [
                    "Product",
                    "Product totals include partner portfolios. Each partner row shows its share of the product total.",
                  ],
                  [
                    "Active policies",
                    "Policies in force at the end of the reporting period.",
                  ],
                  [
                    "Earned premium",
                    "The share of premiums that covers the days insured during this period.",
                  ],
                  [
                    "Claims paid",
                    "Payments made during this period, including payments on earlier claims.",
                  ],
                  [
                    "Incurred",
                    "Incurred claims include payments and changes in outstanding claim reserves. Partner rows show reported claim amounts.",
                  ],
                  [
                    "Allocated costs",
                    "Partner portfolios carry their own commissions and targeted campaign costs. Shared costs are allocated by insured policy-days.",
                  ],
                  ["Claims", "Number of claims reported during this period."],
                  ["Claim frequency", "Number of claims per 100 policy-years."],
                  [
                    "Avg claim",
                    "Average reported amount per claim, before settlement.",
                  ],
                  [
                    "Combined ratio",
                    "Incurred claims plus allocated costs divided by earned premium. Below 100% means an underwriting profit.",
                  ],
                  [
                    "Result",
                    "Earned premium minus incurred claims and allocated costs. Investment income is excluded.",
                  ],
                  [
                    "Renewal rate",
                    "Percentage of policies renewed out of all policies due for renewal.",
                  ],
                ].map(([label, help]) => (
                  <th key={label} scope="col">
                    <span className="metricHeading">
                      {tr(label)}
                      <Help label={tr(label)}>{tr(help)}</Help>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                if (canFilter && !all && !visible[i]) return null;
                const displayed =
                  r.policyDays > 0 ||
                  r.paid > 0 ||
                  r.incurred !== 0 ||
                  r.active > 0;
                return (
                  <Fragment key={i}>
                    <tr className={selected === i ? "picked" : ""}>
                      <td>
                        <button
                          aria-pressed={i === selected}
                          onClick={() => pick(i)}
                        >
                          {tr(world.lines[i])}
                          <ChevronRight size={14} />
                        </button>
                        {!snapshot && !g.products[i] && (
                          <p>
                            {tr(
                              partners.some(
                                (p) =>
                                  world.partners[p.i].line === i &&
                                  p.active > 0,
                              )
                                ? "Through partners only"
                                : displayed
                                  ? "Retired"
                                  : "Off sale",
                            )}
                          </p>
                        )}
                      </td>
                      <td>{grouped(r.active)}</td>
                      {[r.earned, r.paid, r.incurred, r.costs].map((n, j) => (
                        <td key={j}>{displayed ? money(n) : "—"}</td>
                      ))}
                      <td>
                        {r.claims === undefined ? "—" : grouped(r.claims)}
                      </td>
                      <td>
                        {r.frequency === null
                          ? "—"
                          : decimal(r.frequency, 1) + "%"}
                      </td>
                      <td>{r.severity === null ? "—" : money(r.severity)}</td>
                      <td>
                        <Ratio row={r} />
                      </td>
                      <td>{displayed ? money(r.result) : "—"}</td>
                      <td>
                        {r.retention === null ? "—" : pct(r.retention)}
                        {r.eligible > 0 && (
                          <p>
                            {grouped(r.renewals)} {tr("of")}{" "}
                            {grouped(r.eligible)}
                          </p>
                        )}
                      </td>
                    </tr>
                    {partners
                      .filter((p) => world.partners[p.i].line === i)
                      .map((p) => (
                        <tr key={"p" + p.i} className="partnerRow">
                          <td>
                            <CarrierText>
                              {world.partners[p.i].name}
                            </CarrierText>
                            <p>
                              {tr("Partner book ·")}{" "}
                              {tr(world.partners[p.i].product)}
                            </p>
                          </td>
                          <td>{grouped(Math.round(p.active))}</td>
                          <td>{money(p.earned)}</td>
                          <td>—</td>
                          <td title={tr("Reported value of claims")}>
                            {money(p.claimed)}
                          </td>
                          <td
                            title={tr(
                              "Commission plus a policy-day share of other costs",
                            )}
                          >
                            {money(p.costs)}
                          </td>
                          <td>{grouped(Math.round(p.claims))}</td>
                          <td>
                            {p.frequency === null
                              ? "—"
                              : decimal(p.frequency, 1) + "%"}
                          </td>
                          <td>
                            {p.severity === null ? "—" : money(p.severity)}
                          </td>
                          <td>
                            <Ratio row={p} />
                          </td>
                          <td>{money(p.result)}</td>
                          <td>—</td>
                        </tr>
                      ))}
                  </Fragment>
                );
              })}
              <tr className="totalRow">
                <td>
                  <b>{tr("Total")}</b>
                </td>
                <td>{grouped(totals.active)}</td>
                <td>{money(totals.earned)}</td>
                <td>{money(totals.paid)}</td>
                <td>{money(totals.incurred)}</td>
                <td>{money(totals.costs)}</td>
                <td>{grouped(totals.claims)}</td>
                <td>—</td>
                <td>
                  {totals.claims ? money(totals.claimed / totals.claims) : "—"}
                </td>
                <td>
                  <Ratio row={{ combined: totalCombined }} />
                </td>
                <td>{money(totals.earned - totals.incurred - totals.costs)}</td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <CustomerReviews
        product={tr(world.lines[selected])}
        year={snapshot ? 2024 + snapshot.year : 2025 + Math.floor(g.day / 365)}
        reviews={rows[selected].reviews}
      />
      <Loyalty line={selected} />
    </div>
  );
}

function Loyalty({ line }: { line: number }) {
  const t = tenure(useGame(), line);
  return (
    <section className="box productBook">
      <h3>
        {tr(world.lines[line])} {tr("· Customer loyalty today")}
      </h3>
      {!t.count ? (
        <p>{tr("No active policies · Select another product.")}</p>
      ) : (
        <>
          <div className="statCards loyalty">
            <div>
              <small>{tr("Active policies")}</small>
              <strong>{grouped(t.count)}</strong>
            </div>
            <div>
              <small>{tr("Average age of policy")}</small>
              <strong>{duration(t.average)}</strong>
            </div>
            <div>
              <small>{tr("Held for 1+ years")}</small>
              <strong>
                {grouped(t.loyal)} · {pct((100 * t.loyal) / t.count)}
              </strong>
            </div>
            <div>
              <small>{tr("Oldest policy")}</small>
              <strong>{duration(t.oldest)}</strong>
            </div>
          </div>
          <div className="tenureBands">
            {["Under 1 year", "1 to <3 years", "3 to <5 years", "5+ years"].map(
              (label, i) => (
                <div key={label}>
                  <span>{tr(label)}</span>
                  <div>
                    <i
                      style={{ width: (100 * t.buckets[i]) / t.count + "%" }}
                    />
                  </div>
                  <b>{grouped(t.buckets[i])}</b>
                </div>
              ),
            )}
          </div>
          <p>{tr("Tenure resets after a lapse.")}</p>
        </>
      )}
    </section>
  );
}
