import { Help } from "../../components/Help";
import { monthLabel, type Month } from "../../engine/analytics";
import { claimDistribution } from "../../engine/claimSizes";
import { grouped, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

function Share({ value, total }: { value: number; total: number }) {
  if (!total) return <>—</>;
  const percent = (100 * value) / total;
  return (
    <div className="sizeShare">
      <div aria-hidden="true">
        <i style={{ width: percent + "%" }} />
      </div>
      {pct(percent)}
    </div>
  );
}

export function ClaimDistribution({
  months,
  line,
}: {
  months: Month[];
  line: number;
}) {
  const { rows, totalCount, totalPaid } = claimDistribution(months, line);
  const start = months.find((m) => m.sizes);
  if (!start)
    return (
      <p role="status">{tr("Claim sizes will be recorded from next month.")}</p>
    );
  return (
    <div className="claimSizes">
      {start !== months[0] && (
        <p role="status" className="vizNote amber">
          {tr("Claim sizes recorded since {0}.", tr(monthLabel(start.m, true)))}
        </p>
      )}
      {!totalCount ? (
        <p role="status">
          {tr("No covered direct claims closed in this period.")}
        </p>
      ) : (
        <table aria-label={tr("Claim size distribution")}>
          <thead>
            <tr>
              <th>{tr("Covered amount")}</th>
              <th>{tr("Claims")}</th>
              <th>{tr("Share of claims")}</th>
              <th>{tr("Paid")}</th>
              <th>{tr("Share of payouts")}</th>
              <th>
                {tr("At or below")}
                <Help label={tr("At or below")}>
                  {tr(
                    "The share of claims up to and including this row’s upper limit. A deductible of that amount would absorb these losses. Reported losses below the original deductible count even if nothing was paid. Unreported losses are missing.",
                  )}
                </Help>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ min, max, count, paid, cumulative }) => (
              <tr key={min}>
                <th scope="row">
                  {max === Infinity
                    ? money(min) + "+"
                    : money(min) + "–" + grouped(max)}
                </th>
                <td>{grouped(count)}</td>
                <td>
                  <Share value={count} total={totalCount} />
                </td>
                <td>{money(paid)}</td>
                <td>
                  <Share value={paid} total={totalPaid} />
                </td>
                <td>
                  {max === Infinity
                    ? "—"
                    : pct((100 * cumulative) / totalCount)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{tr("Total")}</th>
              <td>{grouped(totalCount)}</td>
              <td>{pct(100)}</td>
              <td>{money(totalPaid)}</td>
              <td>{totalPaid ? pct(100) : "—"}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}
