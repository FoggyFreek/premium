import type { ReactNode } from "react";

// The number is always visible. Only bounded shares get a bar.
export function ShareBar({ share }: { share: number }) {
  if (!Number.isFinite(share)) return null;
  return (
    <span className="shareBar" aria-hidden="true">
      <span style={{ width: Math.min(1, Math.max(0, share)) * 100 + "%" }} />
    </span>
  );
}

type Metric = [label: string, value: ReactNode, share?: number];

export function Metrics({ items }: { items: (Metric | false)[] }) {
  if (!items.some(Boolean)) return null;
  return (
    <dl className="metrics statCards">
      {items.map((item) => {
        if (!item) return null;
        const [label, value, share] = item;
        return (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            {share !== undefined && <ShareBar share={share} />}
          </div>
        );
      })}
    </dl>
  );
}
