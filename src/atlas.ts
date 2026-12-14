// The atlas is printed once into a high-resolution texture. All coordinates
// (including the shared edges) are in the same 1200 × 800 projection.
import { random } from "./engine/model";
export type Point = [number, number];
export const cities: Point[] = [
  [630, 437],
  [842, 235],
  [429, 205],
  [350, 540],
];
export const fills = ["#dba898", "#debb79", "#a9b88e", "#96b2bd"];
const seed = { rng: 82031 };
const rnd = () => random(seed);
const chains: Record<string, Point[]> = {};
function trace(key: string, points: Point[], rough = 0.13) {
  const out: Point[] = [];
  function part(a: Point, b: Point) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    if (Math.hypot(dx, dy) < 6) {
      out.push(a);
      return;
    }
    const d = (rnd() - 0.5) * rough * 2,
      m: Point = [(a[0] + b[0]) / 2 + dy * d, (a[1] + b[1]) / 2 - dx * d];
    part(a, m);
    part(m, b);
  }
  points.slice(1).forEach((p, i) => part(points[i], p));
  out.push(points.at(-1)!);
  chains[key] = out;
}
trace("west", [
  [264, 370],
  [240, 327],
  [265, 286],
  [237, 241],
  [287, 197],
  [276, 156],
  [316, 123],
  [322, 63],
  [403, 32],
  [456, 56],
  [501, 43],
  [540, 69],
  [588, 61],
  [628, 100],
]);
trace(
  "north",
  [
    [628, 100],
    [694, 93],
    [739, 53],
    [778, 72],
    [841, 58],
    [875, 95],
    [928, 116],
    [911, 144],
    [964, 159],
    [1001, 199],
    [978, 225],
    [1022, 244],
    [1000, 282],
    [943, 282],
    [934, 306],
    [892, 309],
    [868, 357],
    [833, 338],
    [800, 363],
  ],
  0.2,
);
trace(
  "east",
  [
    [800, 363],
    [810, 388],
    [867, 393],
    [906, 427],
    [888, 457],
    [838, 461],
    [820, 511],
    [795, 505],
    [770, 566],
    [724, 548],
    [691, 587],
    [636, 579],
    [603, 620],
    [561, 614],
    [555, 582],
    [500, 596],
  ],
  0.2,
);
trace(
  "south",
  [
    [500, 596],
    [482, 642],
    [456, 618],
    [407, 663],
    [372, 634],
    [322, 657],
    [318, 615],
    [266, 606],
    [256, 577],
    [200, 591],
    [147, 560],
    [172, 523],
    [151, 489],
    [190, 474],
    [199, 434],
    [225, 425],
    [264, 370],
  ],
  0.19,
);
trace(
  "land",
  [
    [264, 370],
    [216, 369],
    [164, 404],
    [124, 396],
    [93, 458],
    [52, 443],
    [-200, 565],
    [-300, -200],
    [560, -200],
    [594, -98],
    [562, -40],
    [610, 1],
    [628, 100],
  ],
  0.11,
);
trace("divide", [
  [628, 100],
  [633, 151],
  [588, 185],
  [599, 234],
  [557, 272],
  [583, 307],
]);
trace("lower", [
  [264, 370],
  [315, 356],
  [379, 373],
  [401, 349],
  [441, 363],
]);
trace("high", [
  [441, 363],
  [470, 317],
  [531, 326],
  [583, 307],
]);
trace("mid", [
  [583, 307],
  [644, 293],
  [689, 333],
  [735, 311],
  [779, 349],
  [800, 363],
]);
trace("delta", [
  [441, 363],
  [466, 403],
  [444, 446],
  [487, 509],
  [465, 551],
  [500, 596],
]);
function path(...keys: string[]) {
  const p = new Path2D();
  for (const key of keys) {
    const pts = key.startsWith("-")
      ? [...chains[key.slice(1)]].reverse()
      : chains[key];
    pts.forEach(([x, y]) => p.lineTo(x, y));
  }
  return p;
}
export const provinces = [
  path("mid", "east", "-delta", "high"),
  path("north", "-mid", "-divide"),
  path("west", "divide", "-high", "-lower"),
  path("lower", "delta", "south"),
];
const islands: Path2D[] = [];
for (const [x, y, size] of [
  [462, 686, 15],
  [421, 708, 23],
  [204, 625, 22],
  [167, 606, 8],
  [118, 568, 13],
  [230, 659, 8],
  [822, 557, 15],
  [855, 533, 8],
  [959, 354, 24],
  [977, 325, 9],
  [1032, 217, 9],
  [757, 610, 10],
  [540, 653, 6],
  [109, 620, 6],
  [924, 397, 9],
]) {
  const island = new Path2D();
  for (let i = 0; i < 30; i++) {
    const a = (2 * Math.PI * i) / 30,
      r = size * (0.55 + rnd() * 0.55);
    island.lineTo(
      x + r * Math.sin(a),
      y + r * (Math.cos(a) - 0.45 * Math.sin(a)) * 0.75,
    );
  }
  island.closePath();
  islands.push(island);
}
export function printAtlas() {
  seed.rng = 934;
  const sheet = document.createElement("canvas"),
    scale = 2;
  sheet.width = 1600 * scale;
  sheet.height = 1100 * scale;
  const c = sheet.getContext("2d")!;
  c.scale(scale, scale);
  c.translate(200, 150);
  const ink = "#39362a",
    water = "#a9c1be",
    paper = "#f2e7ca";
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
  c.fillStyle = water;
  c.fillRect(-200, -150, 1600, 1100);
  for (let i = -1400; i < 1500; i += 5)
    line(
      [
        [i, 950],
        [i + 1100, -150],
      ],
      "#476e6a51",
      0.7,
    );
  for (let i = 0; i < 5300; i++) {
    const x = rnd() * 1600 - 200,
      y = rnd() * 1100 - 150;
    line(
      [
        [x, y],
        [x + 5 + rnd() * 22, y],
      ],
      rnd() > 0.5 ? "#f7f3d961" : "#41696544",
      0.6,
    );
  }
  const coastline = path("west", "north", "east", "south");
  coastline.closePath();
  const mainland = path("land", "north", "east", "south");
  mainland.closePath();
  for (const p of [mainland, ...islands]) {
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
  for (let i = -150; i < 1600; i += 100) {
    line(
      [
        [i, -150],
        [i, 950],
      ],
      "#65583832",
      0.7,
    );
    line(
      [
        [-200, i],
        [1400, i],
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
  for (const [x, y, w, h, n] of [
    [60, 230, 110, 60, 130],
    [171, 322, 90, 54, 170],
    [317, 253, 66, 54, 120],
    [373, 315, 71, 26, 81],
    [534, 180, 51, 43, 83],
    [537, 265, 36, 25, 42],
    [661, 160, 63, 38, 95],
    [777, 279, 42, 21, 30],
    [913, 206, 70, 43, 55],
    [517, 392, 46, 24, 33],
    [763, 416, 46, 34, 48],
    [692, 536, 57, 23, 56],
    [549, 554, 39, 24, 41],
    [295, 425, 57, 26, 50],
    [239, 528, 46, 19, 45],
    [413, 601, 29, 25, 26],
    [135, 65, 58, 32, 55],
  ]) {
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
  for (const [x, y, dx, dy, n] of [
    [-60, 130, 320, 130, 38],
    [221, 171, 160, -80, 23],
    [307, 76, 230, 36, 31],
    [531, -35, 156, 120, 23],
    [722, 108, 186, 52, 17],
    [54, 397, 100, -45, 10],
    [274, 391, 100, -76, 10],
    [448, 300, 65, -32, 7],
    [114, 29, 94, 46, 10],
  ]) {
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
  river(
    "M390 104 Q365 141 393 147 T421 204 Q391 241 435 264 T503 296 Q549 293 514 348 T573 399 Q604 400 630 437 T700 458 Q743 438 746 486 T787 537",
    4,
  );
  river("M816 107 Q777 143 809 155 T846 236 Q841 266 885 263 T905 326", 3);
  river("M621 110 Q650 173 622 204 T665 254 Q712 302 649 325 T628 441");
  river(
    "M320 202 Q365 225 348 261 T379 312 Q362 361 397 395 T354 463 Q319 498 351 540 T326 641",
    3,
  );
  river("M182 194 Q177 229 197 252 T154 291 Q94 295 130 371 T81 455");
  river("M514 344 Q477 397 505 437 T495 495 Q485 554 571 535 T615 606");
  function road(d: string) {
    const p = new Path2D(d);
    stroke(p, "#86532eaf", 3);
    stroke(p, "#ffecbb", 1.65);
    stroke(p, "#795338af", 0.65, [3, 4]);
  }
  road(
    "M43 366 L157 303 L218 312 L324 259 L429 205 L513 222 L592 197 L674 231 L734 206 L842 235 L922 187",
  );
  road(
    "M429 205 L451 256 L427 288 L488 321 L551 356 L630 437 L696 404 L741 344 L810 300 L842 235",
  );
  road(
    "M630 437 L588 468 L533 473 L494 499 L408 488 L350 540 L284 531 L221 555",
  );
  road(
    "M631 436 L674 492 L741 510 L812 467 L863 441 M350 540 L382 589 L409 621 M630 437 L629 508 L577 566",
  );
  road(
    "M350 540 L307 488 L318 438 L340 396 L317 335 L324 259 M405 487 L378 422 L425 384 L488 321",
  );
  road(
    "M675 231 L697 277 L741 344 M842 235 L878 271 L932 273 M842 235 L797 175 L754 147",
  );
  c.restore();
  for (const key of ["lower", "mid", "delta", "divide", "high"]) {
    stroke(path(key), "#f8eaca9c", 3);
    stroke(path(key), "#513f2a", 1.7, [6, 4]);
  }
  stroke(mainland, "#494436", 1.6);
  stroke(path("west"), "#fff1c8b3", 5);
  stroke(path("west"), "#483625", 2.4, [8, 3, 2, 3]);
  islands.forEach((p) => stroke(p, "#4c4936", 1.3));
  for (const [name, x, y] of [
    ["Eldwick", 324, 259],
    ["Durn", 513, 222],
    ["Kessel", 317, 335],
    ["Wick", 675, 231],
    ["Halden", 754, 147],
    ["Lorn", 932, 273],
    ["Pell", 741, 344],
    ["Venn", 551, 356],
    ["Bellford", 763, 489],
    ["Merrow", 577, 566],
    ["Haven", 409, 621],
    ["Easton", 812, 467],
    ["Port Vale", 221, 555],
    ["Linden", 273, 488],
    ["Corwick", 417, 483],
    ["Fenn", 157, 303],
  ] as const) {
    oval(x, y, 3.8, ink);
    oval(x, y, 2.4, paper);
    label(name, x, y + 17, 14, ink, 0.2, '"IM Fell English SC"', 2.3);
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
  region("AUREL DISTRICT", 627, 527, 0.045, 22);
  region("SALTMERE COAST", 323, 462, -0.17, 20);
  region("VORANIA", 115, 275, 0.2, 22);
  c.save();
  c.translate(1023, 466);
  c.rotate(-0.27);
  label("Argent Sea", 0, 0, 37, "#385960", 5);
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
  label("S", 0, 69, 15);
  label("E", 63, 5, 15);
  label("W", -63, 5, 15);
  c.restore();
  // Stipple and variation in the paper stock.
  const pixels = c.getImageData(0, 0, sheet.width, sheet.height);
  for (let j = 0; j < pixels.data.length; j += 4) {
    const n = (rnd() - 0.5) * 28;
    pixels.data[j] += n;
    pixels.data[j + 1] += n;
    pixels.data[j + 2] += n;
  }
  c.putImageData(pixels, 0, 0);
  return sheet;
}
