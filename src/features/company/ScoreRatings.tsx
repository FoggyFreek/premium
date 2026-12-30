import { rankedScore } from "../../config/challenges";
import { translator } from "../../lib/i18n";
import type { Score } from "../../lib/scores";

const tr = translator("company");

export function ScoreRatings({
  ethics,
  reputation,
}: Pick<Score, "ethics" | "reputation">) {
  const total =
    ethics == null || reputation == null
      ? null
      : rankedScore(ethics, reputation);
  return (
    <span className="scoreRatings">
      <small>{tr("Ethics")}</small>
      <span>{ethics == null ? "—" : Math.round(ethics)}</span>
      <small>{tr("Reputation")}</small>
      <span>{reputation == null ? "—" : Math.round(reputation)}</span>
      <strong>
        {total == null ? (
          "—"
        ) : (
          <>
            {total}
            <small>/200</small>
          </>
        )}
      </strong>
    </span>
  );
}
