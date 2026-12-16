import { pct } from "../../lib/format";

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
        <b>{name}</b>
        <small>
          {terms === "none"
            ? "Not offered · you do this yourself"
            : terms === "required"
              ? "Required by the partner"
              : set
                ? "Optional"
                : on
                  ? "Chosen"
                  : "Not chosen"}
        </small>
        {terms !== "none" && <p>{effect}</p>}
        {terms !== "none" && grade && <p className="grade">{grade}</p>}
      </div>
      <div className="fee">
        {terms !== "none" && <span>+{pct(100 * fee)}</span>}
        {terms === "offered" && set ? (
          <input
            type="checkbox"
            aria-label={"Use the partner's " + name.toLowerCase()}
            checked={on}
            onChange={(e) => set(e.target.checked)}
          />
        ) : (
          terms !== "none" && <em>{on ? "Included" : "—"}</em>
        )}
      </div>
    </div>
  );
}
