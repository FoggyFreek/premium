import { Screen } from "./screens";
import { Help } from "./Help";
import { officeBenefits } from "./engine/growth";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Application, extend, useTick } from "@pixi/react";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import {
  Layers,
  ChevronDown,
  Plus,
  Minus,
  Scan,
  Building2,
  MapPin,
  LockKeyhole,
  Check,
  X,
  ArrowRight,
} from "lucide-react";
import { perilShares } from "./engine/risk";
import { printAtlas } from "./atlas";
import { useGame, game, dispatch, money, go } from "./store";
import { world, random, regionFactor, REGION_MIN, REGION_MAX, REGION_STEP, type Game } from "./engine/model";
import {
  republic,
  familyInfo,
  familyIndex,
  published,
  yearLabel,
  HISTORY,
  hazardDay,
  observedFactor,
  basisOf,
  nationalRate,
  unitsFor,
  type Family,
  type Republic,
  type Hazard,
  type Site,
} from "./engine/republic";
import { currentRuns } from "./engine/prevention";
import { countryStatistics } from "./engine/awareness";
import { AwarenessReport } from "./AwarenessReport";
import { initiative } from "./engine/initiatives";
import { floodPlain, province, provinceRings, rivers } from "./engine/geo";
extend({ Container, Graphics, Sprite });

type Stat = "population" | Family;
const stats: { id: Stat; unlock: number }[] = [
  { id: "population", unlock: 0 },
  { id: "theft", unlock: 0 },
  { id: "burglary", unlock: 0 },
  { id: "collision", unlock: 0 },
  { id: "crime", unlock: 0 },
  { id: "fire", unlock: 0 },
  { id: "flood", unlock: 0 },
  { id: "storm", unlock: 0 },
  { id: "fraud", unlock: 1 },
];
const extras = [
  { id: "plains", label: "Flood plains", unlock: 0 },
  { id: "tracks", label: "Storm tracks", unlock: 0 },
  { id: "hazards", label: "Floods, fires & theft waves", unlock: 0 },
  { id: "book", label: "Your policies", unlock: 0 },
  { id: "rivals", label: "Competitor share", unlock: 1 },
  { id: "fraudsters", label: "Fraud signals", unlock: 3 },
] as const;
type Extra = (typeof extras)[number]["id"];
const statLabel = (s: Stat) => (s === "population" ? "Population" : familyInfo[s].label);
const statShort = (s: Stat) => (s === "population" ? "Population" : familyInfo[s].short);
const statUnit = (s: Stat) => (s === "population" ? "residents" : familyInfo[s].unit);
// Diverging scale against a reference: national rate (year view) or own 30-year average (trend view).
const diverge = ["#1f5fa8", "#7aa9d6", "#bdb39c", "#e0877a", "#b3261e"];
// Population changes over a decade have a narrower range than incident rates.
const thresholds = (stat: Stat) => stat === "population" ? [90, 97, 103, 110] : [67, 87, 115, 150];
const bin = (r: number, stat: Stat) => {
  if (!Number.isFinite(r)) return 2;
  const i = thresholds(stat).findIndex((c) => r < c / 100);
  return i < 0 ? 4 : i;
};
const hex = (c: string) => parseInt(c.slice(1, 7), 16);
const num = (n: number) => Math.round(n).toLocaleString("en-GB");
const footprint = (s: Site) => 4 + 3 * Math.sqrt(s.pop / 10000);

// Value of a statistic at one settlement: a rate per 1,000 units, or residents.
function value(rep: Republic, stat: Stat, s: number, t: number) {
  return stat === "population" ? rep.popAt(s, t) : rep.rates[familyIndex[stat]][s][t];
}
function nationalValue(rep: Republic, stat: Stat, t: number) {
  return stat === "population"
    ? rep.sites.reduce((n, s) => n + rep.popAt(s.id, t), 0)
    : nationalRate(rep, familyIndex[stat], t);
}
// Recent three years against the settlement's own 30-year average.
function trendOf(rep: Republic, stat: Stat, s: number, t: number) {
  if (stat === "population") return rep.popAt(s, t) / rep.popAt(s, Math.max(0, t - 10));
  const f = familyIndex[stat],
    row = rep.rates[f][s];
  let recent = 0,
    long = 0;
  const from = Math.max(0, t - 2);
  for (let k = from; k <= t; k++) recent += row[k] / (t - from + 1);
  const start = Math.max(0, t - 29);
  for (let k = start; k <= t; k++) long += row[k] / (t - start + 1);
  return long > 0 ? recent / long : NaN;
}
// Dot density: each dot stands for a fixed number of incidents (or residents).
const units = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const dotCaches = new WeakMap<Republic, Map<string, { xy: Float32Array; unit: number }>>();
function dots(rep: Republic, stat: Stat, t: number) {
  let dotCache = dotCaches.get(rep);
  if (!dotCache) dotCaches.set(rep, dotCache = new Map());
  const key = rep.seed + ":" + stat + ":" + t;
  let hit = dotCache.get(key);
  if (hit) return hit;
  const count = (s: number) =>
    stat === "population" ? rep.popAt(s, t) : rep.counts[familyIndex[stat]][s][t];
  const total = rep.sites.reduce((n, s) => n + count(s.id), 0);
  const unit = units.find((u) => total / u <= 2600) ?? 20000;
  const gen = { rng: (rep.seed ^ Math.imul(t + 1, 0x27d4eb2d) ^ stat.length * 7919) >>> 0 || 1 };
  const xy: number[] = [];
  for (const s of rep.sites) {
    const exact = count(s.id) / unit,
      n = Math.floor(exact) + (random(gen) < exact % 1 ? 1 : 0),
      r = footprint(s);
    for (let k = 0; k < n; k++) {
      const d = r * Math.sqrt(random(gen)),
        a = random(gen) * Math.PI * 2;
      xy.push(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.8);
    }
  }
  hit = { xy: Float32Array.from(xy), unit };
  dotCache.set(key, hit);
  if (dotCache.size > 80) dotCache.delete(dotCache.keys().next().value!);
  return hit;
}
// Flood plains as 8-unit cells, from the same terrain model that prices flood risk.
let plainCells: number[] | null = null;
function plains() {
  if (plainCells) return plainCells;
  plainCells = [];
  for (let x = 100; x < 1100; x += 8)
    for (let y = 20; y < 700; y += 8) {
      const v = floodPlain([x + 4, y + 4]);
      if (v > 0.16 && province([x + 4, y + 4]) >= 0) plainCells.push(x, y, v);
    }
  return plainCells;
}
// A hazard is known once it has happened: in the history or earlier in play.
const known = (h: Hazard, pub: number, day: number) =>
  h.t < pub || (h.t >= HISTORY && hazardDay(h) <= day);
// Deterministic position of a household inside its settlement.
function spot(rep: Republic, site: number, id: number) {
  const s = rep.sites[site],
    u = ((Math.imul(id + 1, 0x9e3779b1) >>> 0) % 10007) / 10007,
    v = ((Math.imul(id + 7, 0x85ebca6b) >>> 0) % 10009) / 10009,
    d = footprint(s) * Math.sqrt(u),
    a = v * Math.PI * 2;
  return [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.8];
}

function inkCity(i: number) {
  const s = document.createElement("canvas");
  s.width = 420;
  s.height = 240;
  const c = s.getContext("2d")!;
  c.scale(3, 3);
  const gen = { rng: 123875 + i * 342 },
    r = () => random(gen);
  const ink = "#393225";
  for (let row = 0; row < 3; row++) {
    for (let x = 14 + row * 6; x < 125 - row * 6; ) {
      const w = 5 + r() * 9,
        y = 56 + row * 6,
        h = 5 + r() * 12 + (row === 0 && x > 32 && x < 94 ? 10 : 0);
      c.fillStyle = "#f0daae";
      c.strokeStyle = ink;
      c.lineWidth = 0.85;
      c.fillRect(x, y - h, w, h);
      c.strokeRect(x, y - h, w, h);
      c.fillStyle = "#635240";
      c.fillRect(x + w * 0.6, y - h, w * 0.4, h);
      c.beginPath();
      c.moveTo(x - 1, y - h);
      c.lineTo(x + w * 0.45, y - h - 5);
      c.lineTo(x + w + 1, y - h);
      c.closePath();
      c.fill();
      c.stroke();
      for (let a = 2; a < h - 2; a += 4) c.fillRect(x + 2, y - h + a, 1.3, 2);
      x += w;
    }
    if (row === 0) {
      const box = (x: number, y: number, w: number, h: number) => {
        c.fillStyle = "#f8eaca";
        c.fillRect(x, y, w, h);
        c.strokeRect(x, y, w, h);
        c.fillStyle = ink;
        for (let l = x + 2; l < x + w - 1; l += 3) c.fillRect(l, y + 2, 1.3, h - 4);
      };
      if (i === 0) {
        box(47, 32, 46, 16);
        box(56, 24, 28, 8);
        c.beginPath();
        c.arc(70, 24, 12, Math.PI, 0);
        c.fill();
        box(68, 6, 4, 6);
        c.fillRect(69, 1, 1, 6);
      } else if (i === 1) {
        box(47, 13, 6, 35);
        box(57, 20, 6, 29);
        box(83, 8, 7, 41);
        for (let a = 0; a < 15; a++) {
          c.fillStyle = "#433c3460";
          c.beginPath();
          c.arc(88 + a * 1.7, 6 - a * 0.24, 1 + r() * 2, 0, 7);
          c.fill();
        }
      } else {
        box(65, 19, 10, 31);
        c.beginPath();
        c.moveTo(63, 20);
        c.lineTo(70, 0);
        c.lineTo(77, 20);
        c.fill();
        if (i === 3) {
          box(61, 14, 18, 6);
          c.fillRect(65, 32, 10, 6);
        } else {
          box(83, 26, 8, 22);
          c.beginPath();
          c.moveTo(82, 26);
          c.lineTo(87, 9);
          c.lineTo(92, 26);
          c.fill();
        }
      }
    }
  }
  return Texture.from(s);
}

type Look = {
  stat: Stat;
  mode: "year" | "trend";
  t: number;
  extra: Record<Extra, boolean>;
  selected: number;
};
// Everything data-driven on the map, in map units; redrawn when the view or data changes.
function drawData(gr: Graphics, rep: Republic, g: Game, look: Look, s: number) {
  gr.clear();
  const px = 1 / s,
    pub = published(g.period);
  if (look.extra.plains) {
    const cells = plains();
    for (let i = 0; i < cells.length; i += 3)
      gr.rect(cells[i], cells[i + 1], 8, 8).fill({ color: 0x2f6fa8, alpha: Math.min(0.42, cells[i + 2] * 0.55) });
  }
  if (look.extra.hazards || look.extra.tracks) {
    for (const h of rep.hazards) {
      if (h.kind === "storm" ? !look.extra.tracks : !look.extra.hazards) continue;
      if (!known(h, pub, g.day)) continue;
      const age = look.t - h.t;
      if (look.mode === "year" ? h.t !== look.t : age < 0 || age > 29) continue;
      const alpha = look.mode === "year" ? 1 : 0.25 + 0.75 * (1 - age / 30);
      drawHazard(gr, rep, h, alpha, px);
    }
  }
  const { stat, t } = look;
  if (look.mode === "year") {
    const { xy } = dots(rep, stat, t);
    const size = Math.max(1.1, 1.9 * px);
    for (let i = 0; i < xy.length; i += 2) gr.rect(xy[i] - size / 2, xy[i + 1] - size / 2, size, size);
    gr.fill({ color: stat === "population" ? 0x2c2a3a : 0x3a2414, alpha: stat === "population" ? 0.55 : 0.72 });
    if (stat !== "population") {
      const nat = nationalValue(rep, stat, t);
      for (const site of rep.sites) {
        const ratio = value(rep, stat, site.id, t) / nat;
        gr.circle(site.x, site.y, Math.max(site.kind === "city" ? 17 * px : 0, footprint(site) + 2.5)).stroke({
          width: 3 * px,
          color: hex(diverge[bin(ratio, stat)]),
          alpha: 0.95,
        });
      }
    }
  } else {
    const order = [...rep.sites].sort((a, b) => b.pop - a.pop);
    for (const site of order) {
      const ratio = trendOf(rep, stat, site.id, t);
      gr.circle(site.x, site.y, Math.max((site.kind === "city" ? 18 : 5) * px, 3 + 2.1 * Math.sqrt(rep.popAt(site.id, t) / 10000)))
        .fill({ color: hex(diverge[bin(ratio, stat)]), alpha: 0.82 })
        .stroke({ width: 1.2 * px, color: 0xf6ecd2, alpha: 0.9 });
    }
  }
  // Business layers from the live game.
  if (look.extra.rivals || look.extra.fraudsters || look.extra.book) {
    const colors = [0x14806f, 0x6d287f, 0x0b6d8a, 0x9b1424];
    const size = Math.max(1.6, 2.2 * px);
    const groups: number[][] = [[], [], [], []];
    for (const a of g.agents) {
      const k =
        look.extra.fraudsters && a.frauds
          ? 3
          : look.extra.book && a.owner === 0 && a.count
            ? 0
            : look.extra.rivals && a.owner > 0 && a.id % 2 === 0
              ? a.owner
              : -1;
      if (k >= 0) groups[k].push(a.id);
    }
    // Batch the business markers by colour.
    groups.forEach((ids, k) => {
      if (!ids.length) return;
      for (const id of ids) {
        const [x, y] = spot(rep, g.agents[id].site, id);
        gr.rect(x - size / 2, y - size / 2, size, size);
      }
      gr.fill({ color: colors[k], alpha: 0.85 });
    });
  }
  if (look.selected >= 0) {
    const site = rep.sites[look.selected];
    gr.circle(site.x, site.y, Math.max(site.kind === "city" ? 21 * px : 9 * px, footprint(site) + 7)).stroke({ width: 2 * px, color: 0x151e2e, alpha: 0.9 });
  }
}
function drawHazard(gr: Graphics, rep: Republic, h: Hazard, alpha: number, px: number) {
  if (h.kind === "storm" && h.track) {
    const [[ax, ay], [bx, by]] = h.track,
      w = h.width ?? 60;
    gr.moveTo(ax, ay).lineTo(bx, by).stroke({ width: w * 1.6, color: 0x4b6475, alpha: 0.1 * alpha, cap: "round" });
    gr.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 2.4 * px * (0.7 + h.severity * 0.4), color: 0x34495a, alpha: 0.8 * alpha });
    const a = Math.atan2(by - ay, bx - ax),
      head = 11 * px;
    gr.poly([
      bx, by,
      bx - Math.cos(a - 0.4) * head, by - Math.sin(a - 0.4) * head,
      bx - Math.cos(a + 0.4) * head, by - Math.sin(a + 0.4) * head,
    ]).fill({ color: 0x34495a, alpha: 0.8 * alpha });
  } else if (h.kind === "flood") {
    const river = rivers[h.river ?? 0].points;
    river.forEach(([x, y], i) => (i ? gr.lineTo(x, y) : gr.moveTo(x, y)));
    gr.stroke({ width: 7 * px * 1.5, color: 0x2f6fa8, alpha: 0.35 * alpha, cap: "round", join: "round" });
    h.sites.forEach((id, i) => {
      const s = rep.sites[id];
      gr.circle(s.x, s.y + 3, 5 + Math.sqrt(h.homes[i]) / 2.2).fill({ color: 0x2f6fa8, alpha: 0.42 * alpha });
    });
  } else if (h.kind === "fire") {
    const s = rep.sites[h.sites[0]];
    gr.star(s.x + 9, s.y - 8, 7, 6 + Math.sqrt(h.homes[0]), 3).fill({ color: 0xd9480f, alpha: 0.75 * alpha });
  } else if (h.kind === "theft") {
    const ring = provinceRings[h.area];
    gr.poly(ring.flat()).stroke({ width: 3.5 * px * 1.4, color: 0xb3261e, alpha: 0.55 * alpha });
  }
}

// Input accumulates in map coordinates. Consume only the latest camera before Pixi renders.
type Camera = {
  pending: { x: number; y: number; s: number; zoom: number } | null;
  markers: HTMLDivElement | null;
};
function Terrain({
  rep,
  look,
  stamp,
  camera,
}: {
  rep: Republic;
  look: Look;
  stamp: number;
  camera: { current: Camera };
}) {
  const fx = useRef<Graphics>(null),
    data = useRef<Graphics>(null),
    container = useRef<Container>(null),
    time = useRef(0);
  const icons = useMemo(() => [0, 1, 2, 3].map((i) => inkCity(i)), []);
  const atlas = useMemo(() => Texture.from(printAtlas(republic(rep.seed))), [rep.seed]);
  useEffect(() => () => atlas.destroy(true), [atlas]);
  useEffect(() => () => icons.forEach((t) => t.destroy(true)), [icons]);
  const scale = useRef(0),
    drawn = useRef(0),
    settleAt = useRef(0);
  useLayoutEffect(() => {
    drawn.current = 0;
  }, [rep, look, stamp]);
  useTick((tk) => {
    const f = fx.current,
      layer = data.current,
      map = container.current;
    const { pending, markers } = camera.current;
    if (!f || !layer || !map || !markers || (!pending && !scale.current)) return;
    if (pending) {
      const { x, y, s, zoom } = pending;
      camera.current.pending = null;
      map.position.set(x, y);
      markers.classList.toggle("detailed", zoom >= 1.8);
      markers.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (s !== scale.current || !drawn.current) {
        map.scale.set(s);
        markers.style.setProperty("--s", String(s));
        scale.current = s;
        settleAt.current = performance.now() + 100;
      }
    }
    // Reuse the geometry while zooming. Bound stroke growth on long gestures,
    // then restore exact pixel widths once the last wheel event has settled.
    const s = scale.current;
    if (
      drawn.current !== s &&
      (s > drawn.current * 1.5 || drawn.current > s * 1.5 || performance.now() >= settleAt.current)
    ) {
      drawData(layer, rep, game, look, s);
      drawn.current = s;
    }
    time.current += tk.deltaMS / 1000;
    const now = time.current,
      px = 1 / s;
    f.clear();
    if (game.office < 0)
      rep.sites.slice(0, 4).forEach((s, i) => {
        const a = (now * 0.6 + i * 0.08) % 1;
        f.circle(s.x, s.y, 15 + a * 19).stroke({ width: 3 * px * 1.5, color: 0xffe6a1, alpha: 1 - a });
      });
    // New claims ping their settlement.
    let pings = 0;
    for (const q of game.queue) {
      if (game.day - q.day >= 2 || q.site === undefined || pings++ > 40) continue;
      const s = rep.sites[q.site],
        a = (now * 0.8 + q.id * 0.13) % 1;
      f.circle(s.x, s.y, 4 + a * 14).stroke({ width: 2 * px * 1.4, color: 0xbf301e, alpha: 1 - a });
    }
    for (const e of game.active) {
      if (!e.sites) continue;
      for (const id of e.sites) {
        const s = rep.sites[id];
        if (e.kind === "storm") {
          for (let i = 0; i < 3; i++) {
            const ox = ((i * 23 + now * 9) % 60) - 30,
              oy = -18 + Math.cos(i + now) * 4;
            f.circle(s.x + ox, s.y + oy, 7)
              .circle(s.x + ox + 7, s.y + oy - 4, 8)
              .circle(s.x + ox + 14, s.y + oy, 6)
              .fill({ color: 0x45596b, alpha: 0.5 });
            for (let j = 0; j < 4; j++) {
              const by = s.y + oy + 7 + ((now * 40 + j * 5) % 14);
              f.moveTo(s.x + ox + j * 4, by)
                .lineTo(s.x + ox + j * 4 - 2, by + 5)
                .stroke({ color: 0x2a608b, width: 1.2 * px * 1.4 });
            }
          }
        } else if (e.kind === "flood") {
          const a = (now * 0.5) % 1;
          f.ellipse(s.x, s.y + 4, 10 + a * 22, (10 + a * 22) * 0.55).stroke({
            width: 2.5 * px * 1.4,
            color: 0x2f6fa8,
            alpha: 1 - a,
          });
          f.ellipse(s.x, s.y + 4, 12, 6).fill({ color: 0x3287bc, alpha: 0.35 });
        } else if (e.kind === "fire") {
          for (let i = 0; i < 4; i++)
            f.circle(
              s.x + 8 + Math.sin(now * 5 + i) * 3,
              s.y - 6 - i * 3,
              3 + Math.abs(Math.sin(now * 3 + i)) * 3,
            ).fill({ color: i % 2 ? 0xf08c00 : 0xd9480f, alpha: 0.7 });
        } else if (e.kind === "epidemic" || e.kind === "pileup") {
          if (e.kind === "epidemic" && s.kind !== "city") continue;
          f.circle(s.x, s.y, footprint(s) + 5 + Math.sin(now * 3) * 3).stroke({
            width: 3 * px,
            color: e.kind === "epidemic" ? 0x7d45ac : 0xe15d2f,
            alpha: 0.8,
          });
        } else if (e.kind === "theft" || e.kind === "spree") {
          f.circle(s.x, s.y, footprint(s) + 4 + Math.sin(now * 3) * 3).stroke({
            width: 3 * px * 1.4,
            color: 0xbb4127,
            alpha: 0.6,
          });
        }
      }
    }
  });
  return (
    <pixiContainer ref={container} eventMode="none">
      <pixiSprite texture={atlas} x={-200} y={-150} width={1600} height={1100} />
      {rep.sites.slice(0, 4).map((s, i) => (
        <pixiSprite key={i} texture={icons[i]} x={s.x - 70} y={s.y - 65} width={140} height={80} alpha={0.75} />
      ))}
      <pixiGraphics ref={data} draw={() => {}} />
      <pixiGraphics ref={fx} draw={() => {}} />
    </pixiContainer>
  );
}

export function Country() {
  const g = useGame(),
    rep = useMemo(() => countryStatistics(g), [g, g.period, g.seed]),
    el = useRef<HTMLDivElement>(null),
    terrain = useRef<HTMLDivElement>(null);
  const view = useRef({ zoom: 1, pan: [0, 0], w: 1200, h: 800 }),
    camera = useRef<Camera>({ pending: null, markers: null });
  const [stat, setStat] = useState<Stat>(g.office === -1 ? "population" : "theft"),
    [mode, setMode] = useState<"year" | "trend">("year"),
    [pick, setPick] = useState<number | null>(null),
    [extra, setExtra] = useState<Record<Extra, boolean>>({
      plains: false,
      tracks: false,
      hazards: true,
      book: false,
      rivals: false,
      fraudsters: false,
    }),
    [trendHazards, setTrendHazards] = useState({ tracks: false, hazards: false }),
    [open, setOpen] = useState(false),
    [selected, select] = useState(-1),
    [hover, setHover] = useState(-1),
    [whole, setWhole] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const frame = () => {
    const { zoom, pan, w, h } = view.current,
      base = Math.min(w / 1200, h / 800),
      s = base * zoom;
    return { base, s, x: (w - 1200 * s) / 2 + pan[0], y: (h - 800 * s) / 2 + pan[1] };
  };
  const clampPan = (p: number[], sc: number) => {
    const { w, h } = view.current;
    return [
      [w, 1200, 200, 1400],
      [h, 800, 150, 950],
    ].map(([extent, span, before, after], i) => {
      const center = (extent - span * sc) / 2,
        hi = before * sc - center,
        lo = extent - after * sc - center;
      return lo > hi ? 0 : Math.min(hi, Math.max(lo, p[i]));
    });
  };
  function queueView() {
    const { x, y, s } = frame();
    if (s > 0) camera.current.pending = { x, y, s, zoom: view.current.zoom };
  }
  useLayoutEffect(() => {
    const r = terrain.current!.getBoundingClientRect();
    view.current.w = r.width;
    view.current.h = r.height;
    queueView();
  }, []);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) => {
      view.current.w = e.contentRect.width;
      view.current.h = e.contentRect.height;
      view.current.pan = clampPan(view.current.pan, frame().s);
      queueView();
    });
    obs.observe(terrain.current!);
    Promise.all(
      ['20px "Special Elite"', '24px "IM Fell English SC"'].map((f) => document.fonts.load(f)),
    ).then(() => setReady(true));
    return () => obs.disconnect();
  }, []);
  const pub = published(g.period),
    t = Math.min(pick ?? pub - 1, pub - 1);
  const analysts = g.teams[3].count;
  const statNow = stats.find((s) => s.id === stat)!.unlock > analysts ? "theft" : stat;
  const look = useMemo<Look>(() => {
    const active = mode === "trend" ? { ...extra, ...trendHazards } : extra;
    return {
      stat: statNow,
      mode,
      t,
      extra: Object.fromEntries(extras.map((x) => [x.id, active[x.id] && x.unlock <= analysts])) as Record<
        Extra,
        boolean
      >,
      selected,
    };
  }, [statNow, mode, t, extra, trendHazards, selected, analysts]);
  // Zooms around a screen point, which stays fixed under the cursor.
  function focus(z: number, px = view.current.w / 2, py = view.current.h / 2) {
    const { w, h } = view.current,
      v = frame();
    z = Math.max(1, Math.min(6, z));
    if (z === view.current.zoom || !v.s) return;
    const wx = (px - v.x) / v.s,
      wy = (py - v.y) / v.s,
      ns = v.base * z;
    view.current.zoom = z;
    view.current.pan = clampPan([px - wx * ns - (w - 1200 * ns) / 2, py - wy * ns - (h - 800 * ns) / 2], ns);
    queueView();
  }
  const stamp = extra.book || extra.rivals || extra.fraudsters ? Math.floor(g.day / 5) : 0;
  const tipPosition = useRef({ left: 0, top: 0 });
  function inspect(button: HTMLButtonElement, id: number) {
    const rect = button.getBoundingClientRect(), atlas = el.current!.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - atlas.left, y = rect.top - atlas.top;
    tipPosition.current = {
      left: Math.max(6, x + 290 > atlas.width ? x - 280 : x + 20),
      top: Math.max(6, Math.min(y < 120 ? y + 30 : y - 116, atlas.height - 212)),
    };
    setHover(id);
  }
  const tip = hover >= 0 ? rep.sites[hover] : null;
  return (
    <div
      className="atlas"
      ref={el}
      onWheel={(e) => {
        // Zoom over the map itself; panels and controls on top of it scroll as usual.
        if (!(e.target as Element).closest(".terrain, .site, .siteTip, .cartouche")) return;
        if (!e.deltaY) return;
        if (hover >= 0) setHover(-1);
        const rect = e.currentTarget.getBoundingClientRect();
        const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? rect.height : 1;
        const delta = Math.max(-240, Math.min(240, e.deltaY * unit));
        focus(view.current.zoom * Math.exp(-delta * 0.0014), e.clientX - rect.x, e.clientY - rect.y);
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const surface = (e.target as Element).closest(".terrain, .site");
        if (!surface) return;
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        surface.setPointerCapture(e.pointerId);
        setOpen(false);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId || !(e.buttons & 1)) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved) {
          if (Math.hypot(dx, dy) < 4) return;
          // Capture on the atlas so a drag starting on a marker cannot select it.
          e.currentTarget.setPointerCapture(e.pointerId);
          d.moved = true;
          setHover(-1);
        }
        d.x = e.clientX;
        d.y = e.clientY;
        const { pan } = view.current;
        view.current.pan = clampPan([pan[0] + dx, pan[1] + dy], frame().s);
        queueView();
      }}
      onPointerUp={(e) => {
        if (drag.current?.id === e.pointerId) drag.current = null;
      }}
      onPointerCancel={(e) => {
        if (drag.current?.id === e.pointerId) drag.current = null;
      }}
      onLostPointerCapture={(e) => {
        if (drag.current?.id === e.pointerId && !e.currentTarget.hasPointerCapture(e.pointerId))
          drag.current = null;
      }}
    >
      <div className="terrain" ref={terrain}>
        {ready && (
          <Application resizeTo={el} resolution={Math.min(devicePixelRatio, 2)} autoDensity antialias background={0xa9c1be}>
            <Terrain rep={rep} look={look} stamp={stamp} camera={camera} />
          </Application>
        )}
      </div>
      <div className="cartouche">
        <small>REPUBLIC OF</small>
        <strong>VALDORIA</strong>
        <span>✦ &nbsp; National atlas · {yearLabel(t)} &nbsp; ✦</span>
      </div>
      <div className="mapMarkers" data-mode={mode} ref={(node) => { camera.current.markers = node; }}>
        {rep.sites.map((site) => {
          const capital = site.kind === "city";
          return (
            <button
              key={site.id}
              className={
                "site " + site.kind + (g.office === site.id ? " hq" : "") + (selected === site.id ? " chosen" : "")
              }
              style={{ translate: `calc(${site.x}px * var(--s)) calc(${site.y}px * var(--s))` }}
              onClick={() => {
                select(site.id);
                setWhole(false);
                setOpen(false);
              }}
              onPointerEnter={(e) => inspect(e.currentTarget, site.id)}
              onPointerMove={(e) => {
                if (!e.buttons && hover !== site.id) inspect(e.currentTarget, site.id);
              }}
              onFocus={(e) => inspect(e.currentTarget, site.id)}
              onBlur={() => setHover(-1)}
              aria-describedby={hover === site.id && hover !== selected ? "site-tip" : undefined}
              onPointerLeave={() => setHover(-1)}
              aria-label={site.name}
            >
              <i>{capital ? g.office === site.id ? <Building2 size={15} /> : site.id === 0 ? "★" : "" : ""}</i>
              <span>
                {site.name}
                {capital && currentRuns(g).some(r => !r.finished && (r.area < 0 || r.area === site.area)) &&
                  <b className="preventionDot" title="Active prevention campaign"> ●</b>}
              </span>
            </button>
          );
        })}
      </div>
      {tip && hover !== selected && (
        <div className="siteTip" id="site-tip" role="tooltip" style={tipPosition.current}>
          <b>{tip.name} · {world.cities[tip.area].label}</b>
          <span>{tip.kind === "city" ? "Capital" : tip.kind === "town" ? "Town" : "Village"}{statNow !== "population" && " · " + num(rep.popAt(tip.id, t)) + " residents"}</span>
          <Reading rep={rep} site={tip} stat={statNow} t={t} mode={mode} />
        </div>
      )}
      <div className="layers">
        <button onClick={() => setOpen(!open)} className="dark">
          <Layers size={17} />
          {statLabel(statNow)}
          {extras.filter((x) => look.extra[x.id]).length ? " + " + extras.filter((x) => look.extra[x.id]).length : ""}
          <ChevronDown size={16} />
        </button>
        {open && (
          <div>
            <small>Statistic</small>
            {stats.map((x) => {
              const locked = analysts < x.unlock;
              return (
                <button key={x.id} disabled={locked} onClick={() => setStat(x.id)} role="radio" aria-checked={statNow === x.id}>
                  {locked ? <LockKeyhole size={15} /> : <i className="radio">{statNow === x.id && <b />}</i>}
                  {statLabel(x.id)}
                  {locked && <small>· {x.unlock} analyst</small>}
                </button>
              );
            })}
            <small>Overlays</small>
            {extras.map((x) => {
              const locked = analysts < x.unlock;
              return (
                <button
                  key={x.id}
                  disabled={locked}
                  onClick={() => {
                    if (mode === "trend" && (x.id === "tracks" || x.id === "hazards"))
                      setTrendHazards({ ...trendHazards, [x.id]: !trendHazards[x.id] });
                    else setExtra({ ...extra, [x.id]: !extra[x.id] });
                  }}
                  role="checkbox"
                  aria-checked={look.extra[x.id]}
                >
                  {locked ? <LockKeyhole size={15} /> : <i>{look.extra[x.id] && <Check size={14} />}</i>}
                  {x.label}
                  {(x.id === "tracks" || x.id === "hazards") && (
                    <small>{mode === "trend" ? yearLabel(Math.max(0, t - 29)) + "–" : ""}{yearLabel(t)}</small>
                  )}
                  {locked && (
                    <small>
                      · {x.unlock} {x.unlock === 1 ? "analyst" : "analysts"}
                    </small>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="zoom">
        <button title="Zoom in" onClick={() => focus(view.current.zoom * 1.3)}>
          <Plus />
        </button>
        <button title="Zoom out" onClick={() => focus(view.current.zoom / 1.3)}>
          <Minus />
        </button>
        <button
          title="Fit country"
          onClick={() => {
            view.current.zoom = 1;
            view.current.pan = [0, 0];
            queueView();
          }}
        >
          <Scan />
        </button>
      </div>
      <Legend stat={statNow} mode={mode} t={t} rep={rep} look={look} g={g} />
      <Timeline rep={rep} g={g} stat={statNow} t={t} pub={pub} mode={mode} setMode={setMode} setPick={setPick} />
      {selected < 0 && g.office === -1 && (
        <div className="prompt">
          <div className="emblem">
            <Building2 size={26} />
          </div>
          <div>
            <h2>Choose a gold capital for your HQ</h2>
          </div>
        </div>
      )}
      {selected < 0 && g.office >= 0 && !g.products.some(Boolean) && (
        <button className="prompt" onClick={() => go(Screen.Products)}>
          <div className="emblem">
            <Building2 />
          </div>
          <div>
            <h2>Launch your first product</h2>
          </div>
          <ArrowRight />
        </button>
      )}
      {selected >= 0 && (
        <SitePanel
          rep={rep}
          g={g}
          site={rep.sites[selected]}
          whole={whole}
          setWhole={setWhole}
          t={t}
          pub={pub}
          stat={statNow}
          mode={mode}
          onClose={() => select(-1)}
        />
      )}
    </div>
  );
}

function Reading({ rep, site, stat, t, mode }: Pick<Look, "stat" | "t" | "mode"> & { rep: Republic; site: Site }) {
  const trend = mode === "trend";
  const ratio = trend
    ? trendOf(rep, stat, site.id, t)
    : stat === "population"
      ? NaN
      : value(rep, stat, site.id, t) / nationalValue(rep, stat, t);
  const reference = !trend
    ? "national rate"
    : stat === "population"
      ? yearLabel(Math.max(0, t - 10)) + " population"
      : Math.min(t + 1, 30) + "-year local average";
  return (
    <>
      <span>
        <b>
          {statShort(stat)} · {yearLabel(t)}
        </b>{" "}
        ·{" "}
        {stat === "population"
          ? num(rep.popAt(site.id, t)) + " residents"
          : num(rep.counts[familyIndex[stat]][site.id][t]) + " cases"}
      </span>
      {stat !== "population" && (
        <span>
          {value(rep, stat, site.id, t).toFixed(1)} {statUnit(stat)}
        </span>
      )}
      {(trend || stat !== "population") && (
        <span>
          <i className="rateChip" style={{ background: diverge[bin(ratio, stat)] }} />
          {trend && stat !== "population" && Math.min(3, t + 1) + "-yr rate · "}
          {Number.isFinite(ratio) ? (
            <>
              <b>{(ratio * 100).toFixed(0)}%</b> of {reference}
            </>
          ) : (
            "No comparison available"
          )}
        </span>
      )}
    </>
  );
}

function Legend({
  g,
  stat,
  mode,
  t,
  rep,
  look,
}: {
  g: Game;
  stat: Stat;
  mode: "year" | "trend";
  t: number;
  rep: Republic;
  look: Look;
}) {
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 1100);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1100px)");
    const resize = () => setCollapsed(narrow.matches);
    narrow.addEventListener("change", resize);
    return () => narrow.removeEventListener("change", resize);
  }, []);
  const unit = mode === "year" ? dots(rep, stat, t).unit : 0;
  return (
    <div className="legend">
      <button className="legendTitle" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
        {collapsed ? "Map key" : statLabel(stat)} · {yearLabel(t)} <ChevronDown size={15} />
      </button>
      {!collapsed && (
        <>
          <AwarenessReport g={g} rep={rep} t={t} />
          {mode === "year" ? (
            <>
              <div>
                <b className="dot" /> 1 dot ≈ {num(unit)}{" "}
                {stat === "population" ? "residents" : unit === 1 ? "case" : "cases"}
              </div>
              {stat !== "population" && (
                <>
                  <div className="ringNote">Ring colour · % of national rate</div>
                  <Scale stat={stat} />
                </>
              )}
            </>
          ) : (
            <>
              <div className="ringNote">
                {stat === "population"
                  ? "Population as % of " + yearLabel(Math.max(0, t - 10))
                  : Math.min(3, t + 1) + "-year rate as % of " + Math.min(30, t + 1) + "-year local average"}
              </div>
              <Scale stat={stat} />
              <div className="ringNote">Circle size · population</div>
            </>
          )}
          {look.extra.plains && (
            <div>
              <b className="swatch plain" /> Flood plain
            </div>
          )}
          {look.extra.tracks && (
            <div className="hazardKey">
              <span>
                → Storm direction · {mode === "trend" ? yearLabel(Math.max(0, t - 29)) + "–" : ""}
                {yearLabel(t)}
              </span>
            </div>
          )}
          {look.extra.hazards && (
            <div className="hazardKey">
              <span>
                <b className="swatch flood" /> Flood
              </span>
              <span>
                <b className="swatch fire" /> Wildfire
              </span>
              <span>
                <b className="swatch wave" /> Theft wave
              </span>
            </div>
          )}
          {(look.extra.book || look.extra.rivals || look.extra.fraudsters) && (
            <div className="hazardKey">
              {look.extra.book && (
                <span>
                  <b className="swatch own" /> Your policies
                </span>
              )}
              {look.extra.rivals && (
                <span>
                  <b className="swatch veritas" /> Veritas
                </span>
              )}
              {look.extra.rivals && (
                <span>
                  <b className="swatch harbour" /> Harbour
                </span>
              )}
              {look.extra.fraudsters && (
                <span>
                  <b className="swatch fraud" /> Fraud
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
function Scale({ stat }: { stat: Stat }) {
  const [a, b, c, d] = thresholds(stat);
  const bands = [`<${a}%`, `${a}–${b}%`, `${b}–${c}%`, `${c}–${d}%`, `≥${d}%`];
  return (
    <div className="divScale">
      {diverge.map((c, i) => (
        <span key={c}>
          <b style={{ background: c }} />
          {bands[i]}
        </span>
      ))}
    </div>
  );
}

// National figures per year, with the year's hazards; click a year to map it.
function Timeline({
  rep,
  g,
  stat,
  t,
  pub,
  mode,
  setMode,
  setPick,
}: {
  rep: Republic;
  g: Game;
  stat: Stat;
  t: number;
  pub: number;
  mode: "year" | "trend";
  setMode: (m: "year" | "trend") => void;
  setPick: (t: number | null) => void;
}) {
  const [over, setOver] = useState(-1);
  const series = useMemo(
    () => Array.from({ length: pub }, (_, k) => nationalValue(rep, stat, k)),
    [rep, stat, pub],
  );
  const counts = useMemo(() => {
    const out = Array.from({ length: pub }, () => ({ storm: 0, flood: 0, fire: 0, theft: 0 }));
    for (const h of rep.hazards) if (h.t < pub && known(h, pub, g.day)) out[h.t][h.kind]++;
    return out;
  }, [rep, pub, g.day]);
  const max = Math.max(...series) * 1.08 || 1,
    min = stat === "population" ? Math.min(...series) * 0.9 : 0;
  const shown = over >= 0 ? over : t;
  const ev = counts[shown];
  return (
    <div className="timeline">
      <div className="modes" role="group" aria-label="Map view">
        <button aria-pressed={mode === "year"} className={mode === "year" ? "on" : ""} onClick={() => setMode("year")}>
          Year
        </button>
        <button aria-pressed={mode === "trend"} className={mode === "trend" ? "on" : ""} onClick={() => setMode("trend")}>
          Trend
        </button>
      </div>
      <div className="years" onPointerLeave={() => setOver(-1)}>
        <div className="readout">
          <b>{yearLabel(shown)}</b> National {statShort(stat).toLowerCase()} {stat === "population" ? num(series[shown]) : series[shown].toFixed(1) + " " + statUnit(stat)}
          {ev && (ev.storm || ev.flood || ev.fire || ev.theft) ? (
            <em>
              {[
                ev.storm && ev.storm + " storm" + (ev.storm > 1 ? "s" : ""),
                ev.flood && ev.flood + " flood" + (ev.flood > 1 ? "s" : ""),
                ev.fire && ev.fire + " wildfire" + (ev.fire > 1 ? "s" : ""),
                ev.theft && ev.theft + " theft wave" + (ev.theft > 1 ? "s" : ""),
              ]
                .filter(Boolean)
                .join(" · ")}
            </em>
          ) : null}
        </div>
        <div className="bars">
          {series.map((v, k) => (
            <button
              key={k}
              className={(k === t ? "on " : "") + (k >= HISTORY ? "played" : "")}
              onPointerEnter={() => setOver(k)}
              onClick={() => setPick(k === pub - 1 ? null : k)}
              aria-pressed={k === t}
              aria-label={String(yearLabel(k))}
            >
              <span style={{ height: Math.max(3, ((v - min) / (max - min)) * 100) + "%" }} />
              <i>
                {counts[k].flood > 0 && <b className="flood" />}
                {counts[k].storm > 0 && <b className="storm" />}
                {counts[k].fire > 0 && <b className="fire" />}
                {counts[k].theft > 0 && <b className="wave" />}
              </i>
            </button>
          ))}
        </div>
        <div className="axis">
          <span>{yearLabel(0)}</span>
          {pub > HISTORY && <span style={{ left: (HISTORY / pub) * 100 + "%" }}>▲ Play</span>}
          <span>{yearLabel(pub - 1)}</span>
        </div>
      </div>
    </div>
  );
}

// A settlement's (or its province's) records: what tariffs price and what happened.
function SitePanel({
  rep,
  g,
  site,
  whole,
  setWhole,
  t,
  pub,
  stat,
  mode,
  onClose,
}: {
  rep: Republic;
  g: Game;
  site: Site;
  whole: boolean;
  setWhole: (b: boolean) => void;
  t: number;
  pub: number;
  stat: Stat;
  mode: Look["mode"];
  onClose: () => void;
}) {
  const ids = whole ? rep.sites.filter((s) => s.area === site.area).map((s) => s.id) : [site.id];
  const info = world.cities[site.area];
  const capital = site.kind === "city";
  const pop = ids.reduce((n, id) => n + rep.popAt(id, t), 0);
  const recentFrom = Math.max(0, pub - 3);
  const series = (f: number) =>
    Array.from({ length: pub }, (_, k) => {
      let n = 0,
        u = 0;
      for (const id of ids) {
        n += rep.counts[f][id][k];
        u += unitsFor(rep, f, id, k);
      }
      return u ? (1000 * n) / u : 0;
    });
  const policies = g.book.reduce((n, i) => (ids.includes(g.agents[i].site) ? n + g.agents[i].count : n), 0);
  const pending = g.queue.filter((q) => q.site !== undefined && ids.includes(q.site)).length;
  const chronicle = [
    ...rep.stories.flatMap((st) =>
      ids.includes(st.site)
        ? [
            ...(st.t < pub ? [{ t: st.t, text: st.text, kind: st.kind }] : []),
            ...(st.endText && !st.permanent && st.end < pub ? [{ t: st.end, text: st.endText, kind: st.kind }] : []),
          ]
        : [],
    ),
    ...rep.hazards
      .filter((h) => known(h, pub, g.day) && h.sites.some((id) => ids.includes(id)))
      .map((h) => {
        const homes = h.sites.reduce((n, id, i) => (ids.includes(id) ? n + h.homes[i] : n), 0);
        return {
          t: h.t,
          kind: h.kind,
          text:
            (h.kind === "theft" ? "Theft wave across " + world.cities[h.area].label : h.name) +
            " · " + num(homes) + (h.kind === "theft" ? " extra thefts" : h.kind === "storm" ? " homes damaged" : h.kind === "fire" ? " homes burnt" : " homes flooded"),
        };
      }),
  ].sort((a, b) => b.t - a.t);
  return (
    <aside className="sitePanel">
      <button className="close" onClick={onClose} aria-label="Close">
        <X />
      </button>
      <h2>
        <MapPin size={19} /> {whole ? info.label : site.name}
        {g.office === site.id && !whole ? " · HQ" : ""}
      </h2>
      <p>
        {whole
          ? "Province · " + ids.length + " settlements"
          : (capital ? "Provincial capital" : site.kind === "town" ? "Town" : "Village") + " · " + info.label}{" "}
       {(whole || stat !== "population") && <> · {num(pop)} residents in {yearLabel(t)}</>}
      </p>
      {!whole && <div className="siteReading"><Reading rep={rep} site={site} stat={stat} t={t} mode={mode} /></div>}
      <div className="scope" role="tablist">
        <button className={!whole ? "on" : ""} onClick={() => setWhole(false)}>
          {site.name}
        </button>
        <button className={whole ? "on" : ""} onClick={() => setWhole(true)}>
          {info.name} province
        </button>
      </div>
      <AwarenessReport g={g} rep={rep} t={t} area={site.area} />
      {(whole || capital) && currentRuns(g)
        .filter(r => r.area < 0 || r.area === site.area)
        .map(r => (
          <p key={r.id} className="preventionDot">
            {r.finished ? "Fading" : "Active"} · {initiative[r.key].name} · {Math.round(100 * r.strength / r.peak)}% of peak
          </p>
        ))}
      {capital && (
        <section className="office">
          <p>{officeBenefits[site.area]}<Help label={info.label}>{info.info}</Help></p>
          <div>
            <span>
              Talent <strong>{info.talent} / 5</strong>
            </span>
            <span>
              Annual rent <strong>{money(g.p["office" + site.area] * g.p.rent)}</strong>
            </span>
            {g.office >= 0 && (
              <span>
                Policies here <strong>{num(policies)}</strong>
              </span>
            )}
          </div>
          {g.office === -1 && (
            <button
              className="primary"
              disabled={g.cash < g.p["office" + site.area]}
              onClick={() => dispatch({ kind: "office", city: site.area })}
            >
              Open office · {money(g.p["office" + site.area])}
              <ArrowRight size={17} />
            </button>
          )}
        </section>
      )}
      {!capital && g.office >= 0 && (
        <p className="book">
          {num(policies)} policies in force · {pending} open claims
        </p>
      )}
      <details className="regionPrices">
        <summary>Starting risk and demand</summary>
        <p className="hint">
          Estimates from 1995–2024. Frequency and repair or replacement costs are relative to national levels.
          Demand shows how local risk changes new sales at the same price.
        </p>
        <table className="tariff">
          <thead><tr><th>Product</th><th>Frequency</th><th>Cost</th><th>Demand</th></tr></thead>
          <tbody>
            {world.lines.map((line, l) => {
              let population = 0, frequency = 0, cost = 0, demand = 0;
              for (const id of ids) {
                const local = rep.local[id][l], pop = rep.sites[id].pop;
                population += pop;
                demand += pop * local.demand;
                local.history.forEach((factor, k) => {
                  const n = pop * factor * perilShares[l][k];
                  frequency += n;
                  cost += n * local.severity[k];
                });
              }
              return (
                <tr key={line}>
                  <td>{line}</td>
                  <td>{(frequency / population).toFixed(2)}×</td>
                  <td>{(cost / frequency).toFixed(2)}×</td>
                  <td>{(demand / population).toFixed(2)}×</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
      <h3>Tariffs vs recent years<Help label="location factors">
        Tariffs charge a location factor from this record, weighted to recent years. The last three years show where it
        lags. 1.00× is the national average.
        {g.office >= 0 &&
          " Your price sets a factor for all of " +
            info.label +
            ". It applies to new policies and renewals; rivals keep their national rates."}
      </Help></h3>
      <table className="tariff">
        <thead>
          <tr>
            <th>Product</th>
            <th>Priced</th>
            <th>{yearLabel(recentFrom)}–{String(yearLabel(pub - 1)).slice(2)}</th>
            {g.office >= 0 && <th>Your price</th>}
          </tr>
        </thead>
        <tbody>
          {world.lines.map((line, l) => {
            const priced = basisOf(rep, ids, l),
              recent = observedFactor(rep, ids, l, recentFrom, pub - 1),
              gap = recent / priced;
            return (
              <tr key={line}>
                <td>{line}</td>
                <td>{priced.toFixed(2)}×</td>
                <td className={gap > 1.12 ? "bad" : gap < 0.88 ? "good" : ""}>
                  {recent.toFixed(2)}× {gap > 1.12 ? "▲" : gap < 0.88 ? "▼" : ""}
                </td>
                {g.office >= 0 && (
                  <td>
                    <RegionPrice g={g} line={l} area={site.area} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <h3>Records {yearLabel(0)}–{yearLabel(pub - 1)}</h3>
      <div className="records">
        {(["theft", "burglary", "collision", "crime", "fire", "flood", "storm", "fraud"] as Family[]).map((f) => {
          const i = familyIndex[f],
            data = series(i),
            national = Array.from({ length: pub }, (_, k) => nationalRate(rep, i, k)),
            avg = data.slice(Math.max(0, pub - 30)).reduce((a, b) => a + b, 0) / Math.min(30, pub);
          if (f === "fraud" && g.teams[3].count < 1) return null;
          return <Spark key={f} f={f} data={data} national={national} avg={avg} t={t} active={stat === f} />;
        })}
      </div>
      <h3>Chronicle</h3>
      {chronicle.length ? (
        <ul className="chronicle">
          {chronicle.slice(0, 14).map((c, i) => (
            <li key={i} className={c.kind}>
              <b>{yearLabel(c.t)}</b> {c.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No floods, storms or local events on record.</p>
      )}
    </aside>
  );
}

// A product's price factor for one province, in 5% steps.
function RegionPrice({ g, line, area }: { g: Game; line: number; area: number }) {
  const x = g.products[line];
  if (!x)
    return (
      <span className="regionPrice off" title={world.lines[line] + " is not on sale"}>
        —
      </span>
    );
  const f = regionFactor(x, area),
    pct = Math.round((f - 1) * 100),
    label = world.lines[line] + " price in " + world.cities[area].label,
    set = (v: number) => dispatch({ kind: "region", line, area, value: v });
  return (
    <span className={"regionPrice" + (pct > 0 ? " up" : pct < 0 ? " down" : "")}>
      <button
        type="button"
        aria-label={"Lower " + label}
        disabled={f <= REGION_MIN + 1e-9}
        onClick={() => set(f - REGION_STEP)}
      >
        <Minus size={12} />
      </button>
      <output aria-label={label}>{pct > 0 ? "+" + pct : pct < 0 ? "−" + -pct : "±0"}%</output>
      <button
        type="button"
        aria-label={"Raise " + label}
        disabled={f >= REGION_MAX - 1e-9}
        onClick={() => set(f + REGION_STEP)}
      >
        <Plus size={12} />
      </button>
    </span>
  );
}

// One statistic's history: the settlement's rate, its 30-year average and the year on the map.
function Spark({
  f,
  data,
  national,
  avg,
  t,
  active,
}: {
  f: Family;
  data: number[];
  national: number[];
  avg: number;
  t: number;
  active: boolean;
}) {
  const [over, setOver] = useState(-1);
  const W = 150,
    H = 30,
    n = data.length;
  const max = Math.max(...data, ...national, avg) * 1.1 || 1;
  const x = (k: number) => (n > 1 ? (k / (n - 1)) * W : 0),
    y = (v: number) => H - (v / max) * H;
  const k = over >= 0 ? over : t;
  const line = data.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
  const nat = national.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
  return (
    <div className={"spark" + (active ? " active" : "")}>
      <span>{familyInfo[f].short}</span>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setOver(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
        }}
        onPointerLeave={() => setOver(-1)}
        role="img"
        aria-label={familyInfo[f].label + " " + familyInfo[f].unit}
      >
        <path d={nat} className="nat" />
        <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} className="avg" />
        {n > HISTORY && <line x1={x(HISTORY - 0.5)} x2={x(HISTORY - 0.5)} y1={0} y2={H} className="play" />}
        <path d={line} className="own" />
        <line x1={x(k)} x2={x(k)} y1={0} y2={H} className="cursor" />
        <circle cx={x(k)} cy={y(data[k] ?? 0)} r={2.6} />
      </svg>
      <b>
        {(data[k] ?? 0).toFixed(1)}
        <small>{yearLabel(k)}</small>
      </b>
    </div>
  );
}
