import {
  Calculator,
  ChartColumn,
  FileMinus,
  type LucideIcon,
} from "lucide-react";
import { Help } from "../../components/Help";
import type { technicalAccount } from "../../engine/statement";
import { money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("finance");

type Line = {
  sign?: "+" | "−" | "=";
  label: string;
  value: number | undefined;
  help?: string;
};
const known = (line: Line) => line.value !== undefined;

function Name({ sign, label, help }: Line) {
  return (
    <span className="technicalName">
      <i>{sign}</i>
      {tr(label)}
      {help && <Help label={tr(label)}>{tr(help)}</Help>}
    </span>
  );
}

function Buildup({
  icon: Icon,
  title,
  lines,
}: {
  icon: LucideIcon;
  title: string;
  lines: Line[];
}) {
  return (
    <section>
      <h3>
        <Icon />
        {tr(title)}
      </h3>
      {lines.filter(known).map((line) => (
        <div
          key={line.label}
          className={"annualRow" + (line.sign === "=" ? " technicalTotal" : "")}
        >
          <Name {...line} />
          <b>{money(line.value || 0)}</b>
        </div>
      ))}
    </section>
  );
}

// Flows move the running result. Totals show where it stands.
function Waterfall({ lines }: { lines: Line[] }) {
  let running = 0;
  const bars = lines.filter(known).map((line) => {
    const value = line.value!;
    const total = line.sign === "=";
    const from = total ? 0 : running;
    running = total ? value : running + (line.sign === "−" ? -value : value);
    return { ...line, value, total, from, to: running };
  });
  const low = Math.min(0, ...bars.map((x) => x.to));
  const span = Math.max(1, ...bars.map((x) => x.to)) - low;
  const at = (value: number) => ((value - low) / span) * 100 + "%";
  return bars.map((x) => (
    <div
      key={x.label}
      className={"annualRow technicalFlow" + (x.total ? " technicalTotal" : "")}
    >
      <Name {...x} />
      <div className="technicalTrack" aria-hidden="true">
        <i style={{ left: at(0) }} />
        <div
          className={x.total ? "total" : x.to < x.from ? "loss" : "gain"}
          style={{
            left: at(Math.min(x.from, x.to)),
            width: (Math.abs(x.to - x.from) / span) * 100 + "%",
          }}
        />
      </div>
      <b className={x.total && x.value < 0 ? "bad" : undefined}>
        {money(x.value || 0)}
      </b>
    </div>
  ));
}

export function TechnicalAccount({
  account: a,
}: {
  account: ReturnType<typeof technicalAccount>;
}) {
  return (
    <>
      <div className="annualDetails">
        <Buildup
          icon={ChartColumn}
          title="Premium"
          lines={[
            {
              label: "Written premium",
              value: a.written,
              help: "Premium for the full term of policies sold or renewed this year, less the unused part of cancelled policies.",
            },
            {
              sign: "−",
              label: "Change in unearned premium",
              value: a.unearnedChange,
              help: "Premium that belongs to cover after the reporting date. You earn it as time passes.",
            },
            { sign: "=", label: "Earned premium", value: a.earned },
          ]}
        />
        <Buildup
          icon={FileMinus}
          title="Claims"
          lines={[
            { label: "Paid claims", value: a.paid },
            {
              sign: "+",
              label: "Change in claim reserves",
              value: a.reserveChange,
            },
            { sign: "=", label: "Incurred claims", value: a.incurred },
          ]}
        />
      </div>
      <section className="technicalResult">
        <h3>
          <Calculator />
          {tr("Earnings breakdown")}
        </h3>
        <Waterfall
          lines={[
            { label: "Earned premium", value: a.earned },
            { sign: "−", label: "Incurred claims", value: a.incurred },
            {
              sign: "−",
              label: "Operating costs",
              value: a.costs,
              help: "Reinsurance and investment costs are shown separately below.",
            },
            {
              sign: "=",
              label: "Underwriting result before interest",
              value: a.beforeInterest,
            },
            {
              sign: "+",
              label: "Interest on technical provisions",
              value: a.interest,
              help: "The share of your investment result earned on money held for unearned premium and open claims. It can be negative.",
            },
            {
              sign: "=",
              label: "Underwriting result after interest",
              value: a.interest === undefined ? undefined : a.afterInterest,
            },
            {
              sign: "−",
              label: "Reinsurance costs",
              value: a.reinsurance,
              help: "Reinsurance premiums minus recoveries. A negative amount means you received more than you paid.",
            },
            {
              sign: "=",
              label: "Underwriting result after reinsurance",
              value: a.afterReinsurance,
            },
            {
              sign: "+",
              label:
                a.interest === undefined
                  ? "Investment result"
                  : "Other investment result",
              value: a.otherInvestments,
              help: "After trading and borrowing fees.",
            },
            { sign: "=", label: "Net result", value: a.profit },
          ]}
        />
      </section>
    </>
  );
}
