import { world } from "../engine/model";

export const money = (n: number, compact = false) =>
  new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: compact ? 2 : 0,
    notation: compact ? "compact" : "standard",
  }).format(n);
export const pct = (n: number) => n.toFixed(1) + "%";
export const calendarYear = (day: number) => 2025 + Math.floor(day / 365);
export function date(day: number) {
  const d = new Date(Date.UTC(2025, 0, (day % 365) + 1));
  return (
    d.toLocaleDateString("en-GB", {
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
  n.toLocaleString("en-IE", { style: "currency", currency: "EUR" });
// Thousands separators, with and without rounding to a whole number.
export const grouped = (n: number) => n.toLocaleString("en-GB");
export const rounded = (n: number) => grouped(Math.round(n));
