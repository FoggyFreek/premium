import { currencyLocale, numberLocale, translator } from "./i18n";
import { world } from "../engine/model";

const tr = translator("common");

export const money = (n: number, compact = false) =>
  new Intl.NumberFormat(currencyLocale(), {
    style: "currency",
    currency: "EUR",
    // Engines disagree on the compact default: €100K or €100.00K.
    minimumFractionDigits: 0,
    maximumFractionDigits: compact ? 2 : 0,
    notation: compact ? "compact" : "standard",
  }).format(n);
export function abbreviatedMoney(amount: number) {
  if (Math.abs(amount) < 1_000) return money(amount);
  const millions = Math.abs(amount) >= 1_000_000;
  const value = (amount / (millions ? 1_000_000 : 1_000)).toLocaleString(
    currencyLocale(),
    {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    },
  );
  return millions ? tr("{0} million", value) : tr("{0}K", value);
}
// Three significant digits without a unit, for dense tables that name it in a heading.
export const short = (n: number) =>
  new Intl.NumberFormat(numberLocale(), {
    maximumSignificantDigits: 3,
    notation: "compact",
  }).format(n);
export const pct = (n: number) => decimal(n, 1) + "%";
// A near miss must not round up to a ranked threshold.
export function goalPercent(value: number | null, threshold: number) {
  if (value === null) return "—";
  const precision = threshold < 1 ? 3 : 2;
  const shown = decimal(value, precision);
  return (
    (value < threshold && shown === decimal(threshold, precision) ? "< " : "") +
    shown +
    "%"
  );
}
export function decimal(n: number, precision: number) {
  return n.toLocaleString(numberLocale(), {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
    useGrouping: false,
  });
}
export const calendarYear = (day: number) => 2025 + Math.floor(day / 365);
export function date(day: number) {
  const d = new Date(Date.UTC(2025, 0, (day % 365) + 1));
  return (
    d.toLocaleDateString(numberLocale(), {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }) +
    " " +
    calendarYear(day)
  );
}
export const city = (id: number) => world.cities[id].name;

export const scoreMoney = (n: number) =>
  n.toLocaleString(currencyLocale(), { style: "currency", currency: "EUR" });
// Thousands separators, with and without rounding to a whole number.
export const grouped = (n: number) => n.toLocaleString(numberLocale());
export const rounded = (n: number) => grouped(Math.round(n));
