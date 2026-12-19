import { translator } from "../lib/i18n";

const tr = translator("common");
export function Summary({ items }: { items: Record<string, string | number> }) {
  return (
    <section className="summaries">
      {Object.entries(items).map(([label, value]) => (
        <div key={label}>
          <small>{tr(label)}</small>
          <strong>{tr(value)}</strong>
        </div>
      ))}
    </section>
  );
}
