import { Clock } from "lucide-react";
import {
  canExtend,
  extraTurnFee,
  type Interview,
} from "../../engine/interviews";
import { dispatch } from "../../stores/game";
import { money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("claims");

// A fourth turn is always available at a price, once per file.
export function ExtraTurn({
  file,
  onBuy,
}: {
  file: Interview;
  onBuy?: () => void;
}) {
  if (!canExtend(file)) return null;
  return (
    <button
      className="secondary extraTurn"
      onClick={() => {
        if (dispatch({ kind: "extendClaim", id: file.claim.id })) onBuy?.();
      }}
    >
      <Clock size={15} aria-hidden="true" />
      {tr(
        onBuy ? "Extra turn {0}" : "Buy an extra turn · {0}",
        money(extraTurnFee(file)),
      )}
    </button>
  );
}
