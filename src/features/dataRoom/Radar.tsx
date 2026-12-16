import { TriangleAlert } from "lucide-react";
import type { Game } from "../../engine/model";
import {
  focusLabel,
  radar,
  type Focus,
  type Month,
} from "../../engine/analytics";
import { Box } from "./Box";

export function Radar({ g, all, open }: { g: Game; all: Month[]; open: (f: Focus) => void }) {
  const list = radar(g, all);
  return (
    <Box title="Trend radar" className="signals radar">
      {list.length ? (
        <ul className="alertList">
          {list.map((x) => (
            <li key={focusLabel(x.focus)}>
              <button type="button" onClick={() => open(x.focus)}>
                <span className="signalTitle">
                  <TriangleAlert size={15} className={x.significant ? "bad" : "amber"} />
                  <b>{focusLabel(x.focus)}</b>
                  <em>
                    {x.ratio.toFixed(2)}× the claims priced in · {x.significant ? "strong signal" : "early signal"}
                  </em>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>No object type or peril runs above its pricing basis.</p>
      )}
      <p className="vizNote">
        Last 6 months · All products · Select a signal to investigate. Early results may be random.
      </p>
    </Box>
  );
}
