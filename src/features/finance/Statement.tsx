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
import { statement, technicalAccount, type Row } from "../../engine/statement";
import { report } from "../../engine/tick";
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
  const reports = g.ending ? g.reports : [...g.reports, report(g)];
  const reported = reports.findIndex(
    (r) => r.year === (snapshot?.year ?? g.period + 1),
  );
  const a = reported < 0 ? null : technicalAccount(g, reports, reported);
  const sections: Row[] = [
    {
      key: "premium",
      label: "Earned premium",
      value: t.premium,
      children: s.premium,
    },
    {
      key: "incurred",
      label: "Incurred claims",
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
  const reinsurance: Row = {
    key: "reinsurance",
    label: "Reinsurance costs",
    value: a?.reinsurance ?? 0,
    children: s.reinsurance,
  };
  const investing = s.investing.map((r) => ({ ...r, value: -r.value }));
  const investments: Row = {
    key: "investments",
    label:
      a?.interest === undefined
        ? "Investment result"
        : "Other investment result",
    value: a?.otherInvestments ?? 0,
    children: investing.length
      ? [
          {
            key: "investments.gross",
            label: "Result before fees",
            value:
              (a?.otherInvestments ?? 0) -
              investing.reduce((sum, r) => sum + r.value, 0),
          },
          ...investing,
        ]
      : undefined,
  };
  const all = keys([...sections, reinsurance, investments]);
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
                    (sign === "− " ? -r.value : r.value) < 0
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

  function total(label: string, value: number) {
    return (
      <tr className="total">
        <th scope="row">{tr(label)}</th>
        <td className={value < 0 ? "bad" : "good"}>{money(value)}</td>
        <td>{share(value)}</td>
      </tr>
    );
  }

  return (
    <div className="statement annual">
      <ReportCover
        periods={labels}
        index={index}
        select={(i) => setYear(periods[i]?.year ?? 0)}
        period={labels[index]}
        label={tr("Underwriting result before interest")}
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
          <tbody>
            {total("Underwriting result before interest", underwriting)}
          </tbody>
          {a && (
            <>
              {a.interest !== undefined && (
                <tbody>
                  <tr className="minor">
                    <th scope="row">
                      {tr("+ Interest on technical provisions")}
                    </th>
                    <td>{money(a.interest)}</td>
                    <td>{share(a.interest)}</td>
                  </tr>
                  {total("Underwriting result after interest", a.afterInterest)}
                </tbody>
              )}
              <tbody>
                {render(reinsurance, 0, "− ")}
                {total(
                  "Underwriting result after reinsurance",
                  a.afterReinsurance,
                )}
              </tbody>
              <tbody>{render(investments, 0, "+ ")}</tbody>
              <tfoot>{total("Net result", a.profit)}</tfoot>
            </>
          )}
        </table>
      </div>
      <p className="hint">
        {tr("Incurred claims = paid claims + change in claim reserves")}
        <Help label={tr("claim accounting")}>
          {tr(
            "Settled or refused claims can reduce reserves. Premiums, claims and operating costs are gross, before reinsurance.",
          )}
        </Help>
      </p>
    </div>
  );
}
