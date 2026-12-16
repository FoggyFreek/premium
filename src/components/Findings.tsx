import { evidenceLabels, type AuditReport } from "../engine/audit";
import { money, date } from "../lib/format";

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
