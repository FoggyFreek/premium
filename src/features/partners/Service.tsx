import { useId, type ReactNode } from "react";
import { Help } from "../../components/Help";
import type { Terms } from "../../engine/partners";
import { decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("partners");

// Keep the last basis point of a negotiated fee visible after signing.
export function partnerRate(fee: number) {
  const points = Math.round(fee * 10000);
  return decimal(points / 100, points % 10 ? 2 : 1) + "%";
}

export function Service({
  name,
  terms,
  fee,
  on,
  set,
  effect,
  help,
  retained,
  grade,
}: {
  name: string;
  terms: Terms;
  fee: number;
  on: boolean;
  set?: (v: boolean) => void;
  effect: ReactNode;
  help: string;
  retained?: string;
  grade?: string;
}) {
  const description = useId();
  const choose = terms === "offered" && set;
  const Fee = choose ? "label" : "span";
  return (
    <div className={"service " + (on ? "on" : "")}>
      <span className="serviceTitle">
        <strong>{tr(name)}</strong>
        {terms !== "none" && <Help label={tr(name)}>{help}</Help>}
      </span>
      <small>
        {tr(
          terms === "none"
            ? "Not offered"
            : terms === "required"
              ? "Required"
              : choose
                ? "Optional"
                : on
                  ? "Chosen"
                  : "Not chosen",
        )}
      </small>
      <Fee className="fee">
        {(on || choose) && (
          <strong id={description + "-rate"}>
            {!on && "+"}
            {partnerRate(fee)}
          </strong>
        )}
        {choose && (
          <input
            type="checkbox"
            aria-label={tr("Use the partner's {0}", tr(name).toLowerCase())}
            aria-describedby={description + "-rate " + description}
            checked={on}
            onChange={(e) => choose(e.target.checked)}
          />
        )}
      </Fee>
      {terms !== "none" && (
        <span className="serviceEffect" id={description}>
          {on || choose ? effect : retained}
          {grade && <span className="grade">{grade}</span>}
        </span>
      )}
    </div>
  );
}
