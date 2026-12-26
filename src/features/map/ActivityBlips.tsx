import { useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCw } from "lucide-react";
import { lineIcons } from "../../components/lineIcons";
import { watchActivity, type Activity } from "../../engine/activity";
import { world, type Game } from "../../engine/model";
import type { Site } from "../../engine/republic";
import { rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { speed } from "../../stores/game";

const tr = translator("map");
const labels = {
  new: "New policies",
  claim: "Claims",
  renewal: "Renewals",
  lapse: "Customers leaving",
};

function Indicator({ kind }: { kind: Activity["kind"] }) {
  const Icon = { new: Plus, renewal: RotateCw, lapse: Minus, claim: null }[
    kind
  ];
  return (
    <span className="activitySign" aria-hidden="true">
      {Icon ? <Icon size="0.8em" /> : "!"}
    </span>
  );
}

export function ActivityKey() {
  return (
    <div className="activityKey">
      <strong>{tr("Live activity")}</strong>
      {(Object.keys(labels) as Activity["kind"][]).map((kind) => (
        <span key={kind} data-activity={kind}>
          <Indicator kind={kind} />
          {tr(labels[kind])}
        </span>
      ))}
      <div className="ringNote">
        {tr("Larger icons mean more policies or claims.")}
      </div>
    </div>
  );
}

type Batch = {
  id: number;
  duration: number;
  rows: { site: number; items: Activity[] }[];
};

export function ActivityBlips({ g, sites }: { g: Game; sites: Site[] }) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const flush = useRef<() => void>(null);
  useLayoutEffect(() => {
    const watch = watchActivity(g);
    const timers = new Set<number>();
    let next = 0,
      cooldown = 0;

    // Let each row clear the pin before launching another, even if several
    // game days arrive together. Matching items still waiting are combined.
    function show() {
      if (cooldown) return;
      const rows = watch.take(3);
      if (!rows.length) return;
      const duration = speed >= 4 ? 1000 : speed === 2 ? 1350 : 1750;
      const batch = { id: next++, duration, rows };
      setBatches((active) => [...active, batch]);
      cooldown = window.setTimeout(() => {
        cooldown = 0;
        show();
      }, duration * 0.4);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setBatches((active) => active.filter((b) => b !== batch));
      }, duration);
      timers.add(timer);
    }

    flush.current = show;
    return () => {
      watch.disconnect();
      window.clearTimeout(cooldown);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [g]);

  // Country rerenders after each store update, including decisions between days.
  useLayoutEffect(() => flush.current?.());

  return batches.flatMap(({ id, duration, rows }) =>
    rows.map(({ site, items }) => {
      const { x, y, name } = sites[site];
      return (
        <div
          key={`${id}/${site}`}
          className="activityRow"
          style={{
            translate: `calc(${x}px * var(--s)) calc(${y}px * var(--s))`,
            animationDuration: duration + "ms",
          }}
        >
          {items.map(({ kind, line, count }) => {
            const Product = lineIcons[line];
            const size = Math.min(20, 12 + 1.25 * Math.log2(count));
            return (
              <span
                key={kind + line}
                className="activityBlip"
                data-activity={kind}
                role="img"
                aria-label={`${name} · ${tr(world.lines[line])} · ${tr(labels[kind])} · ${rounded(count)}`}
                style={{ fontSize: `calc(${size} * var(--map-unit))` }}
              >
                <Indicator kind={kind} />
                <Product size="1.2em" />
                {rounded(count)}
              </span>
            );
          })}
        </div>
      );
    }),
  );
}
