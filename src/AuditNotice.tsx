import { Screen } from "./screens";
import { useEffect, useRef } from "react";
import { evidenceLabels, type AuditReport } from "./engine/audit";
import { acknowledgeAudit, money, date, go, useGame } from "./store";

export function Findings({ report }: { report: AuditReport }) {
  const keys = Object.keys(evidenceLabels) as (keyof typeof evidenceLabels)[];
  return (
    <div className="auditFindings">
      <strong>
        {date(report.from)} – {date(report.day)}
      </strong>
      {report.final && (
        <p>Final review · {report.final.insiderDays} insider access days across the campaign · {money(report.final.fine)} fine</p>
      )}
      {report.outcome === "Clear" && <p>No new violations found.</p>}
      {keys.map(
        (key) =>
          report.evidence[key] > 0 && (
            <div key={key}>
              <span>{evidenceLabels[key]}</span>
              <b>{report.evidence[key].toLocaleString()}</b>
            </div>
          ),
      )}
    </div>
  );
}

export function AuditNotice({ close }: { close: () => void }) {
  const g = useGame();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className="dialog auditNotice"
      ref={dialog}
      aria-labelledby="auditTitle"
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") event.preventDefault();
      }}
    >
      <strong className="bad">Regulator audit · Time paused</strong>
      <h2 id="auditTitle">Formal warning</h2>
      <Findings report={g.audit.reports.at(-1)!} />
      <p>
        Correct these practices before resuming. If a later audit finds new
        violations, the regulator will revoke your licence and end the game.
      </p>
      <button
        className="primary"
        onClick={() => {
          acknowledgeAudit();
          close();
          go(Screen.Underwriting);
        }}
      >
        Review underwriting rules
      </button>
    </dialog>
  );
}
