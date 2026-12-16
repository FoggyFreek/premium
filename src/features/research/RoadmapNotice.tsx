import { Hammer } from "lucide-react";
import { Screen } from "../../lib/screens";
import { ImpactHeadline } from "../../components/ImpactReview";
import { useGame, dispatch, go } from "../../stores/game";
import { ictTeam, quarterLabel } from "../../engine/systems";

// Shown on every other screen while the clock waits.
export function RoadmapNotice({ low }: { low: boolean }) {
  const g = useGame(),
    staffed = g.teams[ictTeam].count > 0,
    results = g.rd.last?.results ?? [];
  return (
    <div className={"rdNotice" + (low ? " low" : "")} role="status">
      <Hammer size={18} />
      <span>
        <b>Time is paused. Choose the {quarterLabel(g.rd.quarter)} roadmap.</b>
        {results.length
          ? results.filter((r) => r.ok).length +
            " of " +
            results.length +
            " projects delivered last quarter."
          : staffed
            ? "Decide what your developers work on."
            : "You have no developers, so technical debt is growing."}
        {g.impact.history[0] && <ImpactHeadline review={g.impact.history[0]} />}
      </span>
      <button className="primary small" onClick={() => go(Screen.Research)}>
        Open roadmap
      </button>
      <button
        className="secondary small"
        onClick={() => dispatch({ kind: "roadmap", projects: [] })}
      >
        {staffed ? "Maintenance only" : "Skip this quarter"}
      </button>
    </div>
  );
}
