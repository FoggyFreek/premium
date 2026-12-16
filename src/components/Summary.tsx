export function Summary({ items }: { items: Record<string, string | number> }) {
  return (
    <section className="summaries">
      {Object.entries(items).map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </section>
  );
}
