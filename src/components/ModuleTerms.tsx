import type { Product } from "../engine/model";
import { catalogue } from "../engine/coverage";
import { money } from "../lib/format";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function ModuleTerms({ x, line }: { x: Product; line: number }) {
  if (!x.modules) return null;
  return (
    <div>
      {x.modules.map((m) => (
        <p key={m.id}>
          {tr(catalogue[line].find((s) => s.id === m.id)?.name)} ·{" "}
          {tr(
            m.mode === "included"
              ? "Included"
              : "Optional +" + money(m.price) + "/yr",
          )}{" "}
          {tr("· Limit")} {money(m.limit)}
        </p>
      ))}
      {!!x.declined?.length && (
        <p>
          {tr("Declined ·")}{" "}
          {x.declined
            .map((id) => tr(catalogue[line].find((s) => s.id === id)?.name))
            .join(", ")}
        </p>
      )}
      <p>
        {tr("Outside cover ·")}{" "}
        {catalogue[line]
          .slice(0, 3)
          .filter((s) => !x.modules!.some((m) => m.id === s.id))
          .map((s) => tr(s.name))
          .join(", ") || tr("No omitted main perils")}
      </p>
    </div>
  );
}
