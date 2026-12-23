import { useState, useRef, useLayoutEffect } from "react";
import { Help } from "../../components/Help";
import { money, pct, decimal } from "../../lib/format";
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
  shortStop,
} from "../../engine/model";
import { shortBorrowRate } from "../../engine/economy";
import { translator } from "../../lib/i18n";

const tr = translator("investments");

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
  const borrowRate = shortBorrowRate(g);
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
      <strong>
        {tr("Short")} {tr(world.sectors[sector])}
      </strong>
      <Help label={tr("short limits")}>
        {tr("Legal with public information. Maximum")}{" "}
        {pct(100 * shortSectorCap)} {tr("per equity sector and")}{" "}
        {pct(100 * shortCap)}{" "}
        {tr(
          "total. Gains and losses settle daily. Cover buys back one lot. Exit closes the entire position. A price jump can exceed the automatic cover threshold.",
        )}
      </Help>
      {position && (
        <p>
          {tr("Average entry €")}
          {decimal(position.entry, 2)} {tr("· Automatic cover at €")}
          {decimal(position.entry * (1 + shortStop), 2)} {tr("· Borrowing")}{" "}
          {money((shortValue(s) * borrowRate) / 365)}
          {tr("/day")}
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
                  {tr("One lot")}
                </button>
                <button
                  className="secondary"
                  aria-pressed={useMax}
                  onClick={() => setMax(true)}
                >
                  {tr("Max")}
                </button>
              </>
            )}
            <strong>
              {money(size)} · {money(size * shortMargin)} {tr("margin")}
            </strong>
          </div>
          <p>
            {money(size * tradeFee)} {tr("opening fee ·")} {pct(tradeFee * 100)}{" "}
            {tr("to close ·")} {decimal(borrowRate * 100, 2)}%{" "}
            {tr("yearly borrowing, charged daily")}
          </p>
          <p>
            {tr("Auto-cover on a")} {pct(100 * shortStop)}{" "}
            {tr("rise from average entry or a cash shortfall.")}{" "}
            {tr(
              g.campaign?.mode === "ranked" &&
                "Voluntary exits lock for " + allocationDays + " days.",
            )}
          </p>
          {watching && (
            <p className="watchNotice">
              {tr("Shorts at")} {pct(100 * shortWatch)}{" "}
              {tr("of capital or more attract extra regulatory scrutiny.")}
            </p>
          )}
        </>
      ) : (
        <p>
          {tr(
            lockedDays(g)
              ? "Trading locked. You can still review this position."
              : "No room to increase this short.",
          )}
        </p>
      )}
      <div className="actions">
        {size >= 0.01 && (
          <button className="primary" onClick={() => submit(size)}>
            {tr("Short")} {money(size, true)}
          </button>
        )}
        <button className="secondary" onClick={close}>
          {tr(size >= 0.01 ? "Cancel" : "Close")}
        </button>
      </div>
    </div>
  );
}
