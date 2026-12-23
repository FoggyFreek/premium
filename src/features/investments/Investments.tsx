import { MarketDesk } from "./MarketDesk";
import { OfficeNetwork } from "./OfficeNetwork";
import { useGame } from "../../stores/game";
import { money } from "../../lib/format";
import { required, invested } from "../../engine/model";
import { Summary } from "../../components/Summary";

export function Investments() {
  const g = useGame();
  return (
    <>
      <Summary
        items={{
          "Long holdings": money(invested(g)),
          "Market gain YTD": money(g.y.investments),
          "Recommended cash": money(g.p.buffer * required(g)),
        }}
      />
      <MarketDesk />
      <OfficeNetwork g={g} />
    </>
  );
}
