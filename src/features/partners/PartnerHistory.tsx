import { partnerPlans } from "../../engine/partners";
import { useGame } from "../../stores/game";
import { money, date, pct } from "../../lib/format";
import { Table } from "../../components/Table";
import { translator } from "../../lib/i18n";

const tr = translator("partners");

export function PartnerHistory({ id }: { id: number }) {
  const o = useGame().offers[id];
  const reviews = [...o.previousReviews, ...o.reviews].reverse();
  return (
    <details className="box">
      <summary>
        {tr("Review history ·")} {reviews.length}
      </summary>
      <Table
        head={["Reviewed", "Plan", "Grade", "Combined", "Result", "Decision"]}
      >
        {reviews.map((r) => (
          <tr key={r.day}>
            <td>{date(r.day)}</td>
            <td>{tr(partnerPlans[r.plan].name)}</td>
            <td>{tr(r.grade)}</td>
            <td>{pct(r.combined)}</td>
            <td>{money(r.result)}</td>
            <td>{tr(r.decision ? partnerPlans[r.decision].name : "—")}</td>
          </tr>
        ))}
      </Table>
    </details>
  );
}
