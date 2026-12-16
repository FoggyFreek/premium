import { useState, useRef, useLayoutEffect } from "react";
import { Help } from "../../components/Help";
import { money, pct } from "../../lib/format";
import {
  type Game,
  world,
  capital,
  allocationDays,
  lockedDays,
  tradeFee,
  shorts,
  shortValue,
  shortMargin,
  shortWatch,
  shortCap,
  shortSectorCap,
  borrowRate,
  shortStop,
} from "../../engine/model";

export function ShortTicket({
  game: g,
  sector,
  max,
  close,
  submit,
}: {
  game: Game;
  sector: number;
  max: number;
  close: () => void;
  submit: (amount: number) => void;
}) {
  const [useMax, setMax] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  const s = g.stocks[sector],
    position = s.short,
    lot = g.p.investUnit;
  const size = useMax ? max : Math.min(lot, max);
  const watching =
    shorts(g) + size >= (capital(g) - size * tradeFee) * shortWatch - 1e-6;
  return (
    <div ref={ref} className="orderPreview">
      <strong>Short {world.sectors[sector]}</strong>
      <Help label="short limits">
        Legal with public information. Maximum {pct(100 * shortSectorCap)} per
        equity sector and {pct(100 * shortCap)} total. Gains and losses settle
        daily. Cover buys back one lot. Exit closes the entire position. A price
        jump can exceed the automatic cover threshold.
      </Help>
      {position && (
        <p>
          Average entry €{position.entry.toFixed(2)} · Automatic cover at €
          {(position.entry * (1 + shortStop)).toFixed(2)} · Borrowing{" "}
          {money((shortValue(s) * borrowRate) / 365)}/day
        </p>
      )}
      {size >= 0.01 ? (
        <>
          <div className="actions">
            {max > lot && (
              <>
                <button
                  className="secondary"
                  aria-pressed={!useMax}
                  onClick={() => setMax(false)}
                >
                  One lot
                </button>
                <button
                  className="secondary"
                  aria-pressed={useMax}
                  onClick={() => setMax(true)}
                >
                  Max
                </button>
              </>
            )}
            <strong>
              {money(size)} · {money(size * shortMargin)} margin
            </strong>
          </div>
          <p>
            {money(size * tradeFee)} opening fee · {pct(tradeFee * 100)} to
            close · {pct(borrowRate * 100)} yearly borrowing, charged daily
          </p>
          <p>
            Auto-cover on a {pct(100 * shortStop)} rise from average entry or a
            cash shortfall.{" "}
            {g.campaign?.mode === "ranked" &&
              "Voluntary exits lock for " + allocationDays + " days."}
          </p>
          {watching && (
            <p className="watchNotice">
              Shorts at {pct(100 * shortWatch)} of capital or more attract extra
              regulatory scrutiny.
            </p>
          )}
        </>
      ) : (
        <p>
          {lockedDays(g)
            ? "Trading locked. You can still review this position."
            : "No room to increase this short."}
        </p>
      )}
      <div className="actions">
        {size >= 0.01 && (
          <button className="primary" onClick={() => submit(size)}>
            Short {money(size, true)}
          </button>
        )}
        <button className="secondary" onClick={close}>
          {size >= 0.01 ? "Cancel" : "Close"}
        </button>
      </div>
    </div>
  );
}
