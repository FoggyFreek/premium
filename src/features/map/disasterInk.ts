import type { Point } from "../../engine/geo";

export type Pen = CanvasRenderingContext2D;
// Smoothstep over a subinterval for details that arrive late and clear first.
export function ease(value: number, start = 0, end = 1) {
  const p = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return p * p * (3 - 2 * p);
}

export const ink = "#392c23",
  paper = "#ffefcb",
  red = "#a62919",
  blue = "#31576a",
  plum = "#77394c";

export function stroke(c: Pen, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function fill(c: Pen, color: string) {
  c.fillStyle = color;
  c.fill();
}
export function line(c: Pen, points: Point[], color: string, width: number) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  stroke(c, color, width);
}
export function dot(
  c: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  border?: string,
  width = 1,
) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  fill(c, color);
  if (border) stroke(c, border, width);
}
export function ripple(
  c: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  time: number,
) {
  const phase = time % 1;
  c.save();
  c.globalAlpha *= 1 - phase;
  c.beginPath();
  c.arc(x, y, r * (0.5 + 0.7 * phase), 0, Math.PI * 2);
  stroke(c, color, r * 0.1);
  c.restore();
}

// Hand-inked pictograms sit inside a seal like the atlas pins.
const glyphs = {
  storm:
    "M-7 2 C-12 0 -9 -6 -5 -5 C-3 -12 6 -10 6 -5 C11 -4 10 2 7 2 M1 -3 L-3 4 H2 L-2 10",
  flood:
    "M-9 -5 q3 -3 6 0 t6 0 t6 0 M-9 0 q3 -3 6 0 t6 0 t6 0 M-9 5 q3 -3 6 0 t6 0 t6 0",
  spree: "M-6 -1 H6 V8 H-6 Z M-4 -1 V-5 A4 4 0 0 1 4 -5 M0 3 V5",
  theft:
    "M-3 4 a4 4 0 1 1 -8 0 a4 4 0 1 1 8 0 M11 4 a4 4 0 1 1 -8 0 a4 4 0 1 1 8 0 M-7 4 L-3 -4 H4 L0 4 H-7 M7 4 L3 -8 H6 M-5 -5 H-1",
  epidemic:
    "M10 -10 Q6 -11 1 -5 L-8 -7 L-10 -5 L-3 0 L-7 5 L-10 5 L-5 10 L-5 7 L0 3 L5 10 L7 8 L5 -1 Q11 -7 10 -10 Z",
};
const stamps = new Map<string, Path2D>();
export function seal(
  c: Pen,
  kind: keyof typeof glyphs,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  let mark = stamps.get(kind);
  if (!mark) {
    mark = new Path2D(glyphs[kind]);
    stamps.set(kind, mark);
  }
  c.save();
  c.translate(x, y);
  c.scale(r / 16, r / 16);
  dot(c, 0, 0, 16, color, paper, 2);
  c.strokeStyle = paper;
  c.lineWidth = 2;
  c.stroke(mark);
  c.restore();
}

// A translucent wash, moving contour line and clipped copperplate hatching.
export function contour(
  c: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  angle: number,
  color: string,
  time: number,
  px: number,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const outline = new Path2D();
  for (let i = 0; i < 56; i++) {
    const a = (2 * Math.PI * i) / 56,
      r =
        1 +
        0.09 * Math.sin(5 * a + 0.6 * time) +
        0.06 * Math.cos(3 * a - 0.7 * time) +
        0.02 * Math.sin(9 * a);
    outline.lineTo(rx * Math.cos(a) * r, ry * Math.sin(a) * r);
  }
  outline.closePath();
  c.fillStyle = color + "24";
  c.fill(outline);
  c.strokeStyle = paper;
  c.lineWidth = 3 * px;
  c.stroke(outline);
  c.strokeStyle = color;
  c.lineWidth = 1.55 * px;
  c.stroke(outline);
  c.clip(outline);
  c.save();
  c.scale(0.81, 0.81);
  c.lineDashOffset = -time * 9 * px;
  c.setLineDash([6 * px, 5 * px]);
  c.stroke(outline);
  c.restore();
  c.beginPath();
  const edge = 1.3 * (rx + ry);
  for (let u = -edge; u < edge; u += Math.max(3, 8 * px)) {
    c.moveTo(u, -1.3 * ry);
    c.lineTo(u - ry, 1.3 * ry);
  }
  stroke(c, color + "91", px);
  c.restore();
}

export function smoke(
  c: Pen,
  x: number,
  y: number,
  t: number,
  etched: boolean,
) {
  for (let i = 0; i < 7; i++) {
    const p = (i / 7 + t * 0.29) % 1,
      r = 2 + 5 * p,
      u = x + p * (14 * p + 2 * Math.sin(8 * p + t)),
      v = y - p * 32;
    c.save();
    c.globalAlpha *= (1 - p) * 0.9;
    dot(c, u, v, r, etched ? "#dfcfaf" : "#6a574a", ink, 0.36);
    if (etched)
      for (let j = -1; j < 3; j++)
        line(
          c,
          [
            [u + r * (j * 0.25 - 0.67), v + r * 0.32],
            [u + r * (j * 0.25 - 0.11), v - r * 0.38],
          ],
          ink,
          0.33,
        );
    c.restore();
  }
}
