import { X } from "lucide-react";
import { MuteMessage } from "../../components/EventMessages";
import { useMutedMessages } from "../../stores/messages";
import { dispatch, plannedWorkforce } from "../../stores/game";
import { money, date, pct, decimal } from "../../lib/format";
import { type Game, world } from "../../engine/model";
import { annualSalary } from "../../engine/markets";
import { translator } from "../../lib/i18n";

const tr = translator("workforce");

export function Resignations({ g: current }: { g: Game }) {
  const muted = useMutedMessages();
  if (
    current.ending ||
    !current.resignations.length ||
    muted.has("resignation")
  )
    return null;
  const g = plannedWorkforce(current);
  if (!g.resignations.length) return null;
  const days = (n: number) => n + (n === 1 ? " day" : " days");
  return (
    <section
      className="resignations"
      aria-label={tr("Resignations")}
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
                {tr(name)} ·{" "}
                {tr(
                  notices.length === 1
                    ? "Employee resigned"
                    : notices.length + " resignations",
                )}
              </strong>
              {" · "}
              {tr(count ? count + " remaining" : "No staff remaining")}
              <div>
                {tr(notices.length > 1 && "Oldest vacancy · ")}
                {date(day)} ·{" "}
                {tr(day === g.day ? "Today" : days(g.day - day) + " ago")}
                {" · "}
                {tr("Left after")} {tr(days(tenure))}
              </div>
              <div>{tr(notice.reason)}</div>
              <small>
                {tr("Workload")} {pct(workload * 100)}{" "}
                {tr("· Staff satisfaction")} {Math.round(satisfaction)}/100
                {tr(" · HR effectiveness {0}/5", decimal(notice.hrSkill, 1))}
              </small>
            </div>
            <button
              className="primary"
              onClick={() => dispatch({ kind: "staff", team, delta: 1 })}
            >
              {tr("Hire replacement ·")}{" "}
              {money((annualSalary(g, team) * 7) / 365)}
            </button>
            <button
              aria-label={tr("Dismiss resignation for {0}", tr(name))}
              onClick={() =>
                dispatch({ kind: "dismissResignation", team, day })
              }
            >
              <X size={18} />
            </button>
          </div>
        );
      })}
      <MuteMessage kind="resignation" />
    </section>
  );
}
