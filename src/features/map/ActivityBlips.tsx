import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Minus, Plus, RotateCw } from "lucide-react";
import { lineIcons } from "../../components/lineIcons";
import {
  activityKinds,
  activityWindowDays,
  provinceActivity,
  watchActivity,
  type Activity,
} from "../../engine/activity";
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
      {activityKinds.map((kind) => (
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

export function ProvinceTotals({ g }: { g: Game }) {
  const period = tr("Last {0} days", rounded(activityWindowDays));
  return provinceActivity(g).map((counts, area) => {
    const province = world.cities[area];
    const name = tr(province.label);
    return (
      <div
        key={area}
        className="provinceTotals"
        data-province={province.name}
        role="group"
        aria-label={`${name} · ${period}`}
      >
        <strong>{name}</strong>
        {activityKinds.map((kind) => (
          <span key={kind} data-activity={kind}>
            <Indicator kind={kind} />
            <span className="activityLabel">{tr(labels[kind])} </span>
            {rounded(counts[kind])}
          </span>
        ))}
        <small>{period}</small>
      </div>
    );
  });
}

type Batch = {
  id: number;
  duration: number;
  rows: { site: number; items: Activity[] }[];
};

function signalArrival(
  flight: HTMLElement,
  area: number,
  kind: Activity["kind"],
) {
  const sign = flight
    .closest(".mapMarkers")
    ?.querySelector(
      `[data-province="${world.cities[area].name}"] [data-activity="${kind}"] .activitySign`,
    );
  // Several settlements can deliver to the same counter in a single frame.
  if (!sign || sign.getAnimations().length) return;
  sign.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.38)", offset: 0.35 },
      { transform: "scale(1)" },
    ],
    { duration: 250, easing: "ease-out" },
  );
}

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

  return (
    <div className="activityFlights">
      {batches.flatMap(({ id, duration, rows }) =>
        rows.map(({ site, items }) => {
          const { x, y, area, name } = sites[site];
          return (
            <div
              key={`${id}/${site}`}
              className="activityRow"
              style={
                {
                  "--origin-x": `calc(${x}px * var(--s))`,
                  "--origin-y": `calc(${y}px * var(--s))`,
                } as CSSProperties
              }
            >
              {items.map(({ kind, line, count }, index) => {
                const Product = lineIcons[line];
                const size = Math.min(20, 12 + 1.25 * Math.log2(count));
                const target = `--target-${area}-${kind}`;
                return (
                  <span
                    key={kind + line}
                    className="activityFlight"
                    style={
                      {
                        "--target-x": `var(${target}-x)`,
                        "--target-y": `var(${target}-y)`,
                        // Undo each equal-width column's offset as the row converges.
                        "--center":
                          ((items.length - 1) / 2 - index) * 100 + "%",
                        "--duration":
                          duration *
                            (0.94 - 0.05 * (items.length - index - 1)) +
                          "ms",
                      } as CSSProperties
                    }
                    onAnimationEnd={(event) => {
                      if (event.target === event.currentTarget)
                        signalArrival(event.currentTarget, area, kind);
                    }}
                  >
                    <span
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
                  </span>
                );
              })}
            </div>
          );
        }),
      )}
    </div>
  );
}
