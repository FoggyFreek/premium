import { Metrics } from "../../components/Metrics";
import type { Game } from "../../engine/model";
import { modulePeriod } from "../../engine/moduleBook";
import { monthOf } from "../../engine/analytics";
import { catalogue } from "../../engine/coverage";
import { segments } from "../../engine/risk";
import { money, pct } from "../../lib/format";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function ModuleResults({
  g,
  line,
  from,
  label,
}: {
  g: Game;
  line: number;
  from: number;
  label: string;
}) {
  const title = tr("Coverage modules · {0}", label);
  const data = modulePeriod(g, line, from);
  if (!data)
    return (
      <Box title={title}>
        <p>
          {tr(
            "This save lacks module history for this period. Select All to see lifetime totals.",
          )}
        </p>
      </Box>
    );
  const { rows, totals } = data;
  const cases =
    g.interviews?.filter(
      (c) =>
        c.claim.line === line &&
        c.assessment &&
        c.result &&
        monthOf(c.result.day) >= from,
    ) ?? [];
  if (!rows.length && !totals && !cases.length)
    return (
      <Box title={title}>
        <p>
          {tr(
            "No own-book policies in this selection. Coverage modules only track direct business.",
          )}
        </p>
      </Box>
    );
  return (
    <Box
      title={title}
      help={tr(
        "Direct business by insured object. Bundled premium is split using standard module prices. Extras receive their share of actual premium. Expected losses use historical risk before fraud and events. Paid margin excludes expenses and open reserves.",
      )}
    >
      {totals && (
        <>
          <Metrics
            items={[
              [tr("Closed reports"), totals.reports],
              [tr("Nothing due"), totals.zero, totals.zero / totals.reports],
              [tr("Filed"), money(totals.reported)],
              [tr("Eligible"), money(totals.eligible)],
              [tr("Due"), money(totals.due)],
              [tr("Paid"), money(totals.paid)],
            ]}
          />
          <details>
            <summary>{tr("Deductions")}</summary>
            <Metrics
              items={[
                [tr("Customer share"), money(totals.share)],
                [tr("Caps"), money(totals.capped)],
                [tr("Deductible"), money(totals.excess)],
              ]}
            />
          </details>
        </>
      )}
      {!!cases.length && (
        <Metrics
          items={[
            [tr("Disputes"), cases.length],
            [
              tr("Appealed complaints"),
              cases.filter((c) => c.assessment!.penalty && c.appeal).length,
            ],
            [
              tr("Adverse findings"),
              cases.filter((c) => c.assessment!.penalty).length,
            ],
            [
              tr("Overpayments prevented"),
              money(cases.reduce((n, c) => n + c.assessment!.saved!, 0)),
            ],
          ]}
        />
      )}
      <div className="researchScroll">
        <table>
          <thead>
            <tr>
              {[
                "Object",
                "Module",
                "Active now",
                "Earned",
                "Reports",
                "At limit",
                "Expected",
                "Paid",
                "Paid margin",
                "Trend vs previous period",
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
                <td
                  className={
                    !r.trend ? undefined : r.trend > 0 ? "good" : "bad"
                  }
                >
                  {r.trend === null
                    ? "—"
                    : (r.trend > 0 ? "+" : "") + pct(r.trend)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}
