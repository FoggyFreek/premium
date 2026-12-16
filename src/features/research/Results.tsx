import { Check, CircleX } from "lucide-react";
import type { Game } from "../../engine/model";
import { isSprint, quarterLabel } from "../../engine/systems";
import { name, percent } from "./labels";

export function Results({ g, pick }: { g: Game; pick: (id: string) => void }) {
  const last = g.rd.last!;
  if (!last.results.length && last.paid < 1) return null;
  return (
    <section
      className="rdResults"
      aria-label={"Results " + quarterLabel(last.quarter)}
    >
      <b>Results {quarterLabel(last.quarter)}</b>
      {last.results.map((r) => (
        <button
          key={r.id}
          type="button"
          disabled={isSprint(r.id)}
          onClick={() => pick(r.id)}
        >
          {r.ok ? (
            <Check size={15} className="good" />
          ) : (
            <CircleX size={15} className="bad" />
          )}
          {name(r.id)} {r.ok ? "delivered" : "failed"}{" "}
          <em>at {percent(r.chance)}</em>
        </button>
      ))}
      {last.paid >= 1 && (
        <span>Maintenance removed {Math.round(last.paid)} debt</span>
      )}
    </section>
  );
}
