import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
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

type Point = { day: number; x: number; y: number };

function chart(stock: Stock, day: number): Point[] {
  const prices = [...stock.history, stock.price];
  const low = Math.min(...prices);
  const range = Math.max(...prices) - low;
  return prices.map((price, i) => ({
    day: day - prices.length + 1 + i,
    x: (i * 112) / (prices.length - 1),
    y: range ? 37 - (34 * (price - low)) / range : 20,
  }));
}

// Match closes by day. Expired points fold into the left edge while
// today's segment grows from the previous close on the right.
function slide(from: Point[], to: Point[], t: number) {
  const start = from[0].day;
  const end = to[to.length - 1].day;
  return Array.from({ length: end - start + 1 }, (_, i) => {
    const day = start + i;
    const a = from[Math.min(i, from.length - 1)];
    const b = to[Math.max(0, day - to[0].day)];
    return { day, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

function Sparkline({ stock, day }: { stock: Stock; day: number }) {
  const id = useId();
  const target = useMemo(() => chart(stock, day), [stock, day, stock.price]);
  const [line, setLine] = useState(target);
  const displayed = useRef(target);
  useLayoutEffect(() => {
    // Fast ticks can interrupt a slide. Discard points already at the edge.
    const line = displayed.current;
    const first = line.findIndex((point) => point.x >= 0.1);
    const from = line.slice(first - 1);
    from[0] = { ...from[0], x: 0 };
    const last = from[from.length - 1].day;
    function draw(points: Point[]) {
      displayed.current = points;
      setLine(points);
    }
    if (
      day <= last ||
      last < target[0].day ||
      !window.requestAnimationFrame ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      draw(target);
      return;
    }
    const start = window.performance.now();
    let frame = window.requestAnimationFrame(animate);
    function animate(now: number) {
      const t = Math.max(0, (now - start) / 320);
      if (t >= 1) return draw(target);
      draw(slide(from, target, t * t * (3 - 2 * t)));
      frame = window.requestAnimationFrame(animate);
    }
    return () => window.cancelAnimationFrame(frame);
  }, [target, day]);

  const baseline = line[0].y;
  const range = line.some((p) => p.y !== baseline);
  const points = line.map((p) => `${p.x},${p.y}`).join(" ");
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
  day,
  children,
}: {
  stock: Stock;
  day: number;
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
      {change !== null && <Sparkline stock={stock} day={day} />}
    </div>
  );
}
