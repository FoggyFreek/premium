import { useEffect, useState } from "react";
import { LaunchResearch } from "./LaunchResearch";
import { MarketCycle } from "./MarketCycle";
import { ProductPerformance } from "./ProductPerformance";
import { lineResults } from "../../engine/performance";
import { productFocus, useGame } from "../../stores/game";
import { money, pct, grouped } from "../../lib/format";
import { world } from "../../engine/model";
import { lineIcons } from "../../components/lineIcons";
import { Editor } from "./Editor";
import { translator } from "../../lib/i18n";

const tr = translator("products");

export function Products() {
  const g = useGame(),
    [line, pick] = useState(productFocus.line),
    [viewName, view] = useState("Pricing");
  // A reminder can target another product while this screen is already open.
  useEffect(() => {
    pick(productFocus.line);
    view("Pricing");
  }, [productFocus]);
  const performance = viewName === "Performance & loyalty";
  const rows = lineResults(g);
  const SelectedIcon = lineIcons[line];
  return (
    <>
      <div className="productBar">
        <details className="pickLine">
          <summary>
            <SelectedIcon size={16} />
            {tr(world.lines[line])}
            <span aria-hidden="true">▾</span>
          </summary>
          <div className="box list">
            {world.lines.map((l, i) => {
              const Icon = lineIcons[i],
                x = g.products[i];
              return (
                <button
                  key={l}
                  aria-label={tr(l)}
                  aria-pressed={i === line}
                  onClick={(e) => {
                    pick(i);
                    e.currentTarget.closest("details")!.open = false;
                  }}
                >
                  <Icon size={16} />
                  <span>
                    {tr(l)}
                    {x && (
                      <p className="lineStats">
                        {grouped(rows[i].active)} {tr("active ·")}{" "}
                        {rows[i].combined === null
                          ? "—"
                          : pct(rows[i].combined!)}{" "}
                        {tr("combined")}
                      </p>
                    )}
                  </span>
                  <b>{x ? money(x.base) : "+"}</b>
                </button>
              );
            })}
          </div>
        </details>
        <div
          className="viewSwitch"
          role="group"
          aria-label={tr("Product view")}
        >
          {["Pricing", "Launch research", "Performance & loyalty"].map(
            (label) => (
              <button
                key={label}
                aria-pressed={viewName === label}
                onClick={() => view(label)}
              >
                {tr(label)}
              </button>
            ),
          )}
        </div>
      </div>
      {performance && <ProductPerformance line={line} pick={pick} />}
      {viewName === "Launch research" && (
        <LaunchResearch line={line} pick={pick} edit={() => view("Pricing")} />
      )}
      <div hidden={viewName !== "Pricing"}>
        <MarketCycle line={line} pick={pick} />
        <Editor line={line} key={line} />
      </div>
    </>
  );
}
