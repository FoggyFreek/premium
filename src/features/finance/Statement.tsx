import { CarrierText } from "../../components/Carrier";
import { useState, type ReactNode } from "react";
import {
  ChevronRight,
  ChartColumn,
  Receipt,
  FileMinus,
  ChevronsDownUp,
  ChevronsUpDown,
} from "lucide-react";
import { Help } from "../../components/Help";
import { ReportCover, CombinedRatio } from "./ReportCover";
import { statement, type Row } from "../../engine/statement";
import { useGame } from "../../stores/game";
import { money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("finance");

export type Section = "premium" | "incurred" | "costs";

// Collect every expandable key so "Expand all" opens the whole tree.
function keys(rows: Row[], into: string[] = []) {
  for (const r of rows)
    if (r.children?.length) {
      into.push(r.key);
      keys(r.children, into);
    }
  return into;
}

export function Statement({ focus }: { focus?: Section }) {
  const g = useGame(),
    [year, setYear] = useState(0),
    [open, setOpen] = useState<Set<string>>(
      () => new Set(focus ? [focus] : []),
    );
  const closed = Boolean(g.ending && g.day % 365 === 0 && g.lineHistory.length);
  const periods = closed ? g.lineHistory : [...g.lineHistory, undefined];
  const snapshot = year
    ? g.lineHistory.find((x) => x.year === year)
    : periods.at(-1);
  const labels = periods.map((h) =>
    h
      ? 2024 + h.year + " · Full year"
      : 2025 + g.period + (g.ending ? " · Final period" : " · Year to date"),
  );
  const index = periods.indexOf(snapshot);
  const s = statement(g, snapshot),
    t = s.totals;
  const sections: Row[] = [
    {
      key: "premium",
      label: "Earned premium",
      value: t.premium,
      children: s.premium,
    },
    {
      key: "incurred",
      label: "Claims incurred",
      value: t.incurred,
      children: s.incurred,
    },
    {
      key: "costs",
      label: "Operating costs",
      value: t.costs,
      children: s.costs,
    },
  ];
  const all = keys(sections);
  const share = (n: number) =>
    t.premium > 0 ? pct((100 * n) / t.premium) : "—";
  const toggle = (key: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const underwriting = t.premium - t.incurred - t.costs;

  function render(r: Row, depth: number, sign: string): ReactNode {
    const kids = r.children?.length ? r.children : null,
      expanded = kids && open.has(r.key);
    return [
      <tr
        key={r.key}
        className={"depth" + Math.min(depth, 3) + (kids ? " expandable" : "")}
        onClick={kids ? () => toggle(r.key) : undefined}
        onKeyDown={
          kids
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggle(r.key);
                }
              }
            : undefined
        }
        tabIndex={kids ? 0 : undefined}
        aria-expanded={kids ? !!expanded : undefined}
      >
        <th scope="row">
          <div style={{ paddingLeft: depth * 18 }}>
            {kids ? (
              <ChevronRight size={14} className={expanded ? "turned" : ""} />
            ) : (
              <i />
            )}
            <span>
              {depth === 0 && <b>{tr(sign)}</b>}
              <CarrierText>{tr(r.label)}</CarrierText>
              {r.note && <em> · {tr(r.note)}</em>}
            </span>
          </div>
        </th>
        <td className={r.value < 0 ? "release" : ""}>{money(r.value)}</td>
        <td>
          {share(r.value)}
          {depth === 0 && t.premium > 0 && (
            <div className="annualTrack">
              <div
                style={{
                  width:
                    Math.min(100, (100 * Math.abs(r.value)) / t.premium) + "%",
                  background:
                    (r.key === "premium" ? r.value : -r.value) < 0
                      ? "var(--red)"
                      : "var(--teal)",
                }}
              />
            </div>
          )}
        </td>
      </tr>,
      expanded && kids.map((c) => render(c, depth + 1, sign)),
    ];
  }

  return (
    <div className="statement annual">
      <ReportCover
        periods={labels}
        index={index}
        select={(i) => setYear(periods[i]?.year ?? 0)}
        period={labels[index]}
        label={tr(
          underwriting < 0 ? "Underwriting loss" : "Underwriting result",
        )}
        result={underwriting}
      >
        <div>
          <FileMinus />
          {tr("Loss ratio")}
          <strong>{share(t.incurred)}</strong>
        </div>
        <div>
          <Receipt />
          {tr("Expense ratio")}
          <strong>{share(t.costs)}</strong>
        </div>
        <CombinedRatio
          ratio={
            t.premium > 0 ? (100 * (t.incurred + t.costs)) / t.premium : null
          }
        />
      </ReportCover>
      <div className="statementBar">
        <h3>
          <ChartColumn size={19} />
          {tr("Income statement")}
        </h3>
        <button
          className="secondary"
          disabled={!all.length}
          onClick={() => setOpen(new Set(all))}
        >
          <ChevronsUpDown size={15} />
          {tr("Expand all")}
        </button>
        <button
          className="secondary"
          disabled={!open.size}
          onClick={() => setOpen(new Set())}
        >
          <ChevronsDownUp size={15} />
          {tr("Collapse all")}
        </button>
      </div>
      <div className="statementLedger">
        <table>
          <thead>
            <tr>
              <th scope="col">{tr("Line item")}</th>
              <th scope="col">{tr("Amount")}</th>
              <th scope="col">{tr("% of premium")}</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((r, i) => render(r, 0, ["", "− ", "− "][i]))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{tr("Underwriting result")}</th>
              <td className={underwriting < 0 ? "bad" : "good"}>
                {money(underwriting)}
              </td>
              <td>{share(underwriting)}</td>
            </tr>
            {t.investments !== null && (
              <>
                <tr className="minor">
                  <th scope="row">{tr("+ Investment result")}</th>
                  <td>{money(t.investments)}</td>
                  <td />
                </tr>
                <tr>
                  <th scope="row">{tr("Net result")}</th>
                  <td
                    className={
                      underwriting + t.investments < 0 ? "bad" : "good"
                    }
                  >
                    {money(underwriting + t.investments)}
                  </td>
                  <td />
                </tr>
              </>
            )}
          </tfoot>
        </table>
      </div>
      <p className="hint">
        {tr("Incurred claims = payments + reserve change")}
        <Help label={tr("claim accounting")}>
          {tr(
            "Settled or refused claims can reduce reserves. Reinsurance premiums increase costs and reimbursements reduce them. Product claims stay gross.",
          )}
        </Help>
      </p>
    </div>
  );
}
