import { X } from "lucide-react";
import { dispatch } from "../../stores/game";
import { money, date, pct } from "../../lib/format";
import { type Game, world } from "../../engine/model";
import { salary } from "../../engine/markets";

export function Resignations({ g }: { g: Game }) {
  if (g.ending || !g.resignations.length) return null;
  const days = (n: number) => n + (n === 1 ? " day" : " days");
  return (
    <section
      className="resignations"
      aria-label="Resignations"
      aria-live="polite"
    >
      {g.teams.map(({ count }, team) => {
        const notices = g.resignations.filter((n) => n.team === team);
        const notice = notices[0];
        if (!notice) return null;
        const { day, tenure, workload, satisfaction } = notice;
        const name = world.teams[team];
        return (
          <div className="departure" key={team} data-empty={!count}>
            <div>
              <strong>
                {name} ·{" "}
                {notices.length === 1
                  ? "Employee resigned"
                  : notices.length + " resignations"}
              </strong>
              {" · "}
              {count ? count + " remaining" : "No staff remaining"}
              <div>
                {notices.length > 1 && "Oldest vacancy · "}
                {date(day)} ·{" "}
                {day === g.day ? "Today" : days(g.day - day) + " ago"}
                {" · "}
                {tenure === null
                  ? "Tenure unknown"
                  : "Left after " + days(tenure)}
              </div>
              <div>{notice.reason ?? "Reason unknown"}</div>
              <small>
                Workload {pct(workload * 100)} · Staff satisfaction{" "}
                {Math.round(satisfaction)}/100
                {notice.hrSkill !== undefined &&
                  " · HR effectiveness " + notice.hrSkill.toFixed(1) + "/5"}
              </small>
            </div>
            <button
              className="primary"
              onClick={() => dispatch({ kind: "staff", team, delta: 1 })}
            >
              Hire replacement · {money((salary(g.p, team) * 7) / 365)}
            </button>
            <button
              aria-label={"Dismiss resignation for " + name}
              onClick={() =>
                dispatch({ kind: "dismissResignation", team, day })
              }
            >
              <X size={18} />
            </button>
          </div>
        );
      })}
    </section>
  );
}
