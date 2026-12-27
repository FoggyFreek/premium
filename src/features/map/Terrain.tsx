import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { extend, useTick } from "@pixi/react";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { getLanguage } from "../../lib/i18n";
import { atlasBounds, printAtlas } from "./atlas";
import { game } from "../../stores/game";
import { random } from "../../engine/model";
import { republic, type Republic, type Site } from "../../engine/republic";
import {
  type Look,
  footprint,
  populationRadius,
  riskStroke,
  pulseGeometry,
} from "./statistics";
import { drawData } from "./drawing";
import { heatmap } from "./heatmap";

extend({ Container, Graphics, Sprite });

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
    for (let x = 14 + row * 6; x < 125 - row * 6;) {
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
        for (let l = x + 2; l < x + w - 1; l += 3)
          c.fillRect(l, y + 2, 1.3, h - 4);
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

// Input accumulates in map coordinates. Consume only the latest camera before Pixi renders.
export type Camera = {
  pending: { x: number; y: number; s: number; zoom: number } | null;
  markers: HTMLDivElement | null;
  placeLabels?: (scale: number) => void;
};
export function Terrain({
  rep,
  look,
  stamp,
  camera,
  phone,
}: {
  rep: Republic;
  look: Look;
  stamp: number;
  camera: { current: Camera };
  phone?: boolean;
}) {
  const fx = useRef<Graphics>(null),
    data = useRef<Graphics>(null),
    container = useRef<Container>(null),
    time = useRef(0);
  const icons = useMemo(() => [0, 1, 2, 3].map((i) => inkCity(i)), []);
  const language = getLanguage();
  // Each mount owns its Pixi texture. Only the printed canvas survives navigation.
  const atlas = useMemo(
    () => Texture.from(printAtlas(republic(rep.seed)), true),
    [rep.seed, language],
  );
  const source =
    look.demographic ??
    (look.mode === "year" && look.stat !== "population" ? look.stat : null);
  const density = useMemo(
    () => (source ? Texture.from(heatmap(rep, source, look.t)) : null),
    [rep, source, look.t],
  );
  useEffect(() => () => density?.destroy(true), [density]);
  useEffect(() => () => atlas.destroy(true), [atlas]);
  useEffect(() => () => icons.forEach((t) => t.destroy(true)), [icons]);
  const scale = useRef(0),
    drawn = useRef(0),
    settleAt = useRef(0);
  useLayoutEffect(() => {
    drawn.current = 0;
  }, [rep, look, stamp, phone]);
  // Keep the data rings separate at phone overview scale. Animation and
  // cached ink must use the same radius while a pinch settles.
  const inkScale = (s: number) => (phone ? Math.max(s, 0.9) : s);
  useTick((tk) => {
    const f = fx.current,
      layer = data.current,
      map = container.current;
    const { pending, markers } = camera.current;
    if (!f || !layer || !map || !markers || (!pending && !scale.current))
      return;
    if (pending) {
      const { x, y, s, zoom } = pending;
      camera.current.pending = null;
      map.position.set(x, y);
      markers.classList.toggle("overview", phone && zoom <= 1);
      markers.classList.toggle("detailed", zoom >= 1.8);
      // On short screens the same zoom leaves less room between settlements.
      markers.classList.toggle("crowded", s < 1.7 && zoom < 3);
      markers.classList.toggle("compactLabels", s < 0.68);
      markers.style.setProperty("--pan-x", x + "px");
      markers.style.setProperty("--pan-y", y + "px");
      if (s !== scale.current || !drawn.current) {
        map.scale.set(s);
        markers.style.setProperty("--s", String(s));
        camera.current.placeLabels?.(s);
        scale.current = s;
        settleAt.current = performance.now() + 100;
      }
    }
    // Reuse the geometry while zooming. Bound stroke growth on long gestures,
    // then restore exact pixel widths once the last wheel event has settled.
    const s = scale.current;
    if (
      drawn.current !== s &&
      (s > drawn.current * 1.5 ||
        drawn.current > s * 1.5 ||
        performance.now() >= settleAt.current)
    ) {
      drawData(layer, rep, game, look, inkScale(s));
      drawn.current = s;
    }
    time.current += tk.deltaMS / 1000;
    const now = time.current,
      px = 1 / s;
    f.clear();
    // During zoom the cached rings can still be drawn at the previous scale.
    const ringScale = inkScale(drawn.current);
    const ringPx = 1 / ringScale;
    const inside = (site: Site) =>
      look.mode === "year"
        ? (populationRadius(rep.popAt(site.id, look.t), ringScale) -
            riskStroke) *
          ringPx
        : Infinity;
    const pulse = (
      site: Site,
      radius: number,
      width: number,
      phase: number,
      color: number,
      alpha: number,
    ) => {
      const inner = inside(site);
      if (Number.isFinite(inner)) {
        const shape = pulseGeometry(inner, width, phase);
        radius = shape.radius;
        // A light edge keeps red pulses legible over red hotspots.
        f.circle(site.x, site.y, radius).stroke({
          width: shape.width,
          color: 0xfff5de,
          alpha,
        });
        width = shape.width * 0.6;
      }
      f.circle(site.x, site.y, radius).stroke({ width, color, alpha });
    };
    if (game.office < 0)
      rep.sites.slice(0, 4).forEach((s, i) => {
        const a = (now * 0.6 + i * 0.08) % 1;
        pulse(s, 15 + a * 19, 4.5 * px, a, 0xffe6a1, 1 - a);
      });
    // New claims ping their settlement.
    let pings = 0;
    for (const q of game.queue) {
      if (game.day - q.day >= 2 || q.site === undefined || pings++ > 40)
        continue;
      const s = rep.sites[q.site],
        a = (now * 0.8 + q.id * 0.13) % 1;
      pulse(s, 4 + a * 14, 2.8 * px, a, 0xbf301e, 1 - a);
    }
    for (const e of game.active) {
      if (!e.sites) continue;
      for (const id of e.sites) {
        const s = rep.sites[id];
        const inner = inside(s);
        if (e.kind === "storm") {
          const scale = Math.min(1, inner / 59);
          for (let i = 0; i < 3; i++) {
            const x = s.x + (((i * 23 + now * 9) % 60) - 30) * scale,
              y = s.y + (-18 + Math.cos(i + now) * 4) * scale;
            f.circle(x, y, 7 * scale)
              .circle(x + 7 * scale, y - 4 * scale, 8 * scale)
              .circle(x + 14 * scale, y, 6 * scale)
              .fill({ color: 0x45596b, alpha: 0.5 });
            for (let j = 0; j < 4; j++) {
              const by = y + (7 + ((now * 40 + j * 5) % 14)) * scale;
              f.moveTo(x + j * 4 * scale, by)
                .lineTo(x + (j * 4 - 2) * scale, by + 5 * scale)
                .stroke({ color: 0x2a608b, width: 1.68 * px * scale });
            }
          }
        } else if (e.kind === "flood") {
          const a = (now * 0.5) % 1;
          const scale = Math.min(1, inner / (36 + 1.75 * px));
          const radius = (10 + a * 22) * scale;
          f.ellipse(s.x, s.y + 4 * scale, radius, radius * 0.55).stroke({
            width: 3.5 * px * scale,
            color: 0x2f6fa8,
            alpha: 1 - a,
          });
          f.ellipse(s.x, s.y + 4 * scale, 12 * scale, 6 * scale).fill({
            color: 0x3287bc,
            alpha: 0.35,
          });
        } else if (e.kind === "fire") {
          const scale = Math.min(1, inner / 25);
          for (let i = 0; i < 4; i++)
            f.circle(
              s.x + (8 + Math.sin(now * 5 + i) * 3) * scale,
              s.y - (6 + i * 3) * scale,
              (3 + Math.abs(Math.sin(now * 3 + i)) * 3) * scale,
            ).fill({ color: i % 2 ? 0xf08c00 : 0xd9480f, alpha: 0.7 });
        } else if (e.kind === "epidemic" || e.kind === "pileup") {
          if (e.kind === "epidemic" && s.kind !== "city") continue;
          pulse(
            s,
            footprint(s) + 5 + Math.sin(now * 3) * 3,
            3 * px,
            (1 + Math.sin(now * 3)) / 2,
            e.kind === "epidemic" ? 0x7d45ac : 0xe15d2f,
            0.8,
          );
        } else if (e.kind === "theft" || e.kind === "spree") {
          pulse(
            s,
            footprint(s) + 4 + Math.sin(now * 3) * 3,
            4.2 * px,
            (1 + Math.sin(now * 3)) / 2,
            0xbb4127,
            0.6,
          );
        }
      }
    }
  });
  return (
    <pixiContainer ref={container} eventMode="none">
      <pixiSprite texture={atlas} {...atlasBounds} />
      {rep.sites.slice(0, 4).map((s, i) => (
        <pixiSprite
          key={i}
          texture={icons[i]}
          x={s.x - 70}
          y={s.y - 65}
          width={140}
          height={80}
          alpha={0.75}
        />
      ))}
      {density && <pixiSprite texture={density} />}
      <pixiGraphics ref={data} draw={() => {}} />
      <pixiGraphics ref={fx} draw={() => {}} />
    </pixiContainer>
  );
}
