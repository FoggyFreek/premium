// Fixed geography of Valdoria in the 1200 × 800 map projection. Coast, borders,
// rivers, mountain ranges and forests are data: the atlas draws them and the
// republic generator measures flood, storm and fire exposure against them.
export type Point = [number, number];

const rng = { rng: 82031 };
function rnd() {
  let x = rng.rng | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  rng.rng = x >>> 0;
  return rng.rng / 4294967296;
}
export const chains: Record<string, Point[]> = {};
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
// The land border with Vorania.
trace("west", [
  [264, 370], [240, 327], [265, 286], [237, 241], [287, 197], [276, 156], [316, 123],
  [322, 63], [403, 32], [456, 56], [501, 43], [540, 69], [588, 61], [628, 100],
]);
trace(
  "north",
  [
    [628, 100], [694, 93], [739, 53], [778, 72], [841, 58], [875, 95], [928, 116],
    [911, 144], [964, 159], [1001, 199], [978, 225], [1022, 244], [1000, 282],
    [943, 282], [934, 306], [892, 309], [868, 357], [833, 338], [800, 363],
  ],
  0.2,
);
trace(
  "east",
  [
    [800, 363], [810, 388], [867, 393], [906, 427], [888, 457], [838, 461], [820, 511],
    [795, 505], [770, 566], [724, 548], [691, 587], [636, 579], [603, 620], [561, 614],
    [555, 582], [500, 596],
  ],
  0.2,
);
trace(
  "south",
  [
    [500, 596], [482, 642], [456, 618], [407, 663], [372, 634], [322, 657], [318, 615],
    [266, 606], [256, 577], [200, 591], [147, 560], [172, 523], [151, 489], [190, 474],
    [199, 434], [225, 425], [264, 370],
  ],
  0.19,
);
trace(
  "land",
  [
    [264, 370], [216, 369], [164, 404], [124, 396], [93, 458], [52, 443], [-200, 565],
    [-300, -200], [560, -200], [594, -98], [562, -40], [610, 1], [628, 100],
  ],
  0.11,
);
trace("divide", [[628, 100], [633, 151], [588, 185], [599, 234], [557, 272], [583, 307]]);
trace("lower", [[264, 370], [315, 356], [379, 373], [401, 349], [441, 363]]);
trace("high", [[441, 363], [470, 317], [531, 326], [583, 307]]);
trace("mid", [[583, 307], [644, 293], [689, 333], [735, 311], [779, 349], [800, 363]]);
trace("delta", [[441, 363], [466, 403], [444, 446], [487, 509], [465, 551], [500, 596]]);

// Joins chains; a leading "-" reverses one.
export function ring(...keys: string[]): Point[] {
  return keys.flatMap((key) =>
    key.startsWith("-") ? [...chains[key.slice(1)]].reverse() : chains[key],
  );
}
// Province order follows world.cities: Aurel, Brennick, Highfold, Saltmere.
export const provinceKeys = [
  ["mid", "east", "-delta", "high"],
  ["north", "-mid", "-divide"],
  ["west", "divide", "-high", "-lower"],
  ["lower", "delta", "south"],
];
export const provinceRings = provinceKeys.map((k) => ring(...k));
export const borderKeys = ["lower", "mid", "delta", "divide", "high"];
export const coast = [chains.north, chains.east, chains.south];

export const islands: Point[][] = [];
for (const [x, y, size] of [
  [462, 686, 15], [421, 708, 23], [204, 625, 22], [167, 606, 8], [118, 568, 13],
  [230, 659, 8], [822, 557, 15], [855, 533, 8], [959, 354, 24], [977, 325, 9],
  [1032, 217, 9], [757, 610, 10], [540, 653, 6], [109, 620, 6], [924, 397, 9],
]) {
  const island: Point[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (2 * Math.PI * i) / 30,
      r = size * (0.55 + rnd() * 0.55);
    island.push([
      x + r * Math.sin(a),
      y + r * (Math.cos(a) - 0.45 * Math.sin(a)) * 0.75,
    ]);
  }
  islands.push(island);
}

// Mountain ranges: [x, y, dx, dy, peaks]. Peaks scatter up to 55 px below the line.
export const ranges = [
  [-60, 130, 320, 130, 38],
  [221, 171, 160, -80, 23],
  [307, 76, 230, 36, 31],
  [531, -35, 156, 120, 23],
  [722, 108, 186, 52, 17],
  [54, 397, 100, -45, 10],
  [274, 391, 100, -76, 10],
  [448, 300, 65, -32, 7],
  [114, 29, 94, 46, 10],
];
// Forests: [x, y, half-width, half-height, trees].
export const forests = [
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
];

// Rivers as SVG paths (M, Q and T commands). Foreign rivers carry no flood data.
export const rivers = [
  {
    name: "Ambray",
    width: 4,
    foreign: false,
    d: "M390 104 Q365 141 393 147 T421 204 Q391 241 435 264 T503 296 Q549 293 514 348 T573 399 Q604 400 630 437 T700 458 Q743 438 746 486 T787 537",
  },
  {
    name: "Brenna",
    width: 3,
    foreign: false,
    d: "M816 107 Q777 143 809 155 T846 236 Q841 266 885 263 T905 326",
  },
  {
    name: "Corrow",
    width: 2,
    foreign: false,
    d: "M621 110 Q650 173 622 204 T665 254 Q712 302 649 325 T628 441",
  },
  {
    name: "Seren",
    width: 3,
    foreign: false,
    d: "M320 202 Q365 225 348 261 T379 312 Q362 361 397 395 T354 463 Q319 498 351 540 T326 641",
  },
  {
    name: "Vorn",
    width: 2,
    foreign: true,
    d: "M182 194 Q177 229 197 252 T154 291 Q94 295 130 371 T81 455",
  },
  {
    name: "Delle",
    width: 2,
    foreign: false,
    d: "M514 344 Q477 397 505 437 T495 495 Q485 554 571 535 T615 606",
  },
].map((r) => ({ ...r, points: sample(r.d) }));

// Samples quadratic segments into a polyline.
function sample(d: string): Point[] {
  const tokens = d.match(/[MQT]|-?\d+(\.\d+)?/g)!;
  const out: Point[] = [];
  let cur: Point = [0, 0],
    ctrl: Point = [0, 0],
    i = 0,
    cmd = "";
  const num = () => Number(tokens[i++]);
  const curve = (c: Point, end: Point) => {
    for (let k = 1; k <= 12; k++) {
      const t = k / 12,
        u = 1 - t;
      out.push([
        u * u * cur[0] + 2 * u * t * c[0] + t * t * end[0],
        u * u * cur[1] + 2 * u * t * c[1] + t * t * end[1],
      ]);
    }
    ctrl = c;
    cur = end;
  };
  while (i < tokens.length) {
    if (/[MQT]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === "M") {
      cur = [num(), num()];
      ctrl = cur;
      out.push(cur);
    } else if (cmd === "Q") {
      const c: Point = [num(), num()];
      curve(c, [num(), num()]);
    } else if (cmd === "T") {
      const c: Point = [2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]];
      curve(c, [num(), num()]);
    }
  }
  return out;
}

export function inside([x, y]: Point, poly: Point[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i],
      [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
}
export function province(p: Point) {
  return provinceRings.findIndex((r) => inside(p, r));
}
function segment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax,
    dy = by - ay,
    len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
export function distance(p: Point, line: Point[]) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++)
    best = Math.min(best, segment(p, line[i - 1], line[i]));
  return best;
}
export const coastDistance = (p: Point) =>
  Math.min(...coast.map((c) => distance(p, c)));
// Nearest domestic river and its distance.
export function nearestRiver(p: Point) {
  let best = Infinity,
    index = -1;
  rivers.forEach((r, i) => {
    if (r.foreign) return;
    const d = distance(p, r.points);
    if (d < best) {
      best = d;
      index = i;
    }
  });
  return { river: index, distance: best };
}
// Relief from the mountain ranges: 0 on the plains, near 1 on the main ridges.
export function elevation([x, y]: Point) {
  let e = 0.06;
  for (const [rx, ry, dx, dy, n] of ranges) {
    const d = segment([x, y], [rx, ry + 27], [rx + dx, ry + dy + 27]);
    e = Math.max(e, (0.55 + Math.min(0.45, n / 80)) * Math.exp(-((d / 42) ** 2)));
  }
  return e;
}
export function forestCover([x, y]: Point) {
  let f = 0;
  for (const [fx, fy, w, h] of forests) {
    const d = Math.hypot((x - fx) / (w * 1.4), (y - fy) / (h * 1.4));
    f = Math.max(f, Math.max(0, 1 - d));
  }
  return f;
}
// Share of homes near a point that sit in a flood plain, before any flood defence.
export function floodPlain(p: Point) {
  const low = Math.max(0, 1 - elevation(p) * 1.5),
    r = nearestRiver(p),
    river = r.river >= 0 ? Math.exp(-r.distance / 13) * (0.55 + 0.1 * rivers[r.river].width) : 0,
    sea = Math.exp(-coastDistance(p) / 15) * 0.75;
  return Math.min(1, low * Math.max(river, sea));
}
