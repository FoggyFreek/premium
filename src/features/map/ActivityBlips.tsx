import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEventHandler,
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
import { minutesPerYear, speed } from "../../stores/game";
import { activityOrder } from "./mapLayout";
import { advanceBlips, mergeDrop, type ProvinceBlip } from "./provinceBlips";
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

function ActivityBlip({
  blip,
  sites,
  style,
  onMerge,
  onAnimationEnd,
}: {
  blip: ProvinceBlip;
  sites: Site[];
  style: CSSProperties;
  onMerge: (drop: ProvinceBlip["drops"][number]) => void;
  onAnimationEnd: AnimationEventHandler<HTMLSpanElement>;
}) {
  const { area, kind, line, count, drops, lift, duration } = blip;
  const flying = duration !== undefined;
  const capital = sites[area];
  const total = count - drops.reduce((sum, drop) => sum + drop.count, 0);
  const marker = useRef<HTMLSpanElement>(null);
  const previous = useRef(total);
  useLayoutEffect(() => {
    const grew = previous.current > 0 && total > previous.current;
    previous.current = total;
    if (
      !grew ||
      flying ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    // Scale independently of the daily lift, even once the font size caps out.
    const bump = marker.current?.animate?.(
      [{ scale: 1 }, { scale: 1.1, offset: 0.35 }, { scale: 1 }],
      { duration: 220, easing: "ease-out" },
    );
    return () => bump?.cancel();
  }, [total, flying]);

  const Product = lineIcons[line];
  const size = Math.min(20, 12 + 1.25 * Math.log2(Math.max(1, total)));
  return (
    <span
      className="activityFlight"
      data-flying={flying || undefined}
      style={{ ...style, "--lift": lift } as CSSProperties}
      onAnimationEnd={onAnimationEnd}
    >
      <span
        ref={marker}
        className="activityBlip"
        data-activity={kind}
        role="img"
        aria-label={`${capital.name} · ${tr(world.lines[line])} · ${tr(labels[kind])} · ${rounded(count)}`}
        style={{ fontSize: `calc(${size} * var(--map-unit))` }}
      >
        <Indicator kind={kind} />
        <Product size="1.2em" />
        {total > 0 && rounded(total)}
      </span>
      {drops.map((drop) => (
        <span
          key={blip.last + "/" + drop.site}
          className="activityDropPath"
          data-activity={kind}
          data-site={drop.site}
          aria-hidden="true"
          style={
            {
              "--dx": sites[drop.site].x - capital.x + "px",
              "--dy": sites[drop.site].y - capital.y + "px",
            } as CSSProperties
          }
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) onMerge(drop);
          }}
        >
          <span className="activityDrop">{rounded(drop.count)}</span>
        </span>
      ))}
    </span>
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
  const [blips, setBlips] = useState<ProvinceBlip[]>([]);
  const flush = useRef<(sites: Site[]) => void>(null);
  useLayoutEffect(() => {
    const watch = watchActivity(g, line);
    let lastDay = g.day;
    flush.current = (sites) => {
      const rows = watch.take(Infinity);
      const today = g.day;
      if (!rows.length && today === lastDay) return;
      lastDay = today;
      const duration = speed >= 4 ? 850 : speed === 2 ? 1100 : 1350;
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      setBlips((current) =>
        advanceBlips(current, rows, sites, today, duration, reducedMotion),
      );
    };
    return watch.disconnect;
  }, [g, line]);

  // Store updates can deliver several days or a decision while paused.
  useLayoutEffect(() => flush.current?.(sites));

  const dayMs = (minutesPerYear(g) * 60000) / (365 * Math.max(1, speed));
  return (
    <div className="activityFlights" style={targets}>
      {world.cities.map((_, area) => {
        const items = blips.filter((blip) => blip.area === area);
        if (!items.length) return null;
        const { x, y } = sites[area];
        return (
          <div
            key={area}
            data-area={area}
            className="activityRow"
            style={
              {
                "--origin-x": `calc(var(--pan-x) + ${x}px * var(--s))`,
                "--origin-y": `calc(var(--pan-y) + ${y}px * var(--s))`,
              } as CSSProperties
            }
          >
            {items.map((blip, index) => {
              const { kind, line, start, duration } = blip;
              const row = Math.floor(index / 3);
              const columns = Math.min(3, items.length - row * 3);
              const column = index % 3;
              const bar = `--bar-${area}`;
              return (
                <ActivityBlip
                  key={start + kind + line}
                  blip={blip}
                  sites={sites}
                  onMerge={(drop) =>
                    setBlips((active) => mergeDrop(active, drop))
                  }
                  style={
                    {
                      "--target-x": `var(${bar}-x)`,
                      "--target-y": `calc(var(--baseline) - var(--track-height) * var(--midpoint-${area}-${kind}))`,
                      "--center": ((columns - 1) / 2 - column) * 100 + "%",
                      "--row": row,
                      "--merge-duration": Math.min(480, dayMs * 0.75) + "ms",
                      "--duration":
                        duration &&
                        duration - 65 * (columns - column - 1) + "ms",
                    } as CSSProperties
                  }
                  onAnimationEnd={(e) => {
                    if (!duration || e.animationName === "activityRise") return;
                    if (e.target === e.currentTarget)
                      signalArrival(e.currentTarget, area, kind);
                    else if (
                      (e.target as HTMLElement).classList.contains(
                        "activityBlip",
                      )
                    )
                      setBlips((active) =>
                        active.filter((item) => item !== blip),
                      );
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
