import type { Game } from "../../engine/model";
import { catalogue } from "../../engine/coverage";
import { segments } from "../../engine/risk";
import { money, pct } from "../../lib/format";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function ModuleResults({ g, line }: { g: Game; line: number }) {
  const rows = Object.values(g.moduleRows ?? {}).filter((r) => r.line === line);
  const totals = g.coverageTotals?.[line];
  const cases =
    g.interviews?.filter(
      (c) => c.claim.line === line && c.assessment && c.result,
    ) ?? [];
  if (!rows.length && !totals) return null;
  return (
    <Box title={tr("Coverage modules · since launch")}>
      {totals && (
        <>
          <p>
            <strong>
              {totals.reports} {tr("closed reports ·")} {totals.zero}{" "}
              {tr("with nothing due")}
            </strong>
          </p>
          <p>
            {tr("Filed")} {money(totals.reported)}{" "}
            {tr("· Eligible after item checks")} {money(totals.eligible)}{" "}
            {tr("· Less customer share")} {money(totals.share)}
            {tr(", caps")} {money(totals.capped)} {tr("and excess")}{" "}
            {money(totals.excess)} {tr("· Due")} {money(totals.due)}{" "}
            {tr("· Paid")} {money(totals.paid)}
          </p>
        </>
      )}
      {!!cases.length && (
        <p>
          {cases.length} {tr("disputes ·")}{" "}
          {cases.filter((c) => c.assessment!.penalty && c.appeal).length}{" "}
          {tr("appealed complaints ·")}{" "}
          {cases.filter((c) => c.assessment!.penalty).length}{" "}
          {tr("adverse findings ·")}{" "}
          {money(cases.reduce((n, c) => n + c.assessment!.saved!, 0))}{" "}
          {tr("overpayments prevented")}
        </p>
      )}
      <p>
        {tr(
          "Direct business by insured object. Bundled premium is split using standard module prices. Extras receive their share of actual premium. Expected losses use historical risk before fraud and events. Paid margin excludes expenses and open reserves.",
        )}
      </p>
      <div className="researchScroll">
        <table>
          <thead>
            <tr>
              {[
                "Object",
                "Module",
                "Active",
                "Earned",
                "Reports",
                "At limit",
                "Expected",
                "Paid",
                "Paid margin",
              ].map((s) => (
                <th key={s}>{tr(s)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.segment + "/" + r.id}>
                <td>{tr(segments[line][r.segment])}</td>
                <td>{tr(catalogue[line].find((s) => s.id === r.id)?.name)}</td>
                <td>{r.active}</td>
                <td>{money(r.earned)}</td>
                <td>{r.reports}</td>
                <td>{r.reports ? pct((100 * r.limited) / r.reports) : "—"}</td>
                <td>{money(r.expected)}</td>
                <td>{money(r.paid)}</td>
                <td className={r.earned >= r.paid ? "good" : "bad"}>
                  {money(r.earned - r.paid)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}
