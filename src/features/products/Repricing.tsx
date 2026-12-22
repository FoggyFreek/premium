import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { world } from "../../engine/model";
import type { repricingSchedule } from "../../engine/repricing";
import { calendarYear, money, rounded } from "../../lib/format";
import { numberLocale, translator } from "../../lib/i18n";

const tr = translator("products");
type Schedule = ReturnType<typeof repricingSchedule>;

function scale(max: number) {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  return 4 * unit * Math.ceil(Math.max(1, max / 4) / unit);
}

function PremiumChart({ policies, current, renewals: rows }: Schedule) {
  const [index, select] = useState(rows.length - 1);
  const selected = rows[index];
  const label = new Intl.DateTimeFormat(numberLocale(), {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
  const monthName = (month: number) =>
    label.format(Date.UTC(calendarYear(0), month));
  const premiumMax = scale(Math.max(current, ...rows.map((r) => r.after)));
  const step = 850 / rows.length;
  const x = (i: number) => 90 + step * (i + 0.5);
  const y = (value: number, max = premiumMax) => 260 - (224 * value) / max;
  const difference = Math.round(selected.after) - Math.round(current);
  return (
    <>
      <div className="premiumStats">
        <strong>{monthName(selected.month)}</strong>
        <span>
          {tr("Current premium")}
          <b>{money(current)}</b>
        </span>
        <span>
          {tr("With new rates")}
          <b>{money(selected.after)}</b>
        </span>
        <span>
          {tr("Annual impact")}
          <b className={difference < 0 ? "bad" : "good"}>
            {difference > 0 ? "+" : ""}
            {money(difference)}
          </b>
        </span>
        <span>
          {tr("Active policies")}
          <b>{rounded(policies)}</b>
        </span>
      </div>
      <div className="premiumKey">
        <span>{tr("Awaiting renewal")}</span>
        <span>{tr("At new rates")}</span>
        <span>{tr("Current premium")}</span>
      </div>
      <svg
        className="premiumChart"
        viewBox="0 0 940 350"
        aria-label={tr("Current policies by renewal month")}
      >
        <text x="0" y="15">
          {tr("Annual premium")}
        </text>
        {[0, 1, 2, 3, 4].map((t) => (
          <g key={t} transform={`translate(0 ${y(t, 4)})`}>
            <path d="M90 0H940" stroke="var(--line)" />
            <text x="80" y="4" textAnchor="end">
              {money((premiumMax * t) / 4, true)}
            </text>
          </g>
        ))}
        <rect
          x={x(index) - step / 2}
          y="25"
          width={step}
          height="320"
          rx="5"
          fill="#ffffff0b"
        />
        <text y="310">{tr("Due")}</text>
        <text y="334">{tr("Repriced")}</text>
        {rows.map((r, i) => (
          <g
            key={r.month}
            transform={`translate(${x(i)} 0)`}
            textAnchor="middle"
          >
            <rect
              x={-step * 0.31}
              width={step * 0.62}
              y={y(r.pending)}
              height={260 - y(r.pending)}
              fill="#506889"
            />
            <rect
              x={-step * 0.31}
              width={step * 0.62}
              y={y(r.after)}
              height={y(r.pending) - y(r.after)}
              fill="var(--teal)"
            />
            <line
              x1={-step * 0.36}
              x2={step * 0.36}
              y1={y(current)}
              y2={y(current)}
              stroke="var(--gold)"
              strokeWidth="3"
            />
            <text y="282">{monthName(r.month)}</text>
            <text y="310">{rounded(r.due)}</text>
            <text y="334" fill="var(--teal)">
              {rounded(r.cumulative)}
            </text>
            <rect
              tabIndex={0}
              role="button"
              aria-label={tr(
                "{0}: {1} due, {2} repriced to date, {3} active. Current premium {4}, with new rates {5}.",
                monthName(r.month),
                rounded(r.due),
                rounded(r.cumulative),
                rounded(policies),
                money(current),
                money(r.after),
              )}
              onFocus={() => select(i)}
              onMouseEnter={() => select(i)}
              onClick={() => select(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") select(i);
              }}
              x={-step / 2}
              y="25"
              width={step}
              height="320"
              fill="transparent"
            />
          </g>
        ))}
      </svg>
      <p className="policyStarts">
        <strong>
          {tr(
            "Start months for policies due in {0}",
            monthName(selected.month),
          )}
        </strong>{" "}
        {selected.starts
          .map(([month, count]) =>
            tr("{0} ({1})", monthName(month), rounded(count)),
          )
          .join(" · ") || "—"}
      </p>
      <p>
        {tr(
          "This calculation uses your current book. It assumes no customers leave and no new policies are sold.",
        )}
      </p>
    </>
  );
}

export function Repricing({
  line,
  data,
  close,
}: {
  line: number;
  data: Schedule;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal?.();
  }, []);
  return (
    <dialog
      className="dialog repricing"
      ref={ref}
      aria-labelledby="repricing-title"
      onCancel={close}
    >
      <div className="premiumHeading">
        <h2 id="repricing-title">
          {tr(world.lines[line])} · {tr("Pricing saved")}
        </h2>
        <button onClick={close} aria-label={tr("Close renewal schedule")}>
          <X size={18} />
        </button>
      </div>
      {data.renewals.some((r) => r.due) ? (
        <PremiumChart {...data} />
      ) : (
        <p>{tr("No current policies are due for direct renewal.")}</p>
      )}
    </dialog>
  );
}
