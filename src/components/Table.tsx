import type { ReactNode } from "react";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function Table({
  head,
  headerActions,
  children,
}: {
  head: string[];
  headerActions?: Record<string, ReactNode>;
  children: ReactNode;
}) {
  return (
    <div className="table pinnedTable">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>
                {tr(h)}
                {headerActions?.[h]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
