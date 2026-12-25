import {
  Children,
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { Help } from "../../components/Help";
import { usePhone } from "../../components/usePhone";
import { translator } from "../../lib/i18n";

const tr = translator("products");
const Metric = createContext<number | null>(null);

// Keep the row label and the baseline in view. Use the same cells for the
// selected metric as for the full table, including partner rows and totals.
export function ComparisonRow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const metric = useContext(Metric);
  return (
    <tr className={className}>
      {metric === null
        ? children
        : Children.map(children, (cell, i) =>
            i < 2 || i === metric ? cell : null,
          )}
    </tr>
  );
}

export function Comparison({
  columns,
  label,
  initial,
  children,
  className = "researchScroll",
}: {
  columns: (string | [label: string, help: string])[];
  label: string;
  initial: string;
  className?: string;
  children: ReactNode;
}) {
  const phone = usePhone();
  const headers = columns.map((c) =>
    typeof c === "string" ? { name: c } : { name: c[0], help: c[1] },
  );
  const [metric, setMetric] = useState(() =>
    headers.findIndex((c) => c.name === initial),
  );
  return (
    <Metric.Provider value={phone ? metric : null}>
      {phone && (
        <label className="compareMetric">
          {tr("Compare")}
          <select
            aria-label={label}
            value={metric}
            onChange={(e) => setMetric(Number(e.target.value))}
          >
            {headers.map(
              ({ name }, i) =>
                i >= 2 && (
                  <option key={name} value={i}>
                    {tr(name)}
                  </option>
                ),
            )}
          </select>
        </label>
      )}
      <div className={phone ? className + " phoneComparison" : className}>
        <table>
          <thead>
            <ComparisonRow>
              {headers.map(({ name, help }) => (
                <th scope="col" key={name}>
                  {help ? (
                    <span className="metricHeading">
                      {tr(name)}
                      <Help label={tr(name)}>{tr(help)}</Help>
                    </span>
                  ) : (
                    tr(name)
                  )}
                </th>
              ))}
            </ComparisonRow>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </Metric.Provider>
  );
}
