import { rankedChallenge } from "../../config/challenges";
import { defaults } from "../../engine/model";
import { decimal, grouped } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("company");

function policyTarget(minShare: number) {
  return grouped(Math.ceil((defaults.population * minShare) / 100));
}

export function RankedRules({ years }: { years: number }) {
  return tr(
    "Earn premiums every year. Finish with a COR below 100% over the full term and at least {0} active policies.",
    policyTarget(rankedChallenge(years).minShare),
  );
}

export function RankedGoal({ years }: { years: number }) {
  const { minShare, subtitle } = rankedChallenge(years);
  return (
    <>
      <b className="targetValue">{tr(subtitle)}</b>{" "}
      <span className="goalProfit">
        {tr("Profitable over {0} years (COR < 100%)", grouped(years))}
      </span>
      <br />
      {tr("Final market share")} ≥ {decimal(minShare, minShare < 1 ? 3 : 1)}%
      <br />
      {tr("{0} active policies", policyTarget(minShare))}
    </>
  );
}
