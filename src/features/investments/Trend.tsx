import { decimal } from "../../lib/format";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { movement } from "../../engine/markets";
import type { Game } from "../../engine/model";
import { translator } from "../../lib/i18n";

const tr = translator("investments");

export function signed(n: number) {
  return (n > 0 ? "+" : "") + decimal(n, 2) + "%";
}

export function Trend({ stock }: { stock: Game["stocks"][number] }) {
  const change = movement(stock);
  if (change === null)
    return <span className="trend">{tr("Awaiting close")}</span>;
  const prices = [...stock.history, stock.price];
  const low = Math.min(...prices),
    range = Math.max(...prices) - low;
  const points = prices
    .map((p, i) =>
      [
        (i * 54) / (prices.length - 1),
        range ? 20 - (18 * (p - low)) / range : 11,
      ].join(","),
    )
    .join(" ");
  const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
  return (
    <div className={"trend " + (change > 0 ? "good" : change < 0 ? "bad" : "")}>
      <svg aria-hidden="true" width="56" height="24" viewBox="-1 0 56 24">
        <polyline
          points={points}
          stroke="currentColor"
          fill="none"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      <div>
        <Icon size={14} />{" "}
        {tr(change > 0 ? "Up" : change < 0 ? "Down" : "Flat")}
        <br />
        {signed(change)}
      </div>
    </div>
  );
}
