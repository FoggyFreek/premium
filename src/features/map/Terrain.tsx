import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { extend, useApplication, useTick } from "@pixi/react";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { getLanguage } from "../../lib/i18n";
import { atlasBounds, printAtlas } from "./atlas";
import { game } from "../../stores/game";
import { random } from "../../engine/model";
import { republic, type Republic, type Site } from "../../engine/republic";
import {
  type Look,
  populationRadius,
  riskStroke,
  pulseGeometry,
} from "./statistics";
import { drawData } from "./drawing";
import { heatmap } from "./heatmap";
import { disasterLayer } from "./disasters";
import { cityLayout } from "./cityLayout";

extend({ Container, Graphics, Sprite });

// Two stone faces, arched openings and a short pyramidal roof as in the harbour photo.
function saltmereBellTower(c: CanvasRenderingContext2D, ink: string) {
  c.fillStyle = "#f8eaca";
  c.fillRect(52, 22, 14, 30);
  c.fillStyle = "#b39b7b";
  c.fillRect(52, 22, 7, 30);
  c.strokeRect(52, 22, 14, 30);
  c.fillStyle = ink;
  for (const x of [55.5, 62.5]) {
    c.beginPath();
    c.arc(x, 27, 1.8, Math.PI, 0);
    c.lineTo(x + 1.8, 31);
    c.lineTo(x - 1.8, 31);
    c.fill();
  }
  c.fillRect(51.5, 32, 15, 1);
  c.fillRect(62, 36, 1.5, 3);
  c.beginPath();
  c.moveTo(51, 22);
  c.lineTo(59, 12);
  c.lineTo(67, 22);
  c.closePath();
  c.fillStyle = "#635240";
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(59, 13);
  c.lineTo(66, 21.5);
  c.lineTo(59, 21.5);
  c.fillStyle = "#c5ac86";
  c.fill();
}

function inkCity(site: Site) {
  const i = site.id;
  const s = document.createElement("canvas");
  s.width = 420;
  s.height = 240;
  const c = s.getContext("2d")!;
  c.scale(3, 3);
  // Keep Saltmere's lower waterfront visible above its population ring.
  if (i === 3) c.translate(0, -10);
  const ink = "#393225";
  c.strokeStyle = ink;
  c.lineWidth = 0.85;
  for (const [row, buildings] of cityLayout(site).entries()) {
    for (const { x, y, w, h } of buildings) {
      c.fillStyle = "#f0daae";
      c.fillRect(x, y - h, w, h);
      c.strokeRect(x, y - h, w, h);
      c.fillStyle = "#635240";
      c.fillRect(x + w * 0.6, y - h, w * 0.4, h);
      c.beginPath();
      c.moveTo(x - 1, y - h);
      if (i === 3 && row === 0) {
        c.lineTo(x - 1, y - h - 2);
        c.lineTo(x + w + 1, y - h - 2);
      } else c.lineTo(x + w * 0.45, y - h - 5);
      c.lineTo(x + w + 1, y - h);
      c.closePath();
      c.fill();
      c.stroke();
      for (let a = 2; a < h - 2; a += 4) c.fillRect(x + 2, y - h + a, 1.3, 2);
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
        const smoke = { rng: 123875 + i * 342 };
        for (let a = 0; a < 15; a++) {
          c.fillStyle = "#433c3460";
          c.beginPath();
          c.arc(88 + a * 1.7, 6 - a * 0.24, 1 + random(smoke) * 2, 0, 7);
          c.fill();
        }
      } else if (i === 2) {
        box(65, 19, 10, 31);
        c.beginPath();
        c.moveTo(63, 20);
        c.lineTo(70, 0);
        c.lineTo(77, 20);
        c.fill();
        box(83, 26, 8, 22);
        c.beginPath();
        c.moveTo(82, 26);
        c.lineTo(87, 9);
        c.lineTo(92, 26);
        c.fill();
      } else if (i === 3) saltmereBellTower(c, ink);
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
  disasters,
  phone,
}: {
  rep: Republic;
  look: Look;
  stamp: number;
  camera: { current: Camera };
  disasters: { current: HTMLCanvasElement | null };
  phone?: boolean;
}) {
  const { app } = useApplication();
  const drawDisasters = useMemo(
    () => disasterLayer(republic(rep.seed)),
    [rep.seed],
  );
  const fx = useRef<Graphics>(null),
    data = useRef<Graphics>(null),
    container = useRef<Container>(null),
    time = useRef(0);
  const icons = useMemo(() => rep.sites.slice(0, 4).map(inkCity), [rep.sites]);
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
    if (disasters.current)
      drawDisasters(
        disasters.current,
        game.active,
        now,
        map.x,
        map.y,
        s,
        app.screen.width,
        app.screen.height,
        !!pending,
      );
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
