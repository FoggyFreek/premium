import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Gauge } from "lucide-react";
import { Help } from "../../components/Help";
import { money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("finance");

function Skyline() {
  return (
    <svg
      className="annualSky"
      aria-hidden="true"
      preserveAspectRatio="xMaxYMax meet"
      viewBox="0 0 360 130"
    >
      <defs>
        <pattern
          id="officeLights"
          width="10"
          height="9"
          patternUnits="userSpaceOnUse"
        >
          <rect width="5" height="3" fill="#86c7cb" opacity=".45" />
        </pattern>
      </defs>
      <circle cx="238" cy="85" r="61" fill="#ffc461" />
      <circle
        cx="238"
        cy="85"
        r="69"
        fill="none"
        stroke="#ffc461"
        opacity=".3"
      />
      <path
        fill="#426478"
        d="M0 130V98h58V78h23V51h20v35h46V62h26v29h28V72h32v29h55V58h44v26h28v46Z"
      />
      <path
        fill="#233e56"
        d="M32 130V89h52V70h39V39l38-10v71h27V81h42V55h29V18l39 13v63h18V65h30v65Z"
      />
      <path
        fill="url(#officeLights)"
        d="M129 43h28v60h-28zM265 35h29v61h-29zM89 76h22v40H89z"
      />
      <path
        fill="#122035"
        d="M0 130v-24h53V94h58v19h39V78h22V66h8V46h3v20h8v12h17v27h41V87h55V51h12v-8h14v8h10v45h20v34Z"
      />
      <path
        fill="url(#officeLights)"
        d="M158 84h45v40h-45zM310 58h25v53h-25zM255 94h43v30h-43z"
      />
      <path
        stroke="#ffce76"
        strokeWidth="3"
        d="M170 100h5m5-9h5m95 18h5m35-36h5m-185-27h5m130 18h5"
      />
    </svg>
  );
}

export function CombinedRatio({
  ratio,
  cumulative = false,
}: {
  ratio: number | null;
  cumulative?: boolean;
}) {
  const label = cumulative ? tr("Cumulative COR") : tr("Combined ratio");
  return (
    <div>
      {cumulative ? (
        <Help label={label}>
          {tr(
            "Total incurred claims and operating costs divided by earned premiums from launch through the selected period. Reinsurance and investments are excluded.",
          )}
        </Help>
      ) : (
        <Gauge />
      )}
      {label}
      <strong
        className={
          ratio == null || ratio === 100 ? "" : ratio < 100 ? "good" : "bad"
        }
      >
        {tr(ratio == null ? "—" : pct(ratio))}
      </strong>
    </div>
  );
}

export function ReportCover({
  periods,
  index,
  select,
  period,
  label,
  result,
  note,
  children,
}: {
  periods: string[];
  index: number;
  select: (i: number) => void;
  period: string;
  label: string;
  result: number;
  note?: ReactNode;
  children: ReactNode;
}) {
  const last = periods.length - 1;
  return (
    <>
      <div className="annualPicker">
        <button
          aria-label={tr("Previous year")}
          disabled={!index}
          onClick={() => select(index - 1)}
        >
          <ChevronLeft size={17} />
        </button>
        <select
          aria-label={tr("Report year")}
          value={index}
          onChange={(e) => select(+e.target.value)}
        >
          {periods.map((label, i) => (
            <option key={i} value={i}>
              {tr(label)}
            </option>
          ))}
        </select>
        <button
          aria-label={tr("Next year")}
          disabled={index === last}
          onClick={() => select(index + 1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="annualCover">
        <Skyline />

        <div className="annualHeadline">
          <small>{tr(period)}</small>
          <div>{label}</div>
          <strong className={result < 0 ? "bad" : ""}>{money(result)}</strong>
          {note}
        </div>
        <div className="annualMetrics statRow">{children}</div>
      </div>
    </>
  );
}
