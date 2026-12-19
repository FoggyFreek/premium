import { decimal } from "../../lib/format";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function Kpi({
  label,
  value,
  note,
  delta,
  good,
}: {
  label: string;
  value: string;
  note?: string;
  delta?: number | null;
  good?: "up" | "down";
}) {
  const better =
    delta === null || delta === undefined
      ? null
      : good === "up"
        ? delta > 0
        : delta < 0;
  return (
    <div className="kpi">
      <small>{label}</small>
      <strong>{value}</strong>
      {delta !== null && delta !== undefined && Number.isFinite(delta) ? (
        <span className={Math.abs(delta) < 0.5 ? "" : better ? "good" : "bad"}>
          {delta >= 0 ? (
            <ArrowUpRight size={13} />
          ) : (
            <ArrowDownRight size={13} />
          )}
          {decimal(Math.abs(delta), 1)}
          {tr("% vs prior period")}
        </span>
      ) : (
        note && <span>{tr(note)}</span>
      )}
    </div>
  );
}
