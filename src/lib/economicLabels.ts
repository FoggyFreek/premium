import type { economicYear } from "../engine/economy";
import { decimal } from "./format";
import { translator } from "./i18n";

const tr = translator("common");
type Year = ReturnType<typeof economicYear>;

export function rateDecision({ bank }: Year, launch: boolean) {
  const rate = decimal(bank.rate, 2) + "%";
  if (launch) return tr("Opening bank rate · {0}", rate);
  if (!bank.change) return tr("Bank rate held at {0}", rate);
  return tr(
    bank.change > 0
      ? "Bank rate raised from {0} to {1}"
      : "Bank rate cut from {0} to {1}",
    decimal(bank.rate - bank.change, 2) + "%",
    rate,
  );
}

export function shiftPoints(fraction: number) {
  // Quarter-point decisions can land exactly between two display values.
  const value =
    (Math.sign(fraction) * Math.round(Math.abs(fraction) * 10000 + 1e-8)) / 100;
  return tr("{0} pp", (value > 0 ? "+" : "") + decimal(value, 2));
}
