import { useState, useRef, useLayoutEffect } from "react";
import { Help } from "../../components/Help";
import { money, pct, decimal, scoreMoney } from "../../lib/format";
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
  shortCoverPrice,
  shortEntry,
  maxShortStopPct,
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
  submit: (amount: number, stopPct: number) => void;
}) {
  const borrowRate = shortBorrowRate(g);
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const s = g.stocks[sector],
    position = s.short,
    lot = g.p.investUnit;
  const [mode, setMode] = useState<"stop" | "lot" | "max">(
    position ? "stop" : "lot",
  );
  const current = position?.stopPct ?? shortStop * 100;
  const [selected, setSelected] = useState(current);
  const size =
    max < 0.01 || mode === "stop"
      ? 0
      : mode === "max"
        ? max
        : Math.min(lot, max);
  const total = shortValue(s) + size;
  const entry = shortEntry(s, size);
  const locked = lockedDays(g);
  const min = Math.max(1, Math.floor(((s.price - entry) * 100) / entry) + 1);
  const stopPct = locked ? current : Math.max(min, selected);
  const trigger = shortCoverPrice(entry, stopPct);
  const loss = (trigger - entry) * (total / s.price);
  const canSubmit =
    trigger > s.price &&
    !locked &&
    (size > 0 || (!!position && stopPct !== current));
  const lock =
    locked || (canSubmit && g.campaign?.mode === "ranked" ? allocationDays : 0);
  const watching =
    shorts(g) + size >= (capital(g) - size * tradeFee) * shortWatch - 1e-6;
  return (
    <dialog
      ref={ref}
      className="dialog shortTicket"
      aria-labelledby="shortTitle"
      onCancel={close}
    >
      <div className="shortHeading">
        <h2 id="shortTitle" tabIndex={-1}>
          {tr("Short")} {tr(world.sectors[sector])}
        </h2>
        <Help label={tr("short limits")}>
          {tr("Legal with public information. Maximum")}{" "}
          {pct(100 * shortSectorCap)} {tr("per equity sector and")}{" "}
          {pct(100 * shortCap)}{" "}
          {tr(
            "total. Gains and losses settle daily. Cover buys back one lot. Exit closes the entire position. A price jump can exceed the automatic cover threshold.",
          )}{" "}
          {tr(
            "A cash shortfall also triggers a buyback. The closing fee applies to the buyback value.",
          )}
        </Help>
        <strong>{scoreMoney(s.price)}</strong>
      </div>
      {max >= 0.01 && (
        <div className="actions">
          {position && (
            <button
              className="secondary"
              aria-pressed={mode === "stop"}
              onClick={() => setMode("stop")}
            >
              {tr("Stop only")}
            </button>
          )}
          {max > lot && (
            <button
              className="secondary"
              aria-pressed={mode === "lot"}
              onClick={() => setMode("lot")}
            >
              {tr("One lot")}
            </button>
          )}
          {position || max > lot ? (
            <button
              className="secondary"
              aria-pressed={mode === "max" || (mode === "lot" && max <= lot)}
              onClick={() => setMode("max")}
            >
              {tr("Max")}
            </button>
          ) : (
            tr("Order size")
          )}
          {size > 0 && <strong>{money(size)}</strong>}
        </div>
      )}
      <div className="shortStop">
        <label htmlFor="coverPrice">
          {tr("Auto-cover")}{" "}
          <strong>
            {scoreMoney(trigger)} (+{stopPct}%)
          </strong>
        </label>
        <input
          id="coverPrice"
          type="range"
          min={min}
          max={maxShortStopPct}
          step={1}
          value={stopPct}
          disabled={!!locked}
          aria-valuetext={scoreMoney(trigger) + " (+" + stopPct + "%)"}
          onChange={(event) => setSelected(event.currentTarget.valueAsNumber)}
        />
        <div>
          {tr("Loss before fees")}{" "}
          <strong className="bad">{money(-loss)}</strong>
        </div>
      </div>
      <dl aria-live="polite">
        {size > 0 && (
          <div>
            <dt>{tr("Opening fee")}</dt>
            <dd>{money(size * tradeFee)}</dd>
          </div>
        )}
        <div>
          <dt>{tr(position && size ? "Extra margin" : "Margin")}</dt>
          <dd>{money((size || total) * shortMargin)}</dd>
        </div>
        {position && (
          <div>
            <dt>{tr(size ? "After order" : "Position")}</dt>
            <dd>{money(total)}</dd>
          </div>
        )}
        <div>
          <dt>{tr("Borrowing / day")}</dt>
          <dd>
            {scoreMoney((total * borrowRate) / 365)}{" "}
            <small>
              {decimal(borrowRate * 100, 2)}% {tr("/yr")}
            </small>
          </dd>
        </div>
        <div>
          <dt>{tr("Closing fee")}</dt>
          <dd>{pct(tradeFee * 100)}</dd>
        </div>
        {position && (
          <div>
            <dt>{tr("Average entry")}</dt>
            <dd>{scoreMoney(entry)}</dd>
          </div>
        )}
        {lock > 0 && (
          <div>
            <dt>{tr("Exit lock")}</dt>
            <dd>{lock === 1 ? tr("1 day") : tr("{0} days", lock)}</dd>
          </div>
        )}
      </dl>
      {max < 0.01 && !locked && <p>{tr("No room to increase")}</p>}
      {watching && (
        <strong className="amber">
          {tr("Regulator watching")} ≥ {pct(100 * shortWatch)}
        </strong>
      )}
      <div className="actions shortActions">
        <button className="secondary" onClick={close}>
          {tr(canSubmit ? "Cancel" : "Close")}
        </button>
        {canSubmit && (
          <button className="primary" onClick={() => submit(size, stopPct)}>
            {size ? tr("Short") + " " + money(size, true) : tr("Save stop")}
          </button>
        )}
      </div>
    </dialog>
  );
}
