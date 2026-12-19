import { decimal } from "../../lib/format";
import { TriangleAlert } from "lucide-react";
import type { Game } from "../../engine/model";
import {
  focusLabel,
  radar,
  type Focus,
  type Month,
} from "../../engine/analytics";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function Radar({
  g,
  all,
  open,
}: {
  g: Game;
  all: Month[];
  open: (f: Focus) => void;
}) {
  const list = radar(g, all);
  return (
    <Box title={tr("Trend radar")} className="signals radar">
      {list.length ? (
        <ul className="alertList">
          {list.map((x) => (
            <li key={focusLabel(x.focus)}>
              <button type="button" onClick={() => open(x.focus)}>
                <span className="signalTitle">
                  <TriangleAlert
                    size={15}
                    className={x.significant ? "bad" : "amber"}
                  />
                  <b>{tr(focusLabel(x.focus))}</b>
                  <em>
                    {decimal(x.ratio, 2)}
                    {tr("× the claims priced in ·")}{" "}
                    {tr(x.significant ? "strong signal" : "early signal")}
                  </em>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>{tr("No object type or peril runs above its pricing basis.")}</p>
      )}
      <p className="vizNote">
        {tr(
          "Last 6 months · All products · Select a signal to investigate. Early results may be random.",
        )}
      </p>
    </Box>
  );
}
