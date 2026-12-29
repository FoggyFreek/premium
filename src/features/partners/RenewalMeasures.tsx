import { CircleCheck } from "lucide-react";
import { Help } from "../../components/Help";
import type { Params } from "../../engine/core";
import type { Measure } from "../../engine/risk";
import { money, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("partners");

// Proof and frame registration reduce fraud. Waiting affects the first year only.
function effects(m: Measure, p: Params) {
  const flag = m.flag;
  const frequency =
    flag === "wait" ? 1 - p.waiting / 365 : flag ? p[flag + "Factor"] : m.freq;
  const reduction = (factor: number) =>
    factor === 1 ? null : "−" + rounded(100 * (1 - factor)) + "%";
  return {
    frequency: reduction(frequency),
    severity: flag ? null : reduction(m.sev),
    fraud:
      flag === "proof" || flag === "frame"
        ? reduction(p[flag + "Fraud"])
        : null,
    demand: reduction(m.demand),
    cost: m.cost ? money(m.cost) : null,
  };
}

export function RenewalMeasures({
  params,
  included,
  options,
  required,
  setRequired,
}: {
  params: Params;
  included?: Measure;
  options: Measure[];
  required: string[];
  setRequired: (ids: string[]) => void;
}) {
  const rows = (included ? [included, ...options] : options).map((measure) => ({
    measure,
    stats: effects(measure, params),
  }));
  const columns = (
    [
      ["frequency", tr("Frequency"), "benefit"],
      ["severity", tr("Avg. claim"), "benefit"],
      ["fraud", tr("Fraud share"), "benefit"],
      ["demand", tr("Demand"), "tradeoff"],
      ["cost", tr("Per policy / yr"), "tradeoff"],
    ] as const
  ).filter(([key]) => rows.some(({ stats }) => stats[key]));
  return (
    <div className="renewalMeasures">
      {rows.length > 0 && (
        <table aria-label={tr("Risk measures")}>
          <thead>
            <tr>
              <th scope="col">
                <div className="measureHeading">
                  {tr("Risk measures")}
                  {options.length > 0 && (
                    <b>
                      {required.length}/{options.length}
                    </b>
                  )}
                  <Help label={tr("Risk measures")}>
                    {tr(
                      "New partner measures apply automatically. The count shows how many extra measures you require.",
                    )}
                  </Help>
                </div>
              </th>
              {columns.map(([key, title]) => (
                <th scope="col" key={key}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ measure: m, stats }) => (
              <tr
                key={m.id}
                className={m === included ? "includedMeasure" : undefined}
              >
                <th scope="row">
                  <div className="renewalName">
                    {m === included ? (
                      <>
                        <CircleCheck size={17} aria-label={tr("Included")} />
                        <b>{tr(m.name)}</b>
                      </>
                    ) : (
                      <label>
                        <input
                          type="checkbox"
                          checked={required.includes(m.id)}
                          onChange={(event) =>
                            setRequired(
                              event.target.checked
                                ? [...required, m.id]
                                : required.filter((id) => id !== m.id),
                            )
                          }
                        />
                        {tr(m.name)}
                      </label>
                    )}
                    <Help label={tr(m.name)}>{tr(m.info)}</Help>
                  </div>
                  <div className="renewalScope">
                    {m === included && <b>{tr("New")}</b>}
                    {m.flag === "wait" ? tr("New customers") : tr(m.peril)}
                  </div>
                </th>
                {columns.map(([key, , tone]) => (
                  <td key={key} className={stats[key] ? tone : undefined}>
                    {stats[key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!options.length && (
        <small>{tr("No additional measures unlocked")}</small>
      )}
    </div>
  );
}
