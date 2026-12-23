import { translator } from "../lib/i18n";
import { Help } from "./Help";

const tr = translator("common");
export function Summary({
  items,
  help,
}: {
  items: Record<string, string | number>;
  help?: Record<string, string>;
}) {
  return (
    <section className="summaries statCards statTiles">
      {Object.entries(items).map(([label, value]) => (
        <div key={label}>
          <small>
            {tr(label)}
            {help?.[label] && <Help label={tr(label)}>{help[label]}</Help>}
          </small>
          <strong>{tr(value)}</strong>
        </div>
      ))}
    </section>
  );
}
