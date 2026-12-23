import { useId, type ReactNode } from "react";
import { decimal } from "../../lib/format";
import { movement } from "../../engine/markets";
import type { Game } from "../../engine/model";
import { translator } from "../../lib/i18n";

const tr = translator("investments");
type Stock = Game["stocks"][number];

function signedNumber(n: number) {
  return (n > 0 ? "+" : "") + decimal(n, 2);
}

export function signed(n: number) {
  return signedNumber(n) + "%";
}

function Sparkline({ stock }: { stock: Stock }) {
  const id = useId();
  const prices = [...stock.history, stock.price];
  const low = Math.min(...prices);
  const range = Math.max(...prices) - low;
  const y = (price: number) => (range ? 37 - (34 * (price - low)) / range : 20);
  const baseline = y(prices[0]);
  const points = prices
    .map((price, i) => `${(i * 112) / (prices.length - 1)},${y(price)}`)
    .join(" ");
  const trace = (
    <>
      <polygon
        points={`${points} 112,${baseline}`}
        fill="currentColor"
        opacity=".2"
      />
      <polyline
        points={points}
        stroke="currentColor"
        fill="none"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </>
  );
  return (
    <svg aria-hidden="true" viewBox="-1 0 114 40">
      <clipPath id={`${id}-gain`}>
        <rect x="-1" width="114" height={baseline} />
      </clipPath>
      <clipPath id={`${id}-loss`}>
        <rect x="-1" y={baseline} width="114" height={40 - baseline} />
      </clipPath>
      <path
        d={`M0 ${baseline} H112`}
        stroke="var(--muted)"
        strokeOpacity=".6"
        strokeDasharray="2 3"
      />
      {range ? (
        <>
          <g className="tickerGain" clipPath={`url(#${id}-gain)`}>
            {trace}
          </g>
          <g className="tickerLoss" clipPath={`url(#${id}-loss)`}>
            {trace}
          </g>
        </>
      ) : (
        trace
      )}
    </svg>
  );
}

export function Trend({
  stock,
  children,
}: {
  stock: Stock;
  children: ReactNode;
}) {
  const change = movement(stock);
  return (
    <div className="trend">
      <div>
        <div className="tickerName">{children}</div>
        <div className="tickerPrice">{tr("€{0}", decimal(stock.price, 2))}</div>
        {change === null ? (
          tr("Awaiting close")
        ) : (
          <div
            className={
              change > 0 ? "tickerGain" : change < 0 ? "tickerLoss" : ""
            }
          >
            {signedNumber(stock.price - stock.history[0])} {signed(change)}
          </div>
        )}
      </div>
      {change !== null && <Sparkline stock={stock} />}
    </div>
  );
}
