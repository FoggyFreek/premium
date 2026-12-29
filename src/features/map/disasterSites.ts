import type { Site } from "../../engine/republic";
import { cityLayout } from "./cityLayout";
import type { Route } from "./disasterRoutes";
import {
  contour,
  dot,
  ease,
  fill,
  ink,
  line,
  paper,
  red,
  ripple,
  seal,
  smoke,
  stroke,
  type Pen,
} from "./disasterInk";

function flame(c: Pen, x: number, y: number, h: number, t: number) {
  if (!h) return;
  const phase = t * 5;
  c.save();
  c.translate(x, y);
  c.scale(h, h * (0.95 + 0.09 * Math.sin(phase * 1.7)));
  const lean = 0.08 + 0.15 * Math.sin(phase);
  for (const [size, color] of [
    [1, "#b74925"],
    [0.71, "#e1a553"],
    [0.42, paper],
  ] as const) {
    c.save();
    c.scale(size, size);
    c.beginPath();
    c.moveTo(-0.02, 0.04);
    c.bezierCurveTo(-0.42, -0.01, -0.35, -0.32, -0.28, -0.63);
    c.quadraticCurveTo(-0.25, -0.43, -0.14, -0.43);
    c.bezierCurveTo(-0.22, -0.76, lean - 0.08, -0.78, lean, -1.13);
    c.bezierCurveTo(lean + 0.17, -0.89, 0.04, -0.73, 0.19, -0.49);
    c.quadraticCurveTo(0.26, -0.53, 0.32, -0.74);
    c.bezierCurveTo(0.33, -0.46, 0.46, 0.05, -0.02, 0.04);
    fill(c, color);
    if (size === 1) stroke(c, ink, 0.045);
    c.restore();
  }
  for (const offset of [0, 0.5]) {
    const p = (t * 0.84 + offset) % 1;
    dot(
      c,
      0.2 * Math.sin(phase + offset * 9) + p * 0.4,
      -0.78 - p * 0.86,
      0.068 - p * 0.048,
      red,
    );
  }
  c.restore();
}

function pine(c: Pen, x: number, y: number, h: number, charred: boolean) {
  line(
    c,
    [
      [x, y - h * 0.85],
      [x, y],
    ],
    ink,
    0.85,
  );
  for (let j = 0; j < 3; j++) {
    const a = y - h + j * h * 0.213,
      w = h * (0.12 + j * 0.06);
    c.beginPath();
    c.moveTo(x, a);
    c.lineTo(x + w, a + 0.4 * h);
    c.lineTo(x, a + 0.35 * h);
    c.lineTo(x - w, a + 0.4 * h);
    c.closePath();
    fill(c, charred ? "#78472b" : "#596348");
    stroke(c, ink, 0.53);
  }
}

export function wildfire(
  c: Pen,
  site: Site,
  t: number,
  px: number,
  strength: number,
) {
  const capital = site.kind === "city";
  c.save();
  c.translate(site.x, site.y);
  if (!capital && px > 1) c.scale(px, px);
  const edge = capital ? -74 : -26;
  for (let i = 0; i < 10; i++) {
    const x = edge + ((i % 5) - 2) * 8,
      y = -27 + (i % 3) * 3 + Math.floor(i / 5) * 7;
    pine(c, x, y, 12 + 4 * Math.sin(i), i % 3 === 1);
  }
  for (let i = 0; i < 5; i++) {
    const x = edge + (i - 2) * 8,
      y = -20 + 5 * Math.sin(i * 2);
    if (i % 2 === 0) smoke(c, x, y - 6, t + i, true);
    const growth = ease(strength, i * 0.08, 0.64 + i * 0.08);
    flame(c, x, y, (9 + 4 * Math.sin(i * 3.7)) * growth, t + i);
  }
  if (capital) {
    const row = cityLayout(site)[1];
    for (const [i, house] of row.slice(0, 5).entries()) {
      const x = house.x + house.w / 2 - 70,
        y = house.y - house.h - 66 - (site.id === 3 ? 10 : 0);
      if (i % 2 === 0) smoke(c, x, y - 6, t + i, true);
      flame(
        c,
        x,
        y,
        (10 + 3 * Math.sin(i * 2)) * ease(strength, 0.32 + i * 0.06),
        t + i * 0.35,
      );
    }
  } else {
    // Villages have a pin but no skyline on the printed atlas.
    for (let i = 0; i < 3; i++) {
      const x = 8 + i * 12,
        y = -23 + (i % 2) * 4;
      c.fillStyle = "#f1d39d";
      c.strokeStyle = ink;
      c.lineWidth = 0.68;
      c.fillRect(x - 6, y, 12, 10);
      c.strokeRect(x - 6, y, 12, 10);
      c.fillStyle = ink;
      c.fillRect(x - 3, y + 3, 2, 3);
      c.fillRect(x + 1, y + 4, 3, 6);
      c.beginPath();
      c.moveTo(x - 7, y);
      c.lineTo(x, y - 6);
      c.lineTo(x + 7, y);
      c.closePath();
      fill(c, "#835233");
      stroke(c, ink, 0.7);
      if (i !== 1) smoke(c, x, y - 9, t + i, true);
      flame(c, x, y - 2, (12 - i) * ease(strength, 0.32 + i * 0.1), t + i);
    }
  }
  c.restore();
}

// The theft wave links towns, while a spree has separate burglary hotspots.
export function theftWave(c: Pen, trail: Route, t: number, px: number) {
  c.save();
  c.setLineDash([4 * px, 5 * px]);
  c.lineDashOffset = -8 * t * px;
  line(c, trail.points, red, 1.8 * px);
  c.setLineDash([]);
  for (let i = 0; i < trail.points.length; i++) {
    const { x, y, angle } = trail.at((i + ((t / 4) % 1)) / trail.points.length);
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(px, px);
    c.beginPath();
    c.moveTo(6, 0);
    c.lineTo(-5, -4);
    c.lineTo(-3, 0);
    c.lineTo(-5, 4);
    c.closePath();
    fill(c, red);
    stroke(c, paper, 1);
    c.restore();
  }
  c.restore();
}

export function theft(
  c: Pen,
  site: Site,
  spree: boolean,
  t: number,
  px: number,
  strength: number,
) {
  const kind = spree ? "spree" : "theft";
  const capital = site.kind === "city";
  const unit = Math.max(0.48, Math.min(px, 1.3));
  c.save();
  c.translate(site.x, site.y);
  if (!capital) c.scale(Math.max(0.46, px), Math.max(0.46, px));
  const centers = capital ? [-31, 31] : [0];
  const y = capital ? -29 : -23;
  for (const x of centers) {
    const growth = x > 0 ? ease(strength, 0.28) : strength;
    if (!growth) continue;
    const size = (capital ? unit : 1) * growth;
    contour(
      c,
      x,
      y,
      (capital ? 25 : 20) * growth,
      (capital ? 16 : 12) * growth,
      x < 0 ? -0.47 : 0.38,
      red,
      t,
      size,
    );
    for (const side of [-1, 1]) {
      const u = x + side * (capital ? 12 : 9) * growth,
        w = y + side * (x < 0 ? -5 : 5) * growth;
      const phase = t * 0.51 + site.id * 0.31 + side * 0.27 + 1;
      ripple(c, u, w, 19 * size, red, phase);
      dot(c, u, w, (4 + Math.sin(phase * 6.28)) * size, red, paper, 1.5 * size);
    }
    seal(
      c,
      kind,
      x + (capital ? Math.sign(x) * 13 * growth : 0),
      y + 5 * growth,
      (capital ? 12 : 9) * size,
      red,
    );
  }
  c.restore();
}
