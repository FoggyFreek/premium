import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { statement, type Row } from "./engine/statement";
import { useGame, money, pct } from "./store";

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
    [open, setOpen] = useState<Set<string>>(() => new Set(focus ? [focus] : []));
  const snapshot = g.lineHistory.find((x) => x.year === year);
  const s = statement(g, snapshot),
    t = s.totals;
  const sections: Row[] = [
    { key: "premium", label: "Earned premium", value: t.premium, children: s.premium },
    { key: "incurred", label: "Claims incurred", value: t.incurred, children: s.incurred },
    { key: "costs", label: "Operating costs", value: t.costs, children: s.costs },
  ];
  const all = keys(sections);
  const share = (n: number) => (t.premium > 0 ? pct((100 * n) / t.premium) : "—");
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
              {depth === 0 && <b>{sign}</b>}
              {r.label}
              {r.note && <em> · {r.note}</em>}
            </span>
          </div>
        </th>
        <td className={r.value < 0 ? "release" : ""}>{money(r.value)}</td>
        <td>{share(r.value)}</td>
      </tr>,
      expanded && kids.map((c) => render(c, depth + 1, sign)),
    ];
  }

  return (
    <div className="statement">
      <div className="statementBar">
        <select value={year} onChange={(e) => setYear(+e.target.value)}>
          <option value={0}>{2025 + g.period} · year to date</option>
          {[...g.lineHistory].reverse().map((h) => (
            <option key={h.year} value={h.year}>
              {2024 + h.year} · full year
            </option>
          ))}
        </select>
        <button className="secondary" onClick={() => setOpen(new Set(all))}>
          Expand all
        </button>
        <button className="secondary" onClick={() => setOpen(new Set())}>
          Collapse all
        </button>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Click a line to see what makes it up</th>
            <th scope="col">Amount</th>
            <th scope="col">% of premium</th>
          </tr>
        </thead>
        <tbody>
          {sections.map((r, i) => render(r, 0, ["", "− ", "− "][i]))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Underwriting result</th>
            <td className={underwriting < 0 ? "bad" : "good"}>
              {money(underwriting)}
            </td>
            <td>{share(underwriting)}</td>
          </tr>
          {t.investments !== null && (
            <>
              <tr className="minor">
                <th scope="row">+ Investment result</th>
                <td>{money(t.investments)}</td>
                <td />
              </tr>
              <tr>
                <th scope="row">Net result</th>
                <td className={underwriting + t.investments < 0 ? "bad" : "good"}>
                  {money(underwriting + t.investments)}
                </td>
                <td />
              </tr>
            </>
          )}
        </tfoot>
      </table>
      <p className="ratios">
        Combined ratio{" "}
        <strong className={t.premium && t.incurred + t.costs > t.premium ? "bad" : ""}>
          {share(t.incurred + t.costs)}
        </strong>{" "}
        = loss ratio {share(t.incurred)} + expense ratio {share(t.costs)}
      </p>
      <p className="hint">
        Incurred claims are payments plus the change in outstanding claims, so a
        settled or refused claim can show as a negative reserve change.
        {s.estimated &&
          " Product figures for this year are partly estimated from an older save."}
      </p>
    </div>
  );
}
