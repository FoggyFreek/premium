import { TriangleAlert } from "lucide-react";
import { Screen } from "../../lib/screens";
import { useGame, go } from "../../stores/game";
import { date } from "../../lib/format";
import { dataOutage } from "../../engine/systems";
import { Room } from "./Room";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

// Without the data warehouse there is nothing to show until it is back.
export function DataRoom() {
  const g = useGame(),
    outage = dataOutage(g);
  if (!outage) return <Room />;
  return (
    <Box title={tr("The data room is offline")}>
      <div className="locked">
        <TriangleAlert size={18} className="amber" />
        <p>
          {tr("Reports, alerts and studies paused until around")}{" "}
          {date(outage.end - 1)}
          {tr(". Recording continues.")}
        </p>
        <button
          type="button"
          className="secondary small"
          onClick={() => go(Screen.Research)}
        >
          {tr("Open research & development")}
        </button>
      </div>
    </Box>
  );
}
