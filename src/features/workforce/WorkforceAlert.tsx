import { useEffect, useRef } from "react";
import { BellRing, Scale } from "lucide-react";
import { world } from "../../engine/model";
import { consultantTeam } from "../../engine/markets";
import { pct } from "../../lib/format";
import { translator } from "../../lib/i18n";
import {
  dismissWorkforceAlert,
  juristAdviceDue,
  rule,
  sickLeaveTeams,
  workloadTeams,
  useGame,
} from "../../stores/game";

const tr = translator("workforce");

export function WorkforceAlert() {
  const g = useGame();
  const teams = new Set([...workloadTeams, ...sickLeaveTeams]);
  const workload = tr("High workload for 2 consecutive weeks");
  const sickLeave = tr("Sick leave above 10%");
  const both = workloadTeams.length > 0 && sickLeaveTeams.length > 0;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  if (juristAdviceDue) {
    function choose(mode: 1 | 2) {
      rule("legal", mode);
      dismissWorkforceAlert();
    }
    return (
      <dialog
        ref={dialog}
        className="dialog"
        aria-labelledby="juristTitle"
        aria-describedby="juristAdvice juristOptions"
        onCancel={() => dismissWorkforceAlert()}
      >
        <h2 id="juristTitle">
          <Scale size={20} aria-hidden /> {tr("Your first jurist")}
        </h2>
        <p id="juristAdvice">
          {tr(
            "Legal handling is still outsourced. Switch to Hybrid or In-house so your jurist can assess liability.",
          )}
        </p>
        <p id="juristOptions">
          {tr(
            "Hybrid sends excess cases to external jurists. In-house keeps them in the queue.",
          )}
        </p>
        <div className="actions">
          <button className="primary" onClick={() => choose(1)}>
            {tr("Hybrid")}
          </button>
          <button className="secondary" onClick={() => choose(2)}>
            {tr("In-house")}
          </button>
          <button className="secondary" onClick={() => dismissWorkforceAlert()}>
            {tr("Keep outsourcing")}
          </button>
        </div>
      </dialog>
    );
  }
  return (
    <dialog
      ref={dialog}
      className="dialog"
      role="alertdialog"
      aria-labelledby="workforceAlertTitle"
      onCancel={() => dismissWorkforceAlert()}
    >
      <h2 id="workforceAlertTitle">
        <BellRing size={20} aria-hidden />{" "}
        {both
          ? tr("Workforce alerts")
          : workloadTeams.length
            ? workload
            : sickLeave}
      </h2>
      {[...teams].map((i) => (
        <p key={i}>
          <strong>
            {i === consultantTeam ? tr("Investment team") : tr(world.teams[i])}
          </strong>
          <br />
          <span className={workloadTeams.includes(i) ? "bad" : ""}>
            {both && workloadTeams.includes(i) ? workload : tr("Workload")}{" "}
            {pct(100 * g.teams[i].load)}
          </span>
          {sickLeaveTeams.includes(i) && (
            <>
              {" "}
              ·{" "}
              <span className="bad">
                {tr("Sick leave")} {pct(100 * g.teams[i].sick)}
              </span>
            </>
          )}
        </p>
      ))}
      <p>{tr("Hire staff or reduce the workload to help the team recover.")}</p>
      <div className="actions">
        <button className="primary" onClick={() => dismissWorkforceAlert(true)}>
          {tr("Review workforce")}
        </button>
        <button className="secondary" onClick={() => dismissWorkforceAlert()}>
          {tr("Continue")}
        </button>
      </div>
    </dialog>
  );
}
