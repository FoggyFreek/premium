import { TriangleAlert } from "lucide-react";
import { Screen } from "../../lib/screens";
import { useGame, go } from "../../stores/game";
import { date } from "../../lib/format";
import { dataDown, outageOf, WAREHOUSE } from "../../engine/systems";
import { Room } from "./Room";
import { Box } from "./Box";

// Without the data warehouse there is nothing to show until it is back.
export function DataRoom() {
  const g = useGame(),
    outage = outageOf(g, WAREHOUSE);
  if (!dataDown(g) || !outage) return <Room />;
  return (
    <Box title="The data room is offline">
      <div className="locked">
        <TriangleAlert size={18} className="amber" />
        <p>
          Reports, alerts and studies paused until around {date(outage.end - 1)}. Recording continues.
        </p>
        <button type="button" className="secondary small" onClick={() => go(Screen.Research)}>
          Open research & development
        </button>
      </div>
    </Box>
  );
}
