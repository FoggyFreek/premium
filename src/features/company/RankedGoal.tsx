import { rankedChallenge } from "../../config/challenges";
import { grouped, money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("company");

export function RankedGoal({ years }: { years: number }) {
  const { target, minPolicies } = rankedChallenge(years);
  return (
    <>
      {target === null ? tr("Minimum policies") : tr("Net profit target")}{" "}
      <b className="targetValue">
        {target === null ? grouped(minPolicies) : money(target)}
      </b>
    </>
  );
}
