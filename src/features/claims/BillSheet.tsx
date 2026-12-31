import { Check, ClipboardList, Copy, Files } from "lucide-react";
import { Help } from "../../components/Help";
import type { Assessment, Ruling } from "../../engine/assessment";
import { grouped, money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("claims");

// Compare only the printed details, including on bills from older saves.
export function jobComparison(d: Assessment, i: number) {
  const line = d.lines[i];
  if (line.job === undefined) return;
  const earlier = d.lines.slice(0, i);
  const same = earlier.findIndex(
    (row) => row.job === line.job && row.name === line.name,
  );
  if (same >= 0)
    return { Icon: Copy, text: tr("Same item and job as #{0}", same + 1) };
  const match = earlier.findIndex(
    (row) =>
      row.job !== line.job &&
      (row.name === line.name ||
        (row.unit === line.unit &&
          row.quantity === line.quantity &&
          row.filed === line.filed)),
  );
  if (match >= 0)
    return {
      Icon: Files,
      text: tr("Different job from #{0} ({1})", match + 1, earlier[match].job!),
    };
}

function BillGuide() {
  return (
    <div className="billGuide">
      {tr("Only the same item with the same job number counts as a duplicate.")}
      <Help label={tr("Itemised bill")}>
        {tr(
          "Check quantity × unit price. Correct a wrong total. Strike only the second copy of a duplicate.",
        )}{" "}
        {tr(
          "The survey identifies old damage and upgrades. Strike old damage and pay the original price for upgrades. Ask billing whether the last charge was necessary.",
        )}
      </Help>
    </div>
  );
}

function BillRow({
  assessment: d,
  index: i,
  value,
}: {
  assessment: Assessment;
  index: number;
  value: number;
}) {
  const line = d.lines[i];
  const comparison = jobComparison(d, i);
  return (
    <>
      <div className="billRow">
        <b>
          {d.sheet === "bill" && "#" + (i + 1) + " "}
          {tr(line.name)}
        </b>
        {line.quantity !== undefined && (
          <span>
            {grouped(line.quantity)} × {money(line.unit!)}
            <small>
              {tr("Job")} {line.job}
            </small>
          </span>
        )}
        <span className="billAmount">
          {value !== line.filed && <del>{money(line.filed)}</del>}
          <strong>{money(value)}</strong>
        </span>
      </div>
      {comparison && (
        <div className="billNote">
          <comparison.Icon size={15} aria-hidden="true" />
          {comparison.text}
        </div>
      )}
    </>
  );
}

export function FiledItems({ assessment: d }: { assessment: Assessment }) {
  return (
    <div className="billSheet">
      {d.sheet === "bill" && <BillGuide />}
      <ol aria-label={tr("Itemised bill")}>
        {d.lines.map((line, i) => (
          <li key={i}>
            <BillRow assessment={d} index={i} value={line.filed} />
          </li>
        ))}
      </ol>
    </div>
  );
}

export function BillSheet({
  assessment: d,
  ruling: r,
  active,
  review,
  reports,
  change,
}: {
  assessment: Assessment;
  ruling: Ruling;
  active: boolean;
  review: boolean;
  reports: Map<number, string>;
  change: (lines: Ruling["lines"]) => void;
}) {
  const mark = (row: number, option: number) =>
    change(r.lines.map((f, i) => (i === row ? { ...f, option } : f)));
  return (
    <div className="billSheet">
      {d.sheet === "bill" && <BillGuide />}
      {active && d.sheet === "roofs" && d.lines.length > 1 && (
        <div className="actions">
          {d.lines[0].options.map((o, option) => (
            <button
              key={option}
              className="secondary"
              onClick={() => change(r.lines.map((f) => ({ ...f, option })))}
            >
              {tr("Mark all")} · {tr(o.label)}
            </button>
          ))}
        </div>
      )}
      <ol aria-label={tr("Itemised bill")}>
        {d.lines.map((line, i) => {
          const chosen = r.lines[i].option;
          const { value } = line.options[chosen];
          return (
            <li
              key={i}
              data-marked={chosen > 0 || undefined}
              data-missed={(review && chosen !== line.answer) || undefined}
            >
              <BillRow assessment={d} index={i} value={value} />
              {reports.has(i) && (
                <div className="billNote billEvidence">
                  <ClipboardList size={15} aria-hidden="true" />
                  {reports.get(i)}
                </div>
              )}
              <div
                className="billMarks"
                role="group"
                aria-label={tr("{0} finding", "#" + (i + 1))}
              >
                {line.options.map((o, option) => (
                  <button
                    key={option}
                    disabled={!active}
                    aria-pressed={chosen === option}
                    data-answer={
                      (review && option === line.answer) || undefined
                    }
                    onClick={() => mark(i, option)}
                  >
                    {review && option === line.answer && (
                      <Check size={14} aria-label={tr("Correct choice")} />
                    )}
                    {tr(o.label)}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
