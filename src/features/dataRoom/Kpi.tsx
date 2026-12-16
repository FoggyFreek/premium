import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function Kpi({ label, value, note, delta, good }: { label: string; value: string; note?: string; delta?: number | null; good?: "up" | "down" }) {
  const better = delta === null || delta === undefined ? null : good === "up" ? delta > 0 : delta < 0;
  return (
    <div className="kpi">
      <small>{label}</small>
      <strong>{value}</strong>
      {delta !== null && delta !== undefined && Number.isFinite(delta) ? (
        <span className={Math.abs(delta) < 0.5 ? "" : better ? "good" : "bad"}>
          {delta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
          {Math.abs(delta).toFixed(1)}% vs prior period
        </span>
      ) : (
        note && <span>{note}</span>
      )}
    </div>
  );
}
