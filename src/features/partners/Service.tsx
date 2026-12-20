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
  grade,
}: {
  name: string;
  terms: string;
  fee: number;
  on: boolean;
  set?: (v: boolean) => void;
  effect: string;
  grade?: string;
}) {
  return (
    <div className={"service " + (on ? "on" : "")}>
      <div>
        <b>{tr(name)}</b>
        <small>
          {tr(
            terms === "none"
              ? "Not offered · you do this yourself"
              : terms === "required"
                ? "Required by the partner"
                : set
                  ? "Optional"
                  : on
                    ? "Chosen"
                    : "Not chosen",
          )}
        </small>
        {terms !== "none" && <p>{effect}</p>}
        {terms !== "none" && grade && <p className="grade">{grade}</p>}
      </div>
      <div className="fee">
        {terms !== "none" && <span>+{partnerRate(fee)}</span>}
        {terms === "offered" && set ? (
          <input
            type="checkbox"
            aria-label={tr("Use the partner's {0}", tr(name).toLowerCase())}
            checked={on}
            onChange={(e) => set(e.target.checked)}
          />
        ) : (
          terms !== "none" && <em>{tr(on ? "Included" : "—")}</em>
        )}
      </div>
    </div>
  );
}
