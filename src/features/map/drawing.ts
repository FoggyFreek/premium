import { Graphics } from "pixi.js";
import type { Game } from "../../engine/model";
import { published, type Republic, type Hazard } from "../../engine/republic";
import { floodPlain, province, provinceRings, rivers } from "../../engine/geo";
import {
  footprint,
  type Look,
  known,
  nationalValue,
  value,
  hex,
  diverge,
  bin,
  trendOf,
} from "./statistics";
import { dots } from "./dots";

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

// Deterministic position of a household inside its settlement.
function spot(rep: Republic, site: number, id: number) {
  const s = rep.sites[site],
    u = ((Math.imul(id + 1, 0x9e3779b1) >>> 0) % 10007) / 10007,
    v = ((Math.imul(id + 7, 0x85ebca6b) >>> 0) % 10009) / 10009,
    d = footprint(s) * Math.sqrt(u),
    a = v * Math.PI * 2;
  return [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.8];
}

// Everything data-driven on the map, in map units; redrawn when the view or data changes.
export function drawData(gr: Graphics, rep: Republic, g: Game, look: Look, s: number) {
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
