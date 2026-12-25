import { useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Help } from "../../components/Help";
import { Screen } from "../../lib/screens";
import { decimal, money, pct, rounded, short } from "../../lib/format";
import { go } from "../../stores/game";
import { world, type Game } from "../../engine/model";
import { monthLabel, studyMetrics, type Month } from "../../engine/analytics";
import { featureProject, hasFeature } from "../../engine/systems";
import { measureById, perils } from "../../engine/risk";
import {
  analyseFields,
  fieldKey,
  triangle,
  type Cell,
  type Report,
} from "../../engine/triangle";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export type Investigate = (peril: number, from: number, to: number) => void;

const views = [
  { id: "incurred", label: "Incurred" },
  { id: "paid", label: "Cumulative paid" },
  { id: "moved", label: "Incremental payments" },
  { id: "loss", label: "Loss ratio" },
] as const;
type View = (typeof views)[number]["id"];

const span = (from: number, to: number) =>
  from === to
    ? tr(monthLabel(from))
    : tr(monthLabel(from)) + " – " + tr(monthLabel(to));

function reportLabel(row: Report, size: number) {
  if (size === 1) return tr(monthLabel(row.from));
  if (row.from > row.period * size) return span(row.from, row.to);
  const year = 2025 + Math.floor((row.period * size) / 12);
  return size === 12
    ? String(year)
    : tr("Q") + (1 + (row.period % 4)) + " " + year;
}

// Warm above the priced-in cost, cool below, as in the object by peril matrix.
// A low paid amount can simply mean open claims, so it never turns blue.
function shade(row: Report, cell: Cell, view: View) {
  // A single period's payments have no comparable pricing benchmark.
  if (
    view === "moved" ||
    row.claims < 3 ||
    row.expected <= 0 ||
    (view === "loss" && row.earned <= 0)
  )
    return undefined;
  const value = view === "paid" ? cell.paid : cell.incurred;
  const rel = value / row.expected;
  if (rel > 1.15)
    return `rgba(235, 98, 99, ${Math.min(0.55, (rel - 1) * 0.35)})`;
  if (rel < 0.85 && view !== "paid")
    return `rgba(51, 140, 237, ${Math.min(0.45, (1 - rel) * 0.6)})`;
}

// Keep the report's view and selected cells when switching between
// development reports for the same product.
export function useTriangleView() {
  const [view, setView] = useState<View>("incurred");
  const [selection, setSelection] = useState<{ size: number; keys: string[] }>({
    size: 0,
    keys: [],
  });
  return { view, setView, selection, setSelection };
}

export function ClaimTriangle(props: {
  state: ReturnType<typeof useTriangleView>;
  g: Game;
  line: number;
  all: Month[];
  // Months in the selected period.
  count: number;
  investigate: Investigate;
}) {
  const { g, line } = props;
  if (hasFeature(g, "archive")) return <Development {...props} />;
  return (
    <Box title={tr("{0} · Claim triangle", tr(world.lines[line]))}>
      <div className="locked">
        <LockKeyhole size={18} />
        <p>
          {tr(
            "Unlock {0} to follow claims from report to settlement and trace expensive periods to a peril.",
            tr(featureProject("archive").name),
          )}
        </p>
        <button
          type="button"
          className="secondary small"
          onClick={() => go(Screen.Research)}
        >
          {tr("Open research & development")}
        </button>
      </div>
    </Box>
  );
}

function Development({
  g,
  line,
  all,
  count,
  investigate,
  state: { view, setView, selection, setSelection },
}: Parameters<typeof ClaimTriangle>[0]) {
  const data = triangle(all, line, count);
  const title = tr("{0} · Claim triangle", tr(world.lines[line]));
  if (!data)
    return (
      <Box title={title}>
        <p>{tr("Claims development will appear from next month.")}</p>
      </Box>
    );
  const { rows, size } = data;
  const latestLabel = tr(
    "Latest valuation · {0}",
    tr(monthLabel(all.at(-1)!.m, true)),
  );
  // Longer periods regroup the claims, so earlier fields no longer apply.
  const keys = new Set(selection.size === size ? selection.keys : []);
  const result = analyseFields(
    all,
    line,
    rows,
    keys,
    g.unlocked,
    g.products[line]?.measures,
  );
  const fields = (list: { row: Report; cell: Cell }[]) =>
    list.map(({ row, cell }) =>
      fieldKey({ period: row.period, dev: cell.dev }),
    );
  const ofRow = (row: Report) =>
    fields(row.cells.map((cell) => ({ row, cell })));
  const ofColumn = (dev: number) =>
    fields(
      rows.flatMap((row) =>
        row.cells[dev] ? [{ row, cell: row.cells[dev] }] : [],
      ),
    );
  const chosen = (list: string[]) => list.every((key) => keys.has(key));
  function toggle(list: string[]) {
    const next = new Set(keys),
      remove = chosen(list);
    for (const key of list)
      if (remove) next.delete(key);
      else next.add(key);
    setSelection({ size, keys: [...next] });
  }
  const show = (row: Report, cell: Cell) =>
    view === "loss"
      ? row.earned > 0
        ? decimal((100 * cell.incurred) / row.earned, 0)
        : "—"
      : short(cell[view]);
  const later =
    size === 1
      ? tr("Months after the report")
      : size === 3
        ? tr("Quarters after the report")
        : tr("Years after the report");

  return (
    <Box
      title={title}
      className="triangleBox"
      help={tr(
        "Each row follows claims reported in one period. Column 0 is that period. Cumulative paid adds up payments through each column. Incremental payments cover that column alone. Incurred adds open reserves to cumulative payments. The loss ratio divides incurred cost by earned premium for the report period.",
      )}
      aside={
        <div
          className="triangleAmounts"
          role="group"
          aria-label={tr("Amounts")}
        >
          <div className="viewSwitch">
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={view === v.id}
                onClick={() => setView(v.id)}
              >
                {tr(v.label)}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="triangleLegend">
        <span className="latestKey">{latestLabel}</span>
        {view === "moved" ? (
          <span>
            {tr("Payments in each period only. No pricing comparison.")}
          </span>
        ) : (
          <>
            <span>{tr("Against pricing · 3+ claims")}</span>
            <span className="aboveKey">{tr("More than 15% above")}</span>
            {view !== "paid" && (
              <span className="belowKey">{tr("More than 15% below")}</span>
            )}
            <Help label={tr("Pricing colours")}>
              {tr(
                "Colours compare costs with the amount allowed for in pricing. They do not measure settlement speed. Stronger colours indicate larger differences. Low cumulative payments can mean claims are still open, so they are never blue.",
              )}
            </Help>
          </>
        )}
      </div>
      <div className="table pinnedTable matrix triangle">
        <table>
          <thead>
            <tr>
              <th rowSpan={2}>{tr("Reported")}</th>
              <th rowSpan={2}>{tr("Claims")}</th>
              <th colSpan={rows.length} scope="colgroup">
                {later + (view === "loss" ? " · %" : " · €")}
              </th>
            </tr>
            <tr>
              {rows.map((_, dev) => (
                <th key={dev} className={chosen(ofColumn(dev)) ? "picked" : ""}>
                  <button
                    type="button"
                    className="rowPick"
                    aria-pressed={chosen(ofColumn(dev))}
                    aria-label={later + " · " + dev}
                    onClick={() => toggle(ofColumn(dev))}
                  >
                    {dev ? "+" + dev : "0"}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const label = reportLabel(row, size);
              return (
                <tr key={row.period}>
                  <th
                    scope="row"
                    className={chosen(ofRow(row)) ? "picked" : ""}
                  >
                    <button
                      type="button"
                      className="rowPick"
                      aria-pressed={chosen(ofRow(row))}
                      onClick={() => toggle(ofRow(row))}
                    >
                      {label + (row.live ? " ·" : "")}
                    </button>
                  </th>
                  <td>{rounded(row.claims)}</td>
                  {row.cells.map((cell) => {
                    const [key] = fields([{ row, cell }]),
                      value = show(row, cell),
                      latest = cell.dev === row.cells.length - 1;
                    return (
                      <td
                        key={cell.dev}
                        className={
                          (keys.has(key) ? "picked" : "") +
                          (latest ? " latest" : "") +
                          ((cell.dev || view === "moved") && !cell.moved
                            ? " still"
                            : "")
                        }
                        style={{ backgroundColor: shade(row, cell, view) }}
                      >
                        <button
                          type="button"
                          aria-pressed={keys.has(key)}
                          aria-label={label + " +" + cell.dev + " · " + value}
                          aria-description={latest ? latestLabel : undefined}
                          title={tr(
                            "{0} paid in this period · {1} priced in for these claims",
                            money(cell.moved),
                            money(row.expected),
                          )}
                          onClick={() => toggle([key])}
                        >
                          {value}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data.clipped && (
        <p className="vizNote">
          {tr(
            "Settlement records start in {0}. Claims reported earlier are left out.",
            tr(monthLabel(data.start, true)),
          )}
        </p>
      )}
      <p className="vizNote">
        {tr(
          "Select cells, a report period or a column to analyse risks. The selection totals only payments made in those periods.",
        )}
      </p>
      {result && (
        <section
          className="triangleRisks"
          aria-label={tr("Risks in the selected fields")}
        >
          <div className="vizHead">
            <h4>
              {tr("Risks in the selected fields")}
              <Help label={tr("selected fields")}>
                {tr(
                  "Payments come from the selected fields. The test compares every claim reported between the first and last selected period with the pricing basis. Analysts study that same span.",
                )}
              </Help>
            </h4>
            <button
              type="button"
              className="link"
              onClick={() => setSelection({ size, keys: [] })}
            >
              {tr("Clear selection")}
            </button>
          </div>
          <p className="vizNote">
            {tr("Reported")} {span(result.from, result.to)} ·{" "}
            {result.fields === 1
              ? tr("{0} paid in 1 field", money(result.paid))
              : tr("{0} paid in {1} fields", money(result.paid), result.fields)}
          </p>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>{tr("Peril")}</th>
                  <th>{tr("Incremental payments")}</th>
                  <th>{tr("Claims")}</th>
                  <th>{tr("Against pricing")}</th>
                  <th>{tr("Risk measures")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {result.leads.map((lead) => {
                  const { test } = lead,
                    hot = !!test?.significant;
                  const names = (ids: string[]) =>
                    ids.map((id) => tr(measureById.get(id)?.name)).join(", ");
                  return (
                    <tr key={lead.peril}>
                      <td>
                        <b>{tr(perils[line][lead.peril])}</b>
                      </td>
                      <td>
                        {money(lead.paid)}
                        {result.paid > 0 && (
                          <small>{pct(100 * lead.share)}</small>
                        )}
                      </td>
                      <td>{rounded(lead.claims)}</td>
                      <td>
                        {test && lead.claims >= 8 ? (
                          <>
                            <span className={hot ? "bad" : ""}>
                              {decimal(test.ratio, 2)}×
                            </span>
                            <small>
                              {hot
                                ? tr(
                                    studyMetrics.find(
                                      (m) => m.id === test.metric,
                                    )!.label,
                                  )
                                : tr("Within normal range")}
                            </small>
                          </>
                        ) : (
                          <small>{tr("Need 8 claims")}</small>
                        )}
                      </td>
                      <td>
                        {lead.used.length > 0 && (
                          <small>
                            {tr("In your terms: {0}", names(lead.used))}
                          </small>
                        )}
                        {lead.ready.length > 0 && (
                          <small className="good">
                            {tr("Ready to add: {0}", names(lead.ready))}
                          </small>
                        )}
                        {!lead.used.length && !lead.ready.length && (
                          <small>{hot ? tr("No known measures") : "—"}</small>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={hot ? "primary small" : "secondary small"}
                          aria-label={
                            tr("Investigate") +
                            " · " +
                            tr(perils[line][lead.peril])
                          }
                          onClick={() =>
                            investigate(lead.peril, result.from, result.to)
                          }
                        >
                          {tr("Investigate")} <ArrowRight size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </Box>
  );
}
