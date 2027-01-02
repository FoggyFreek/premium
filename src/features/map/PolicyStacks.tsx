import type { CSSProperties } from "react";
import { Help } from "../../components/Help";
import type { Site } from "../../engine/republic";
import { rounded, short } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { PolicyFilter } from "./PolicyMix";
import type { Comparison } from "./settlementBars";

const tr = translator("map");

export function PolicyKey({
  comparison,
  line,
  setLine,
}: {
  comparison: Comparison;
  line: number;
  setLine?: (line: number) => void;
}) {
  return (
    <div className="policyComparisonKey">
      <div>
        {tr("Active policies")}
        <Help label={tr("Competitors’ policies")}>
          {tr(
            "Competitor totals are estimates from insured households in the current sample. Your totals count issued policies. All bars use the same square-root scale to keep smaller books visible.",
          )}
        </Help>
      </div>
      {comparison.groups.map(({ owner, name, counts }) => (
        <div key={owner} data-owner={owner}>
          <span className="policySwatch" />
          {tr(name)}
          <strong>
            {owner > 0 && "≈ "}
            {rounded(counts.reduce((sum, n) => sum + n, 0))}
          </strong>
        </div>
      ))}
      {setLine && <PolicyFilter line={line} setLine={setLine} />}
    </div>
  );
}

// Separate buttons keep each carrier accessible without nesting interactive
// controls in the settlement button or moving its geographic anchor.
export function PolicyStacks({
  site,
  comparison,
  active,
  inspect,
  clear,
}: {
  site: Site;
  comparison: Comparison;
  active: number | null;
  inspect: (button: HTMLButtonElement, site: number, owner: number) => void;
  clear: () => void;
}) {
  return (
    <div
      className={"policyStacks " + site.kind}
      data-site={site.id}
      style={{
        translate: `calc(${site.x}px * var(--s)) calc(${site.y}px * var(--s))`,
      }}
    >
      {comparison.groups.map(({ owner, name, counts }) => {
        const n = counts[site.id];
        if (!n) return null;
        const height = Math.max(4, 54 * Math.sqrt(n / comparison.max));
        const show = (button: HTMLButtonElement) =>
          inspect(button, site.id, owner);
        return (
          <button
            type="button"
            className="policyStack"
            key={owner}
            data-owner={owner}
            style={{ "--bar-height": height + "px" } as CSSProperties}
            aria-label={tr(
              owner ? "{0}, {1}, {2} estimated policies" : "{0}, {1}, {2}",
              site.name,
              tr(name),
              rounded(n),
            )}
            aria-describedby={active === owner ? "site-tip" : undefined}
            onPointerEnter={(e) => {
              if (!e.buttons && e.pointerType !== "touch")
                show(e.currentTarget);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "touch") clear();
            }}
            onFocus={(e) => show(e.currentTarget)}
            onClick={(e) => show(e.currentTarget)}
            onBlur={clear}
            onKeyDown={(e) => {
              if (e.key === "Escape") clear();
            }}
          >
            <b className="policyCount">{short(n)}</b>
            <b className="policyBar" />
          </button>
        );
      })}
    </div>
  );
}
