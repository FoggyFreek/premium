import type { ReactNode } from "react";
import type { Product } from "../engine/model";
import { catalogue } from "../engine/coverage";
import { money } from "../lib/format";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function ModuleTerms({
  x,
  line,
  tabular = false,
  renderExclusions,
}: {
  x: Product;
  line: number;
  tabular?: boolean;
  renderExclusions?: (omitted: string, declined: string) => ReactNode;
}) {
  if (!x.modules) return null;
  const rows = x.modules.map((m) => ({
    id: m.id,
    name: tr(catalogue[line].find((s) => s.id === m.id)?.name),
    status:
      m.mode === "included"
        ? tr("Included")
        : tr("Optional +{0}/yr", money(m.price)),
    limit: money(m.limit),
  }));
  const omitted = catalogue[line]
    .slice(0, 3)
    .filter((s) => !rows.some((row) => row.id === s.id))
    .map((s) => tr(s.name))
    .join(", ");
  const declined = (x.declined ?? [])
    .map((id) => tr(catalogue[line].find((s) => s.id === id)?.name))
    .join(", ");
  return (
    <div>
      {tabular ? (
        <table aria-label={tr("Policy cover")}>
          <thead>
            <tr>
              <th scope="col">{tr("Coverage")}</th>
              <th scope="col">{tr("Status")}</th>
              <th scope="col">{tr("Limit")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.name}</th>
                <td>{row.status}</td>
                <td>{row.limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        rows.map((row) => (
          <p key={row.id}>
            {row.name} · {row.status} {tr("· Limit")} {row.limit}
          </p>
        ))
      )}
      {renderExclusions ? (
        renderExclusions(omitted, declined)
      ) : (
        <>
          {declined && (
            <p>
              {tr("Declined ·")} {declined}
            </p>
          )}
          {(!tabular || omitted) && (
            <p>
              {tr("Outside cover ·")} {omitted || tr("No omitted main perils")}
            </p>
          )}
        </>
      )}
    </div>
  );
}
