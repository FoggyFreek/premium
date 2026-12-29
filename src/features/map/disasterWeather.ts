import type { Point } from "../../engine/geo";
import type { Site } from "../../engine/republic";
import {
  blue,
  contour,
  ease,
  fill,
  ink,
  line,
  paper,
  seal,
  stroke,
  type Pen,
} from "./disasterInk";
import type { Route } from "./disasterRoutes";

function cloud(c: Pen, x: number, y: number, scale: number, growth: number) {
  if (!growth) return;
  c.save();
  // Wisps gather into the bank from both sides and lift as they disperse.
  c.translate(x * (1 + 0.6 * (1 - growth)), y - 40 * (1 - growth));
  c.scale(scale * (0.36 + 0.64 * growth), scale * growth);
  c.beginPath();
  c.moveTo(-65, 10);
  c.quadraticCurveTo(-87, -2, -67, -14);
  c.quadraticCurveTo(-59, -21, -47, -17);
  c.quadraticCurveTo(-47, -40, -23, -40);
  c.quadraticCurveTo(-8, -61, 14, -45);
  c.quadraticCurveTo(35, -43, 34, -30);
  c.quadraticCurveTo(65, -39, 65, -14);
  c.quadraticCurveTo(93, 0, 66, 10);
  c.closePath();
  fill(c, "#7c898a");
  stroke(c, ink, 1.8);
  c.clip();
  c.translate(-3, -8);
  fill(c, "#a8b0a7");
  c.translate(3, 8);
  c.beginPath();
  for (let i = -85; i < 100; i += 6) {
    c.moveTo(i, -12 - 6 * Math.sin(i * 0.09));
    c.lineTo(i - 12, 16);
  }
  stroke(c, ink, 1);
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    c.arc(-43 + j * 36, -13 - 8 * Math.sin(j * 1.7), 15, 3.8, 5.8);
    stroke(c, "#444b48", 1.3);
  }
  c.restore();
}

export function storm(
  c: Pen,
  site: Site,
  t: number,
  px: number,
  lead: boolean,
  strength: number,
) {
  const capital = site.kind === "city";
  const scale = capital
    ? Math.max(0.32, px * 0.28)
    : Math.max(lead ? 0.23 : 0.115, px * (lead ? 0.21 : 0.12));
  c.save();
  c.translate(site.x, site.y - (capital ? 0 : 8 * px));
  c.scale(scale, scale);
  const rain = ease(strength, 0.36, 1);
  const wash = 0.45 + 0.55 * rain;
  c.save();
  c.globalAlpha *= rain;
  contour(
    c,
    0,
    -94,
    190 * wash,
    85 * wash,
    -0.13,
    blue,
    t,
    Math.min(3, px / scale),
  );
  // Stable raindrop lanes with independent offsets. No simulation draws.
  for (let i = 0; i < (capital || lead ? 100 : 22); i++) {
    const p = (i * 0.618 + t * 0.94) % 1,
      x = ((i * 89) % 330) - 145 - p * 48,
      y = -146 + p * 140;
    c.globalAlpha = strength * rain * 0.88 * Math.sin(Math.PI * p);
    line(
      c,
      [
        [x, y],
        [x - 5 * rain, y + 13 * rain],
      ],
      i % 4 ? blue : paper,
      capital ? 2 : 3.4,
    );
  }
  c.restore();
  const phase = (t * 0.42) % 1;
  if (phase < 0.26) {
    c.save();
    c.globalAlpha *= ease(strength, 0.7) * Math.min(1, (0.26 - phase) * 7);
    c.translate(Math.floor(t * 0.42) % 2 ? 95 : -90, -145);
    c.beginPath();
    for (const [x, y] of [
      [0, 0],
      [-22, 44],
      [-5, 42],
      [-21, 84],
      [18, 30],
      [-4, 34],
      [13, 0],
    ])
      c.lineTo(x, y);
    c.closePath();
    fill(c, "#ffdc62");
    stroke(c, ink, 2.4);
    c.restore();
  }
  cloud(c, -104 + Math.sin(t * 0.6) * 15, -143, 0.94, ease(strength, 0, 0.75));
  cloud(
    c,
    94 + Math.sin(t * 0.48) * 20,
    -138,
    1.04,
    ease(strength, 0.08, 0.88),
  );
  cloud(c, Math.sin(t * 0.65) * 16, -158, 1.22, ease(strength, 0.18, 1));
  c.globalAlpha *= rain;
  if (capital || lead)
    seal(
      c,
      "storm",
      0,
      -158,
      Math.min(42, Math.max(16, (14 * px) / scale)),
      blue,
    );
  c.restore();
}

export function flood(
  c: Pen,
  river: Route,
  sites: Site[],
  t: number,
  px: number,
  strength: number,
) {
  const width = (12 + 1.6 * Math.sin(t * 1.7)) * strength;
  const spread = ease(strength, 0.2);
  c.save();
  c.globalAlpha *= spread;
  for (const s of sites) {
    const capital = s.kind === "city";
    contour(
      c,
      s.x,
      s.y - (capital ? 15 : 5),
      (capital ? 63 : 23) * spread,
      (capital ? 27 : 16) * spread,
      0.23,
      blue,
      t,
      px,
    );
  }
  c.restore();
  const steps = Math.ceil(river.length / 3);
  const banks: Point[] = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps; i++) {
      const p = side === 1 ? i / steps : 1 - i / steps;
      const { x, y, angle } = river.at(p);
      const offset =
        side *
        width *
        (1 + 0.24 * Math.sin(52 * p + side) + 0.1 * Math.sin(133 * p + t)) *
        Math.min(1, p * 12, (1 - p) * 12);
      banks.push([x - Math.sin(angle) * offset, y + Math.cos(angle) * offset]);
    }
  }
  line(c, banks, paper, 3 * px);
  stroke(c, blue, px);
  fill(c, "#5292a7ad");
  c.save();
  c.clip();
  line(c, river.points, "#426f8388", width * 0.8);
  for (let i = 0; i < river.length * 0.34; i++) {
    const p = (i * 0.618 + (t * 10) / river.length) % 1;
    const { x, y, angle } = river.at(p),
      offset = Math.sin(i * 31) * width * 0.9;
    c.save();
    c.translate(x - Math.sin(angle) * offset, y + Math.cos(angle) * offset);
    c.rotate(angle);
    const h = Math.sin(t * 3 + i) * 0.76;
    line(
      c,
      [
        [-3, 0],
        [-1, h],
        [1, -h],
        [3, 0],
      ],
      i % 3 ? paper : blue,
      Math.max(0.45, px),
    );
    c.restore();
  }
  c.restore();
  for (const s of sites)
    if (s.kind === "city" || sites.length === 1) {
      const r = Math.max(6, 13 * px);
      seal(c, "flood", s.x + Math.max(18, 2 * r), s.y - 11, r, blue);
    }
}
