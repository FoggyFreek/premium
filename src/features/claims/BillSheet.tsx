import type { Assessment, Ruling } from "../../engine/assessment";
import { grouped, money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("claims");

// The player marks up the bill row by row. Every row offers the same
// choices, so the controls never point at the suspicious ones.
function BillRow({
  assessment: d,
  index: i,
  value,
  original,
}: {
  assessment: Assessment;
  index: number;
  value: number;
  original?: boolean;
}) {
  const line = d.lines[i];
  return (
    <div className="billRow">
      <b>
        {d.sheet === "bill" && "#" + (i + 1) + (original ? " " : " · ")}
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
  );
}

export function FiledItems({ assessment: d }: { assessment: Assessment }) {
  return (
    <div className="billSheet">
      <ol aria-label={tr("Itemised bill")}>
        {d.lines.map((line, i) => (
          <li key={i}>
            <BillRow assessment={d} index={i} value={line.filed} original />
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
  change,
}: {
  assessment: Assessment;
  ruling: Ruling;
  active: boolean;
  review: boolean;
  change: (lines: Ruling["lines"]) => void;
}) {
  const mark = (row: number, option: number) =>
    change(r.lines.map((f, i) => (i === row ? { ...f, option } : f)));
  return (
    <div className="billSheet">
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
