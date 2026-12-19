import { CarrierText } from "../../components/Carrier";
import { Fragment, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  lineResults,
  tenure,
  underwritingRatio,
} from "../../engine/performance";
import { partnerResults } from "../../engine/partners";
import { world } from "../../engine/model";
import { useGame } from "../../stores/game";
import { money, pct, date, grouped, decimal } from "../../lib/format";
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
                  "Product",
                  "Active policies",
                  "Earned premium",
                  "Claims paid",
                  "Incurred",
                  "Allocated costs",
                  "Claims",
                  "Claim frequency",
                  "Avg claim",
                  "Combined ratio",
                  "Result",
                  "Renewal rate",
                ].map((h) => (
                  <th key={h}>{tr(h)}</th>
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
        <details className="gameNotes">
          <summary>{tr("Performance metrics")}</summary>
          <p>
            {tr(
              "Frequency counts claims per 100 policy-years. Average claim uses reported values. Active policies are counted at period end. Renewal rate counts policies retained when due.",
            )}
          </p>
          <p>
            {tr(
              "Incurred claims include payments and changes in outstanding claims. Combined ratio divides incurred claims plus costs by earned premium. Below 100% means an underwriting profit.",
            )}
          </p>
          <p>
            {tr(
              "Partner books count toward their product line and carry their own commission and targeted campaign costs. Shared costs follow insured policy-days. Investment income is excluded.",
            )}
          </p>
        </details>
      </section>
      <Loyalty line={selected} key={selected} />
    </div>
  );
}

function Loyalty({ line }: { line: number }) {
  const g = useGame(),
    [page, move] = useState(0),
    t = tenure(g, line);
  const size = 8,
    current = Math.min(
      page,
      Math.max(0, Math.ceil(t.members.length / size) - 1),
    );
  const start = current * size;
  return (
    <section className="box productBook">
      <h3>
        {tr(world.lines[line])} {tr("· Customer loyalty today")}
      </h3>
      {!t.count ? (
        <p>{tr("No active policies · Select another product.")}</p>
      ) : (
        <>
          <div className="loyalty">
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
              <strong>{duration(t.members[0].age)}</strong>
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
          <p>
            {tr(
              "Tenure resets after a lapse. Rows group matching policy terms.",
            )}
          </p>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    "Policy group",
                    "Policies",
                    "Joined",
                    "Time insured",
                    "Renewals",
                    "Annual price each",
                  ].map((h) => (
                    <th key={h}>{tr(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.members.slice(start, start + size).map((m) => (
                  <tr key={m.id}>
                    <td>#{m.id + 1}</td>
                    <td>{m.count}</td>
                    <td>{date(m.joined - 1)}</td>
                    <td>{duration(m.age)}</td>
                    <td>{m.renewals}</td>
                    <td>{money(m.premium)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="regFooter">
            <span>
              {start + 1}–{Math.min(start + size, t.members.length)} {tr("of")}{" "}
              {grouped(t.members.length)} {tr("groups · Oldest first")}
            </span>
            <button
              aria-label={tr("Previous policy groups")}
              disabled={!current}
              onClick={() => move(current - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label={tr("Next policy groups")}
              disabled={start + size >= t.members.length}
              onClick={() => move(current + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
