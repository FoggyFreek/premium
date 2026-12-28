import { challenges, rankedChallenge } from "../../config/challenges";
import { grouped, money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("company");

const founder = challenges[0];
export function FounderRules() {
  return tr(
    "Earn premiums every year. Finish with {0}+ active policies and positive cumulative underwriting profit, or {1}+ active policies and cumulative underwriting profit above {2}.",
    grouped(founder.minPolicies),
    grouped(founder.alternative.minPolicies),
    money(founder.alternative.profitAbove),
  );
}

export function RankedGoal({ years }: { years: number }) {
  const challenge = rankedChallenge(years);
  if (challenge.years === 3)
    return (
      <>
        {tr("Active policies")}{" "}
        <b className="targetValue">{grouped(challenge.minPolicies)}+</b>{" "}
        {tr(
          "or {0}+ with underwriting profit above {1}",
          grouped(challenge.alternative.minPolicies),
          money(challenge.alternative.profitAbove, true),
        )}
      </>
    );
  return (
    <>
      {tr("Net profit target")}{" "}
      <b className="targetValue">{money(challenge.target)}</b>
    </>
  );
}
