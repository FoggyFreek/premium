import { ArrowUpRight } from "lucide-react";
import { Screen } from "../../lib/screens";
import {
  partnerPolicies,
  blank as preventionFocus,
} from "../../engine/analytics";
import { world } from "../../engine/model";
import { partnerResults } from "../../engine/partners";
import { suggest } from "../../engine/recommendations";
import { useGame, go, openPrevention } from "../../stores/game";
import { money, pct, grouped } from "../../lib/format";

import { Summary } from "../../components/Summary";
import { translator } from "../../lib/i18n";

const tr = translator("partners");

export function PartnerLive({ id }: { id: number }) {
  const g = useGame(),
    r = partnerResults(g)[id],
    open = g.partnerQueue.filter((q) => q.partner === id).length;
  return (
    <>
      <Summary
        items={{
          "Policies in force": grouped(Math.round(partnerPolicies(g, id))),
          "Earned premium": money(r.earned),
          Claims: grouped(Math.round(r.claims)),
          "Loss ratio": r.loss === null ? "—" : pct(r.loss),
        }}
      />
      <Summary
        items={{
          "New / lapsed": Math.round(r.added) + " / " + Math.round(r.lapsed),
          Commission: money(r.commission),
          Campaigns: money(r.prevention),
          "Combined ratio": r.combined === null ? "—" : pct(r.combined),
          "Book result": money(r.result),
          "Open with partner": open,
        }}
      />
      <div className="actions">
        <button
          className="secondary"
          onClick={() =>
            openPrevention(
              suggest(
                g,
                {
                  ...preventionFocus(g.offers[id].line),
                  partner: id + 1,
                  area: g.offers[id].sale?.area ?? world.partners[id].area,
                  segment: world.partners[id].segment,
                },
                "loss",
              )!,
            )
          }
        >
          {tr("Create campaign")}
        </button>
        <button className="secondary" onClick={() => go(Screen.DataRoom)}>
          {tr("Data room · Split by source book")} <ArrowUpRight size={14} />
        </button>
      </div>
    </>
  );
}
