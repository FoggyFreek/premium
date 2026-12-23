import type { ReactNode } from "react";
import { economicYear } from "../engine/economy";
import { decimal } from "../lib/format";
import { rateDecision } from "../lib/economicLabels";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function Inflation({
  seed,
  period,
  compact = false,
  children,
}: {
  seed: number;
  period: number;
  compact?: boolean;
  children: ReactNode;
}) {
  const year = economicYear(seed, period);
  return (
    <div className="renewalInflation">
      <strong>
        {tr(
          compact
            ? "Inflation {0} · {1}%"
            : "Inflation in {0} · {1}% year on year",
          2025 + period,
          decimal(year.inflation, 2),
        )}
      </strong>
      <span>{tr("{0}% since launch", decimal((year.index - 1) * 100, 1))}</span>
      {period > 0 && (
        <div className="economyClimate">
          <b>{tr("{0} since {1}", tr(year.climate), 2025 + year.since)}</b>
          {" · "}
          {rateDecision(year, false)}
          {!compact && (
            <>
              {" · "}
              {year.sensitivity > 1
                ? tr("Customers are more sensitive to price differences.")
                : year.sensitivity < 1
                  ? tr("Customers are less sensitive to price differences.")
                  : tr("Customers show typical price sensitivity.")}
            </>
          )}
        </div>
      )}
      {children && <div>{children}</div>}
    </div>
  );
}
