import { useEffect, useRef } from "react";
import { Screen } from "../../lib/screens";
import { acknowledgeAudit, go, useGame } from "../../stores/game";
import { Findings } from "../../components/Findings";
import { translator } from "../../lib/i18n";

const tr = translator("audit");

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
      <strong className="bad">{tr("Regulator audit · Time paused")}</strong>
      <h2 id="auditTitle">{tr("Formal warning")}</h2>
      <Findings report={g.audit.reports.at(-1)!} />
      <p>
        {tr(
          "Correct these practices before resuming. If a later audit finds new violations, the regulator will revoke your licence and end the game.",
        )}
      </p>
      <button
        className="primary"
        onClick={() => {
          acknowledgeAudit();
          close();
          go(Screen.Underwriting);
        }}
      >
        {tr("Review underwriting rules")}
      </button>
    </dialog>
  );
}
