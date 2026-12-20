import { familyIndex, type Republic } from "../../engine/republic";
import type { Stat } from "./statistics";
import { ring } from "../../engine/geo";

// Relative density in map space. The same kernel, radius and
// colour ramp apply to every settlement and year, independent of the book.
const sigma = 21;
const radius = 4 * sigma;
const weights = Array.from({ length: radius * 2 + 1 }, (_, i) =>
  Math.exp(-0.5 * ((i - radius) / sigma) ** 2),
);
const width = 1200,
  height = 800;
const stops = [
  [0, 255, 235, 150, 0],
  [0.1, 255, 229, 125, 55],
  [0.24, 255, 201, 72, 126],
  [0.42, 254, 143, 41, 169],
  [0.6, 234, 72, 27, 186],
  [0.8, 182, 32, 55, 195],
  [1, 101, 12, 65, 215],
];
export const densityRamp = stops
  .map(([v, r, g, b, a]) => `rgba(${r},${g},${b},${a / 255}) ${v * 100}%`)
  .join(", ");
// Precompute the legend's colour ramp once, outside the pixel loop.
const colours = new Uint8ClampedArray(1024 * 4);
for (let i = 0; i < 1024; i++) {
  const v = i / 1023,
    right = stops.findIndex(([s], j) => j > 0 && s >= v);
  const a = stops[right - 1],
    b = stops[right],
    f = (v - a[0]) / (b[0] - a[0]);
  for (let k = 0; k < 4; k++)
    colours[4 * i + k] = a[k + 1] * (1 - f) + b[k + 1] * f;
}

export function densityField(rep: Republic, stat: Stat, t: number) {
  const values = new Float32Array(width * height);
  const counts = stat === "population" ? null : rep.counts[familyIndex[stat]];
  // Incident totals vary widely by category. Scale each year's volume to
  // its busiest settlement, keeping the population scale fixed over time.
  let peak = counts ? 1 : 1_000_000;
  for (const s of rep.sites) {
    const count = counts ? counts[s.id][t] : rep.popAt(s.id, t),
      cx = Math.round(s.x),
      cy = Math.round(s.y);
    if (!count) continue;
    if (counts) peak = Math.max(peak, count);
    for (
      let y = Math.max(0, cy - radius);
      y <= Math.min(height - 1, cy + radius);
      y++
    ) {
      const row = count * weights[y - cy + radius];
      for (
        let x = Math.max(0, cx - radius);
        x <= Math.min(width - 1, cx + radius);
        x++
      )
        values[y * width + x] += row * weights[x - cx + radius];
    }
  }
  return { values, peak };
}

export function heatmap(rep: Republic, stat: Stat, t: number) {
  const { values, peak } = densityField(rep, stat, t);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!,
    pixels = ctx.createImageData(width, height);
  // Log scaling keeps small settlements visible beside the largest cities.
  const factor = 1023 / Math.log1p(40);
  for (let i = 0; i < values.length; i++) {
    if (values[i] < peak / 10000) continue;
    const c =
      4 *
      Math.min(1023, Math.round(Math.log1p((40 * values[i]) / peak) * factor));
    for (let k = 0; k < 4; k++) pixels.data[4 * i + k] = colours[c + k];
  }
  ctx.putImageData(pixels, 0, 0);
  const outline = new Path2D();
  for (const [x, y] of ring("west", "north", "east", "south"))
    outline.lineTo(x, y);
  outline.closePath();
  ctx.globalCompositeOperation = "destination-in";
  ctx.fill(outline);
  return canvas;
}
