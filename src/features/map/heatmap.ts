import { familyIndex, type Family, type Republic } from "../../engine/republic";
import { ring } from "../../engine/geo";
import { siteColour, smallSample, type DemographicData } from "./demographics";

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

export function densityField(rep: Republic, stat: Family, t: number) {
  const counts = rep.counts[familyIndex[stat]];
  return weightedField(rep, (id) => counts[id][t]);
}

export function weightedField(rep: Republic, amount: (id: number) => number) {
  const values = new Float32Array(width * height);
  // Scale each layer to its busiest settlement.
  let peak = 1;
  for (const s of rep.sites) {
    const count = amount(s.id),
      cx = Math.round(s.x),
      cy = Math.round(s.y);
    if (!count) continue;
    peak = Math.max(peak, count);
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

export function heatmap(
  rep: Republic,
  source: Family | DemographicData,
  t: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  if (typeof source !== "string" && source.filter.mode === "concentration") {
    // A percentage is local. Adding adjacent towns would inflate it.
    for (const { id, x, y } of rep.sites) {
      const color = siteColour(source, id);
      if (!color) continue;
      const r = smallSample(source.sites[id].sample) ? 20 : 39;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.38, color + "da");
      gradient.addColorStop(1, color + "00");
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  } else {
    const field =
      typeof source === "string"
        ? densityField(rep, source, t)
        : weightedField(rep, (id) => source.sites[id].amount);
    paintDensity(ctx, field);
  }
  const outline = new Path2D();
  for (const [x, y] of ring("west", "north", "east", "south"))
    outline.lineTo(x, y);
  outline.closePath();
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = "#000";
  ctx.fill(outline);
  return canvas;
}

function paintDensity(
  ctx: CanvasRenderingContext2D,
  { values, peak }: ReturnType<typeof weightedField>,
) {
  const pixels = ctx.createImageData(width, height);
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
}
