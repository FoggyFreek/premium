import { useEffect, useState } from "react";
import { ImpactReview } from "../../components/ImpactReview";
import { dispatch, projectFocus, useGame } from "../../stores/game";
import { systems, validBacklog } from "../../engine/systems";
import { Plan } from "./Plan";
import { Lane } from "./Lane";

export function Research() {
  const g = useGame();
  const [preview, show] = useState<string>();
  useEffect(() => {
    if (projectFocus) pick(projectFocus);
  }, [projectFocus]);
  function pick(id: string) {
    const card = document.getElementById("project-" + id);
    card?.scrollIntoView?.({ block: "center", inline: "nearest" });
    card?.focus({ preventScroll: true });
    show(id);
  }
  function update(ids: string[]) {
    if (!validBacklog(g, ids)) return;
    const added = ids.length > g.rd.backlog.length;
    dispatch({ kind: "backlog", projects: ids });
    if (added)
      requestAnimationFrame(() => {
        const list = document.querySelector(".rdPending");
        if (list) list.scrollTop = list.scrollHeight;
      });
  }
  return (
    <div className="research">
      <Plan g={g} pick={pick} update={update} />
      <div className="rdLanes">
        {systems.map((s, i) => (
          <Lane
            key={s.id}
            g={g}
            i={i}
            preview={preview}
            show={show}
            update={update}
          />
        ))}
      </div>
      <ImpactReview />
    </div>
  );
}
