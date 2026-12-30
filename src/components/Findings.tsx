import { Metrics } from "./Metrics";
import { auditFine, evidenceLabels, type AuditReport } from "../engine/audit";
import { money, date, grouped } from "../lib/format";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function Findings({
  report,
  through = report.day,
}: {
  report: AuditReport;
  through?: number;
}) {
  const keys = Object.keys(evidenceLabels) as (keyof typeof evidenceLabels)[];
  return (
    <div className="auditFindings">
      <strong>
        {date(report.from)} – {date(through)}
      </strong>
      {(report.final || report.penalty) && (
        <Metrics
          items={[
            !!report.final && [
              tr("Insider access days"),
              report.final.insiderDays,
            ],
            [tr("Fine"), money(auditFine(report))],
          ]}
        />
      )}
      {report.outcome === "Clear" && <p>{tr("No new violations found.")}</p>}
      {keys.map(
        (key) =>
          report.evidence[key] > 0 && (
            <div key={key}>
              <span>{tr(evidenceLabels[key])}</span>
              <b>{grouped(report.evidence[key])}</b>
            </div>
          ),
      )}
    </div>
  );
}
