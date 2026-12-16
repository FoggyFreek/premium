import { useEffect, useRef, useState } from "react";
import { ImpactReview } from "../../components/ImpactReview";
import { useGame } from "../../stores/game";
import {
  available,
  projectById,
  projects,
  systems,
} from "../../engine/systems";
import { Plan } from "./Plan";
import { Results } from "./Results";
import { Lane } from "./Lane";
import { Detail } from "./Detail";

// The draft survives a look at another screen while the clock waits.
let draft = { key: "", ids: [] as string[] };

export function Research() {
  const g = useGame(),
    rd = g.rd,
    key = g.seed + ":" + rd.quarter,
    open = !rd.plan;
  const [ids, setIds] = useState(() => (draft.key === key ? draft.ids : [])),
    // Open on something the player can start now.
    [picked, setPicked] = useState(
      () => (projects.find((x) => available(g, x)) ?? projects[0]).id,
    );
  useEffect(() => {
    if (draft.key !== key) {
      draft = { key, ids: [] };
      setIds([]);
    }
  }, [key]);
  const current =
    draft.key === key ? ids.filter((id) => available(g, projectById(id)!)) : [];
  const chosen = rd.plan?.projects ?? current;
  const research = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = research.current;
    const plan = root?.querySelector(".rdPlan");
    if (!root || !plan || typeof ResizeObserver === "undefined") return;
    // The pinned roadmap grows as projects are added or its controls wrap.
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--plan-height", plan.getBoundingClientRect().height + "px");
    });
    observer.observe(plan, { box: "border-box" });
    return () => observer.disconnect();
  }, []);
  function pick(id: string) {
    setPicked(id);
    // Narrow screens show the details above the graph instead of beside it.
    if (matchMedia("(max-width: 1250px)").matches)
      document.querySelector(".rdDetail")?.scrollIntoView({ block: "nearest" });
  }
  function toggle(id: string) {
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    draft = { key, ids: next };
    setIds(next);
  }
  return (
    <div className="research" ref={research}>
      <Plan g={g} ids={current} toggle={toggle} pick={pick} />
      {rd.last && <Results g={g} pick={pick} />}
      <ImpactReview />
      <div className="rdSplit">
        <div className="rdLanes">
          {systems.map((s, i) => (
            <Lane
              key={s.id}
              g={g}
              i={i}
              chosen={chosen}
              picked={picked}
              pick={pick}
              toggle={open ? toggle : undefined}
            />
          ))}
        </div>
        <Detail
          g={g}
          x={projectById(picked)!}
          ids={current}
          chosen={chosen}
          pick={pick}
          toggle={open ? toggle : undefined}
        />
      </div>
    </div>
  );
}
