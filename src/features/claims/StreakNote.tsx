import { Flame } from "lucide-react";
import { caseRates, longestStreak } from "../../engine/interviewImpact";
import { translator } from "../../lib/i18n";

const tr = translator("claims");

export function StreakNote({ streak }: { streak: number }) {
  if (!streak) return null;
  const bonus = Math.round(
    100 * caseRates.streak * Math.min(longestStreak, streak),
  );
  return (
    <p className="caseStreak">
      <Flame size={15} aria-hidden="true" />
      {tr(
        "Streak of {0} well investigated · next bonus +{1} points",
        streak,
        bonus,
      )}
    </p>
  );
}
