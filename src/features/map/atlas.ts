import {
  type Point,
  ring,
  provinceRings,
  borderKeys,
  islands,
  ranges,
  forests,
  rivers,
} from "../../engine/geo";
import { type Republic, foreign } from "../../engine/republic";
import { random } from "../../engine/model";

import { getLanguage, translator, type Language } from "../../lib/i18n";
const tr = translator("map");

export const fills = ["#dba898", "#debb79", "#a9b88e", "#96b2bd"];
// Extra sea east of Valdoria lets players pull Brennick clear of the details panel.
export const atlasBounds = { x: -200, y: -150, width: 1700, height: 1100 };

const scale = 2;
const ink = "#39362a",
  paper = "#f2e7ca";
function shape(points: Point[], close = true) {
  const p = new Path2D();
  points.forEach(([x, y]) => p.lineTo(x, y));
  if (close) p.closePath();
  return p;
}
function path(...keys: string[]) {
  return shape(ring(...keys), false);
}
export const provinces = provinceRings.map((r) => shape(r));

const mainland = path("land", "north", "east", "south");
mainland.closePath();

function brushes(c: CanvasRenderingContext2D) {
  function stroke(p: Path2D, color: string, w = 1, dash: number[] = []) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.setLineDash(dash);
    c.stroke(p);
    c.setLineDash([]);
  }
  function line(points: Point[], color = ink, w = 1, dash: number[] = []) {
    const p = new Path2D();
    points.forEach(([x, y]) => p.lineTo(x, y));
    stroke(p, color, w, dash);
  }
  function fill(p: Path2D, color: string) {
    c.fillStyle = color;
    c.fill(p);
  }

  return { stroke, line, fill };
}

// The fixed artwork ends at the rivers. Keep the vector source for regenerating
// terrain.webp and for visits where the background download hasn't finished.
function drawTerrain(c: CanvasRenderingContext2D) {
  const { x: left, y: top, width, height } = atlasBounds;
  const { stroke, line, fill } = brushes(c);
  const water = "#a9c1be";
  const seed = { rng: 934 };
  const rnd = () => random(seed);
  c.fillStyle = water;
  c.fillRect(left, top, width, height);
  for (let i = left - height; i < left + width; i += 5)
    line(
      [
        [i, top + height],
        [i + height, top],
      ],
      "#476e6a51",
      0.7,
    );
  for (let i = 0; i < 5300; i++) {
    const x = rnd() * width + left,
      y = rnd() * height + top;
    line(
      [
        [x, y],
        [x + 5 + rnd() * 22, y],
      ],
      rnd() > 0.5 ? "#f7f3d961" : "#41696544",
      0.6,
    );
  }
  for (const p of [mainland, ...islands.map((i) => shape(i))]) {
    c.lineJoin = "round";
    for (let i = 6; i > 0; i--) {
      stroke(p, "#435f5770", i * i * 1.6 + 1);
      stroke(p, i > 2 ? water : "#d8dac1", i * i * 1.6);
    }
    stroke(p, "#faf1d5", 4);
    fill(p, "#e1d7b8");
  }
  fill(path("land", "-west"), "#e5dabf");
  provinces.forEach((p, i) => {
    fill(p, fills[i]);
    c.save();
    c.clip(p);
    stroke(p, "#5e3d2820", 16);
    stroke(p, "#64380f23", 7);
    for (let j = 0; j < 800; j++) {
      const x = rnd() * 1100,
        y = rnd() * 700;
      const grad = c.createRadialGradient(x, y, 0, x, y, 15 + 50 * rnd());
      grad.addColorStop(0, rnd() > 0.55 ? "#fff5b927" : "#5f44110e");
      grad.addColorStop(1, "#ffeecc00");
      c.fillStyle = grad;
      c.fillRect(x - 70, y - 70, 140, 140);
    }
    c.restore();
  });
  // Survey lines, agricultural fields and relief.
  for (let i = top; i < left + width; i += 100) {
    line(
      [
        [i, top],
        [i, top + height],
      ],
      "#65583832",
      0.7,
    );
    line(
      [
        [left, i],
        [left + width, i],
      ],
      "#65583832",
      0.7,
    );
    for (let j = 50; j < 920; j += 100) {
      line(
        [
          [i - 3, j],
          [i + 3, j],
        ],
        "#65583880",
        0.8,
      );
      line(
        [
          [i, j - 3],
          [i, j + 3],
        ],
        "#65583880",
        0.8,
      );
    }
  }
  c.save();
  c.clip(mainland);
  for (let i = 0; i < 1000; i++) {
    const x = rnd() * 1070,
      y = rnd() * 720;
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * 3);
    const w = 4 + 12 * rnd();
    for (let j = 0; j < 5; j++)
      line(
        [
          [0, j * 2],
          [w, j * 2],
        ],
        "#67472226",
        0.65,
      );
    c.restore();
  }
  function tree(x: number, y: number, h: number) {
    const p = new Path2D();
    p.moveTo(x, y - h);
    for (const dir of [1, -1]) {
      for (let j = 1; j <= 3; j++) {
        p.lineTo(x + h * dir * j * 0.088, y - h + 0.26 * h * j);
        p.lineTo(x + h * dir * j * 0.045, y - h + 0.23 * h * j);
      }
      p.lineTo(x, y - h * 0.13);
      p.closePath();
    }
    fill(p, "#495536aa");
    stroke(p, "#343c2caa", 0.5);
    line(
      [
        [x, y - h * 0.85],
        [x, y],
      ],
      "#343c2ca0",
      0.7,
    );
  }
  for (const [x, y, w, h, n] of forests) {
    const trees: Point[] = [];
    for (let j = 0; j < n; j++) {
      const a = rnd() * 6.28,
        r = Math.sqrt(rnd());
      trees.push([x + r * Math.cos(a) * w, y + r * Math.sin(a) * h]);
    }
    trees
      .sort((a, b) => a[1] - b[1])
      .forEach(([x, y]) => tree(x, y, 4 + 8 * rnd()));
  }
  function mountain(x: number, y: number, h: number) {
    const w = h * (0.75 + rnd() * 0.6);
    const ridge: Point[] = [
      [x - w, y],
      [x - w * 0.72, y - h * 0.22],
      [x - w * 0.58, y - h * 0.48],
      [x - w * 0.47, y - h * 0.4],
      [x - w * 0.17, y - h * 0.84],
      [x, y - h],
      [x + w * 0.31, y - h * 0.6],
      [x + w * 0.42, y - h * 0.64],
      [x + w * 0.63, y - h * 0.29],
      [x + w, y],
    ];
    const p = new Path2D();
    ridge.forEach((pt) => p.lineTo(...pt));
    const wash = c.createLinearGradient(x, y - h, x, y);
    wash.addColorStop(0, "#fbf2da");
    wash.addColorStop(0.7, "#c9bb90");
    wash.addColorStop(1, "#a08c5600");
    c.fillStyle = wash;
    c.fill(p);
    stroke(p, "#493f2cc9", 0.95);
    line(
      [
        [x, y - h],
        [x - 0.12 * w, y - h * 0.62],
        [x + 0.05 * w, y - h * 0.52],
        [x - w * 0.23, y - h * 0.17],
      ],
      "#594831b0",
      0.75,
    );
    for (let i = 0; i < 17; i++) {
      const t = rnd() * 0.8,
        u = (0.7 - t) * rnd();
      line(
        [
          [x + t * w * 0.85, y - h * (0.92 - t)],
          [x + t * w * 0.85 + u * w * 0.34, y - h * (0.92 - t - u)],
        ],
        "#403a29b8",
        0.8,
      );
    }
    for (let i = 0; i < 5; i++) {
      const t = rnd() * 0.55;
      line(
        [
          [x - t * w, y - h * (0.94 - t * 1.35)],
          [x - (t + 0.18) * w, y - h * (0.58 - t)],
        ],
        "#51422f82",
        0.6,
      );
    }
  }
  const peaks: number[][] = [];
  for (const [x, y, dx, dy, n] of ranges) {
    for (let i = 0; i < n; i++) {
      const t = rnd();
      peaks.push([x + t * dx, y + t * dy + rnd() * 55, 13 + rnd() * 31]);
    }
  }
  peaks.sort((a, b) => a[1] - b[1]).forEach(([x, y, h]) => mountain(x, y, h));
  function river(d: string, w = 2) {
    const p = new Path2D(d);
    stroke(p, "#fff2cd8a", w + 1.6);
    stroke(p, "#527f87", w);
    stroke(p, "#a7c7c9", w * 0.45);
  }
  for (const r of rivers) river(r.d, r.width);

  c.restore();
  return seed.rng;
}

// The original paper grain followed the last terrain draw, independently of
// the game seed. Keep the xorshift state local for the 7.48 million pixels.
export const grainSeed = 1694257993;
export function addGrain(data: Uint8ClampedArray, x: number) {
  for (let i = 0; i < data.length; i += 4) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    const n = (x >>> 0) * (28 / 4294967296) - 14;
    data[i] += n;
    data[i + 1] += n;
    data[i + 2] += n;
  }
}

let terrain: HTMLImageElement | undefined;
export async function preloadTerrain() {
  const image = new Image();
  image.src = new URL("./terrain.webp", import.meta.url).href;
  try {
    await image.decode();
    if (
      image.naturalWidth === atlasBounds.width * scale &&
      image.naturalHeight === atlasBounds.height * scale
    ) {
      terrain = image;
      return true;
    }
  } catch {
    // The vector source can also handle offline play and unsupported codecs.
  }
  return false;
}

function createSheet() {
  const { x: left, y: top, width, height } = atlasBounds;
  const sheet = document.createElement("canvas");
  sheet.width = width * scale;
  sheet.height = height * scale;
  const c = sheet.getContext("2d")!;
  c.scale(scale, scale);
  c.translate(-left, -top);

  return c;
}

export function terrainSource() {
  const c = createSheet();
  const rng = drawTerrain(c);
  return { sheet: c.canvas, rng };
}

let last:
  { seed: number; language: Language; sheet: HTMLCanvasElement } | undefined;
export function printAtlas(rep: Republic) {
  const language = getLanguage();
  if (last?.seed === rep.seed && last.language === language) return last.sheet;
  const sheet = renderAtlas(rep, terrain);
  last = { seed: rep.seed, language, sheet };
  return sheet;
}

export function renderAtlas(rep: Republic, base?: HTMLImageElement) {
  const c = createSheet();
  const sheet = c.canvas;
  const { stroke, line, fill } = brushes(c);
  if (base) {
    const { x, y, width, height } = atlasBounds;
    c.drawImage(base, x, y, width, height);
  } else drawTerrain(c);
  c.lineJoin = "round";
  c.save();
  c.clip(mainland);
  function oval(x: number, y: number, r: number, color: string, h = r) {
    const p = new Path2D();
    p.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
    fill(p, color);
  }
  function label(
    txt: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    spacing = 0,
    font = '"IM Fell English SC"',
    halo = 0,
  ) {
    c.font = size + "px " + font;
    c.textAlign = "center";
    c.letterSpacing = spacing + "px";
    c.lineJoin = "round";
    if (halo) {
      c.lineWidth = halo;
      c.strokeStyle = "#f7edce90";
      c.strokeText(txt, x, y);
    }
    c.fillStyle = color;
    c.fillText(txt, x, y);
    c.letterSpacing = "0px";
  }
  // Roads from the republic's network: trunk roads between towns, lanes to villages.
  for (const road of rep.roads) {
    const p = shape(road.path, false);
    if (road.trunk) {
      stroke(p, "#86532eaf", 3);
      stroke(p, "#ffecbb", 1.65);
      stroke(p, "#795338af", 0.65, [3, 4]);
    } else {
      stroke(p, "#86532e80", 1.7);
      stroke(p, "#f6e3b5", 0.8);
    }
  }
  c.restore();
  for (const key of borderKeys) {
    stroke(path(key), "#f8eaca9c", 3);
    stroke(path(key), "#513f2a", 1.7, [6, 4]);
  }
  stroke(mainland, "#494436", 1.6);
  stroke(path("west"), "#fff1c8b3", 5);
  stroke(path("west"), "#483625", 2.4, [8, 3, 2, 3]);
  islands.forEach((p) => stroke(shape(p), "#4c4936", 1.3));
  // Towns across the border: engraved, outside the statistics.
  for (const [name, x, y] of foreign) {
    oval(x, y, 3.8, ink);
    oval(x, y, 2.4, paper);
    label(name, x, y + 17, 14, ink, 0.2, '"IM Fell English SC"', 2.3);
  }
  // River names, set along the water.
  for (const r of rivers) {
    const k = Math.floor(r.points.length * 0.42),
      [ax, ay] = r.points[k],
      [bx, by] = r.points[k + 3];
    let angle = Math.atan2(by - ay, bx - ax);
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    c.save();
    c.translate(ax, ay);
    c.rotate(angle);
    label(r.name, 0, -6, 12, "#2f5a63", 1.5, '"IM Fell English SC"', 2);
    c.restore();
  }
  function region(name: string, x: number, y: number, angle = 0, size = 23) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    label(name, 0, 0, size, "#3b3125d9", 3.3, '"IM Fell English SC"', 2);
    c.restore();
  }
  region("HIGHFOLD", 438, 298, -0.09);
  region("BRENNICK", 699, 279, -0.035, 19);
  region(tr("AUREL DISTRICT"), 627, 527, 0.045, 22);
  region(tr("SALTMERE COAST"), 323, 462, -0.17, 20);
  region("VORANIA", 115, 275, 0.2, 22);
  c.save();
  c.translate(1023, 466);
  c.rotate(-0.27);
  label(tr("Argent Sea"), 0, 0, 37, "#385960", 5);
  c.restore();
  // Engraved compass and wind lines.
  c.save();
  c.translate(1049, 135);
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16);
    line(
      [
        [0, 37],
        [0, i % 4 === 0 ? 48 : 41],
      ],
      ink,
      0.8,
    );
  }
  for (const r of [29, 36, 42]) {
    const p = new Path2D();
    p.arc(0, 0, r, 0, Math.PI * 2);
    stroke(p, ink, 0.9);
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    const h = i % 2 ? 54 : 36;
    for (const dir of [1, -1]) {
      const p = new Path2D();
      p.moveTo(0, 0);
      p.lineTo(dir * 7, -7);
      p.lineTo(0, -h);
      p.closePath();
      fill(p, dir === 1 ? paper : ink);
      stroke(p, ink, 1);
    }
  }
  oval(0, 0, 6, ink);
  oval(0, 0, 4, paper);
  label("N", 0, -57, 19);
  label(tr("S"), 0, 69, 15);
  label(tr("E"), 63, 5, 15);
  label("W", -63, 5, 15);
  c.restore();

  const pixels = c.getImageData(0, 0, sheet.width, sheet.height);
  addGrain(pixels.data, grainSeed);
  c.putImageData(pixels, 0, 0);
  return sheet;
}
