import { currencyLocale, numberLocale } from "./i18n";
import { world } from "../engine/model";

export const money = (n: number, compact = false) =>
  new Intl.NumberFormat(currencyLocale(), {
    style: "currency",
    currency: "EUR",
    // Engines disagree on the compact default: €100K or €100.00K.
    minimumFractionDigits: 0,
    maximumFractionDigits: compact ? 2 : 0,
    notation: compact ? "compact" : "standard",
  }).format(n);
// Three significant digits without a unit, for dense tables that name it in a heading.
export const short = (n: number) =>
  new Intl.NumberFormat(numberLocale(), {
    maximumSignificantDigits: 3,
    notation: "compact",
  }).format(n);
export const pct = (n: number) => decimal(n, 1) + "%";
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
