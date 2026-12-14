import { Fragment, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  lineResults,
  tenure,
  underwritingRatio,
} from "./engine/performance";
import { partnerResults } from "./engine/partners";
import { world } from "./engine/model";
import { useGame, money, pct, date } from "./store";

type Row = ReturnType<typeof lineResults>[number];
const num = (n: number) => n.toLocaleString("en-GB");
function Ratio({ row }: { row: Pick<Row, "combined"> }) {
  if (row.combined === null) return <em>—</em>;
  return (
    <span className={row.combined > 100 ? "bad" : "good"}>
      {pct(row.combined)} ·{" "}
      {row.combined > 100
        ? "Loss"
        : row.combined === 100
          ? "Break-even"
          : "Profit"}
    </span>
  );
}
function duration(days: number) {
  return days < 365
    ? Math.floor(days) + " days"
    : (days / 365).toFixed(1) + " years";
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
  const estimated = snapshot?.estimated ?? g.estimatedLines;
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
  const totalCombined = underwritingRatio(totals.earned, totals.incurred, totals.costs);
  return (
    <div className="stack">
      <section className="box productBook">
        <div className="marketHeading">
          <h3>Product performance</h3>
          <div className="actions">
            {canFilter && (
              <label>
                <input
                  type="checkbox"
                  checked={all}
                  onChange={(e) => setAll(e.target.checked)}
                />
                Show all products
              </label>
            )}
            <select
              aria-label="Reporting period"
              value={year}
              onChange={(e) => setYear(+e.target.value)}
            >
              <option value={0}>
                {2025 + Math.floor(g.day / 365)} · Year to date
              </option>
              {g.lineHistory
                .slice()
                .reverse()
                .map((y) => (
                  <option key={y.year} value={y.year}>
                    {2024 + y.year} · Full year
                  </option>
                ))}
            </select>
          </div>
        </div>
        <div className="table">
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
                  <th key={h}>{h}</th>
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
                        {world.lines[i]}
                        <ChevronRight size={14} />
                      </button>
                      {!snapshot && !g.products[i] && (
                        <p>
                          {partners.some((p) => world.partners[p.i].line === i && p.active > 0)
                            ? "Through partners only"
                            : displayed
                              ? "Retired"
                              : "Off sale"}
                        </p>
                      )}
                    </td>
                    <td>{num(r.active)}</td>
                    {[r.earned, r.paid, r.incurred, r.costs].map((n, j) => (
                      <td key={j}>{displayed ? money(n) : "—"}</td>
                    ))}
                    <td>{r.claims === undefined ? "—" : num(r.claims)}</td>
                    <td>
                      {r.frequency === null ? "—" : r.frequency.toFixed(1) + "%"}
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
                          {num(r.renewals)} of {num(r.eligible)}
                        </p>
                      )}
                    </td>
                  </tr>
                  {partners
                    .filter((p) => world.partners[p.i].line === i)
                    .map((p) => (
                      <tr key={"p" + p.i} className="partnerRow">
                        <td>
                          {world.partners[p.i].name}
                          <p>Partner book · {world.partners[p.i].product}</p>
                        </td>
                        <td>{num(Math.round(p.active))}</td>
                        <td>{money(p.earned)}</td>
                        <td>—</td>
                        <td title="Reported value of claims">{money(p.claimed)}</td>
                        <td title="Commission plus a policy-day share of other costs">
                          {money(p.costs)}
                        </td>
                        <td>{num(Math.round(p.claims))}</td>
                        <td>{p.frequency === null ? "—" : p.frequency.toFixed(1) + "%"}</td>
                        <td>{p.severity === null ? "—" : money(p.severity)}</td>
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
                  <b>Total</b>
                </td>
                <td>{num(totals.active)}</td>
                <td>{money(totals.earned)}</td>
                <td>{money(totals.paid)}</td>
                <td>{money(totals.incurred)}</td>
                <td>{money(totals.costs)}</td>
                <td>{num(totals.claims)}</td>
                <td>—</td>
                <td>{totals.claims ? money(totals.claimed / totals.claims) : "—"}</td>
                <td>
                  <Ratio row={{ combined: totalCombined }} />
                </td>
                <td>{money(totals.earned - totals.incurred - totals.costs)}</td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Claim frequency is claims per 100 policy-years; average claim is the
          reported value per claim. Partner books are part of their product
          line and show beneath it with claims at their reported value.
        </p>
        <p>
          Active counts are at period end. Incurred claims equal payments plus
          the change in outstanding claims. Combined ratio divides incurred
          claims plus allocated costs by earned premium. Below 100% means an
          underwriting profit. Renewal rate counts policies retained when due.
        </p>
        <p>
          Partner commission is charged to the partner's book and its line.
          Product lines split the other costs by insured policy-days.
          Investment income is excluded.
        </p>
        {estimated && (
          <p className="amber">
            Legacy data · Earlier terms and lapses may be missing. Archived
            years use paid claims where reserves were unavailable.
          </p>
        )}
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
      <h3>{world.lines[line]} · Customer loyalty today</h3>
      {!t.count ? (
        <p>
          No active policies in this line. Select another product above to view
          its customers.
        </p>
      ) : (
        <>
          <div className="loyalty">
            <div>
              <small>Active policies</small>
              <strong>{num(t.count)}</strong>
            </div>
            <div>
              <small>Average age of policy</small>
              <strong>{duration(t.average)}</strong>
            </div>
            <div>
              <small>Held for 1+ years</small>
              <strong>
                {num(t.loyal)} · {pct((100 * t.loyal) / t.count)}
              </strong>
            </div>
            <div>
              <small>Oldest policy</small>
              <strong>{duration(t.members[0].age)}</strong>
            </div>
          </div>
          <div className="tenureBands">
            {["Under 1 year", "1 to <3 years", "3 to <5 years", "5+ years"].map(
              (label, i) => (
                <div key={label}>
                  <span>{label}</span>
                  <div>
                    <i
                      style={{ width: (100 * t.buckets[i]) / t.count + "%" }}
                    />
                  </div>
                  <b>{num(t.buckets[i])}</b>
                </div>
              ),
            )}
          </div>
          <p>
            Continuous cover since joining, including renewals. A lapse resets
            tenure. Each row represents a group of policies with the same terms.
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
                    <th key={h}>{h}</th>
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
              {start + 1}–{Math.min(start + size, t.members.length)} of{" "}
              {num(t.members.length)} groups · Oldest first
            </span>
            <button
              aria-label="Previous policy groups"
              disabled={!current}
              onClick={() => move(current - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label="Next policy groups"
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
