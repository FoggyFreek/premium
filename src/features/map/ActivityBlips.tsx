import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Minus, Plus, RotateCw } from "lucide-react";
import { lineIcons } from "../../components/lineIcons";
import {
  activityKinds,
  activityByProduct,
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
import { activityOrder } from "./mapLayout";
import { PolicyMix } from "./PolicyMix";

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

type Counts = ReturnType<typeof provinceActivity>[number];

function NetPolicies({ counts }: { counts: Counts }) {
  const net = counts.new - counts.lapse;
  return (
    <b className={net < 0 ? "activityNet loss" : "activityNet"}>
      {net > 0 ? "+" : ""}
      {rounded(net)}
    </b>
  );
}

function ActivityMix({
  g,
  area,
  line,
  id,
}: {
  g: Game;
  area: number;
  line: number;
  id: string;
}) {
  return (
    <div className="activityMix" role="tooltip" id={id}>
      <div className="siteTipTitle">
        <b>{tr(world.cities[area].label)}</b>
        {tr("Last {0} days", rounded(activityWindowDays))}
      </div>
      <PolicyMix byLine={activityByProduct(g, area)} selected={line} activity />
    </div>
  );
}

export function ProvinceActivity({
  g,
  sites,
  line,
  setLine,
}: {
  g: Game;
  sites: Site[];
  line: number;
  setLine: (line: number) => void;
}) {
  const [selected, select] = useState(-1);
  const [hover, inspect] = useState(-1);
  const tipId = useId();
  const provinces = provinceActivity(g, line);
  const all = { new: 0, claim: 0, renewal: 0, lapse: 0 };
  const volumes = provinces.map((counts) => {
    let volume = 0;
    for (const kind of activityKinds) {
      all[kind] += counts[kind];
      volume += counts[kind];
    }
    return volume;
  });
  const total = volumes.reduce((sum, volume) => sum + volume, 0);
  const peak = Math.max(1, ...volumes);
  const detail = provinces[selected] ?? all;
  const targets: Record<string, number> = {};
  const stacks = activityOrder.map((area) => {
    const counts = provinces[area];
    const province = world.cities[area];
    // All four columns share a baseline and scale. Update destinations in
    // the same render as the bars, even for blips already in flight.
    let below = 0;
    for (const kind of activityKinds) {
      targets[`--midpoint-${area}-${kind}`] = (below + counts[kind] / 2) / peak;
      below += counts[kind];
    }
    return (
      <button
        key={area}
        type="button"
        className="activityProvince"
        data-province={province.name}
        aria-pressed={selected === area}
        aria-label={tr(
          "{0} · Events {1} · Net policies {2}",
          tr(province.label),
          rounded(volumes[area]),
          rounded(counts.new - counts.lapse),
        )}
        aria-describedby={hover === area ? tipId : undefined}
        onPointerEnter={() => inspect(area)}
        onPointerLeave={() => inspect(-1)}
        onFocus={() => inspect(area)}
        onBlur={() => inspect(-1)}
        onKeyDown={(e) => {
          if (e.key === "Escape") inspect(-1);
        }}
        onClick={() => {
          select(selected === area ? -1 : area);
          inspect(area);
        }}
      >
        <span
          className="activityTrack"
          aria-hidden="true"
          data-empty={!volumes[area] || undefined}
        >
          <span
            className="activityBar"
            style={{ height: `${(100 * volumes[area]) / peak}%` }}
          >
            {activityKinds.map((kind) => (
              <span
                key={kind}
                data-activity={kind}
                style={{ flexGrow: counts[kind] }}
              >
                <Indicator kind={kind} />
              </span>
            ))}
          </span>
          <b className="activityVolume">{rounded(volumes[area])}</b>
        </span>
        {province.name}
        <NetPolicies counts={counts} />
      </button>
    );
  });
  return (
    <div className="activityLayer">
      <section
        className="portfolioActivity"
        aria-label={tr("Portfolio activity")}
      >
        <div className="activityReport">
          <div className="activityHeading">
            <strong>{tr("Portfolio activity")}</strong>
            <b>{rounded(total)}</b>
            <span>{tr("Last {0} days", rounded(activityWindowDays))}</span>
            <span>{tr("events")}</span>
          </div>
          <select
            aria-label={tr("Policy product")}
            value={line}
            onChange={(e) => setLine(Number(e.target.value))}
          >
            <option value={-1}>{tr("All products")}</option>
            {world.lines.map((name, index) => (
              <option key={index} value={index}>
                {tr(name)}
              </option>
            ))}
          </select>
          <div className="activitySummary">
            <strong>
              {selected < 0 ? tr("All provinces") : world.cities[selected].name}
            </strong>
            <span>
              {tr("Net policies")} <NetPolicies counts={detail} />
            </span>
          </div>
          <div className="activityBreakdown">
            {activityKinds.map((kind) => (
              <span key={kind} data-activity={kind}>
                <Indicator kind={kind} />
                {tr(labels[kind])} <b>{rounded(detail[kind])}</b>
              </span>
            ))}
          </div>
        </div>
        <div className="activityColumns">{stacks}</div>
        {hover >= 0 && (
          <ActivityMix g={g} area={hover} line={line} id={tipId} />
        )}
      </section>
      <ActivityBlips
        key={line}
        g={g}
        line={line}
        sites={sites}
        targets={targets}
      />
    </div>
  );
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
  const segment = flight
    .closest(".activityLayer")
    ?.querySelector(
      `[data-province="${world.cities[area].name}"] .activityBar [data-activity="${kind}"]`,
    );
  // The segment still receives arrivals when it's too narrow for its icon.
  if (!segment || segment.getAnimations().length) return;
  segment.animate(
    [
      { filter: "brightness(1)" },
      { filter: "brightness(1.45)", offset: 0.35 },
      { filter: "brightness(1)" },
    ],
    { duration: 250, easing: "ease-out" },
  );
}

function ActivityBlips({
  g,
  line,
  sites,
  targets,
}: {
  g: Game;
  line: number;
  sites: Site[];
  targets: CSSProperties;
}) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const flush = useRef<() => void>(null);
  useLayoutEffect(() => {
    const watch = watchActivity(g, line);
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
    }

    flush.current = show;
    return () => {
      watch.disconnect();
      window.clearTimeout(cooldown);
    };
  }, [g, line]);

  // Country rerenders after each store update, including decisions between days.
  useLayoutEffect(() => flush.current?.());

  return (
    <div className="activityFlights" style={targets}>
      {batches.flatMap(({ id, duration, rows }) =>
        rows.map(({ site, items }, row) => {
          const { x, y, area, name } = sites[site];
          return (
            <div
              key={`${id}/${site}`}
              className="activityRow"
              style={
                {
                  "--origin-x": `calc(var(--pan-x) + ${x}px * var(--s))`,
                  "--origin-y": `calc(var(--pan-y) + ${y}px * var(--s))`,
                } as CSSProperties
              }
            >
              {items.map(({ kind, line, count }, index) => {
                const Product = lineIcons[line];
                const size = Math.min(20, 12 + 1.25 * Math.log2(count));
                const bar = `--bar-${area}`;
                // Every row's last product finishes together. Use the final
                // fade as the clock, including with reduced motion or slow frames.
                const last =
                  row === rows.length - 1 && index === items.length - 1;
                return (
                  <span
                    key={kind + line}
                    className="activityFlight"
                    style={
                      {
                        "--target-x": `var(${bar}-x)`,
                        "--target-y": `calc(var(--baseline) - var(--track-height) * var(--midpoint-${area}-${kind}))`,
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
                      else if (last)
                        setBatches((active) =>
                          active.filter((batch) => batch.id !== id),
                        );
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
