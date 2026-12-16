import { partnerPlans } from "../../engine/partners";
import { useGame } from "../../stores/game";
import { money, date, pct } from "../../lib/format";
import { Table } from "../../components/Table";

export function PartnerHistory({ id }: { id: number }) {
  const o = useGame().offers[id];
  const reviews = [...o.previousReviews, ...o.reviews].reverse();
  return (
    <details className="box">
      <summary>Review history · {reviews.length}</summary>
      <Table
        head={["Reviewed", "Plan", "Grade", "Combined", "Result", "Decision"]}
      >
        {reviews.map((r) => (
          <tr key={r.day}>
            <td>{date(r.day)}</td>
            <td>{partnerPlans[r.plan].name}</td>
            <td>{r.grade}</td>
            <td>{pct(r.combined)}</td>
            <td>{money(r.result)}</td>
            <td>{r.decision ? partnerPlans[r.decision].name : "—"}</td>
          </tr>
        ))}
      </Table>
    </details>
  );
}
