import { useState } from "react";
import { Plus } from "lucide-react";
import { ProductPerformance } from "./ProductPerformance";
import { lineResults } from "../../engine/performance";
import { productFocus, useGame } from "../../stores/game";
import { money, pct } from "../../lib/format";
import { world } from "../../engine/model";
import { lineIcons } from "../../components/lineIcons";
import { Editor } from "./Editor";

export function Products() {
  const g = useGame(),
    [line, pick] = useState(productFocus),
    [performance, view] = useState(false);
  const rows = lineResults(g);
  return (
    <>
      <div className="viewSwitch productViews" role="group" aria-label="Product view">
        <button
          aria-pressed={!performance}
          onClick={() => view(false)}
        >
          Pricing
        </button>
        <button
          aria-pressed={performance}
          onClick={() => view(true)}
        >
          Performance & loyalty
        </button>
      </div>
      {performance && <ProductPerformance line={line} pick={pick} />}
      <div hidden={performance}>
        <div className="split narrow">
          <section className="box list">
            <h3>Product lines</h3>
            {world.lines.map((l, i) => {
              const Icon = lineIcons[i],
                x = g.products[i];
              return (
                <button
                  key={l}
                  aria-pressed={line === i}
                  onClick={() => pick(i)}
                >
                  <Icon size={18} />
                  <span>
                    {l}
                    {x && (
                      <p className="lineStats">
                        {rows[i].active.toLocaleString()} active ·{" "}
                        {rows[i].combined === null
                          ? "No premium yet"
                          : pct(rows[i].combined!) + " combined"}
                      </p>
                    )}
                  </span>
                  {x ? <b>{money(x.base)}</b> : <Plus size={15} />}
                </button>
              );
            })}
          </section>
          <Editor line={line} key={line} />
        </div>
      </div>
    </>
  );
}
