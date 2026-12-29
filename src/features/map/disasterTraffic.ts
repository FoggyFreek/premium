import {
  dot,
  ease,
  fill,
  ink,
  line,
  paper,
  plum,
  red,
  ripple,
  seal,
  smoke,
  stroke,
  type Pen,
} from "./disasterInk";
import type { flight, Route } from "./disasterRoutes";

const paints = [
  "#a63d22",
  "#ffebbe",
  "#3e7182",
  "#e9ad42",
  "#31473d",
  "#c8c1a8",
];

function car(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  size: number,
  index: number,
  t: number,
  ambulance = false,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  const paint = paints[index % paints.length];
  c.fillStyle = ink;
  for (const u of [-7, 4]) c.fillRect(u, -6, 4, 12);
  c.beginPath();
  c.roundRect(-11, -5, 22, 10, 3);
  fill(c, paint);
  stroke(c, ink, 1.3);
  c.fillStyle = "#233642";
  c.fillRect(-6, -4, 12, 8);
  c.fillStyle = paint;
  c.fillRect(-4, -3.5, 7, 7);
  for (const v of [-3, 3]) {
    c.fillStyle = paper;
    c.fillRect(9, v - 1, 2, 2);
    c.fillStyle = Math.sin(t * 2.7 - index * 0.85) > 0 ? "#ffbb34" : "#e03621";
    c.fillRect(-11, v - 1.6, 2.8, 3.2);
  }
  if (ambulance) {
    c.fillStyle = red;
    c.fillRect(-3, -1, 5, 2);
    c.fillRect(-1.5, -2.5, 2, 5);
    for (const dir of [-1, 1])
      dot(
        c,
        5,
        dir * 3,
        2,
        dir * Math.sin(t * 7) > 0 ? "#3774a0" : paper,
        ink,
        0.5,
      );
  }
  c.restore();
}

export function pileup(
  c: Pen,
  road: Route,
  t: number,
  px: number,
  strength: number,
) {
  const { at, length } = road;
  const n = Math.max(2, Math.min(6, Math.floor((length / (27 * px)) * 0.37)));
  const size = Math.min(
    0.48,
    (0.43 * length) / (32 + n * 27),
    Math.max(px, 0.29),
  );
  const edge = Math.min(0.2, Math.max(0.06, (16 * px) / length));
  const path = road.section(0.5 - (0.5 - edge) * strength);
  line(c, path, ink, 28 * size);
  line(c, path, paper, 25 * size);
  line(c, path, "#b03520", 22 * size);
  c.save();
  c.setLineDash([6 * size, 6 * size]);
  line(c, path, paper, 1.4 * size);
  c.restore();
  // Opposing queues stop short of the wreck. Keep the inside lane clear.
  for (const dir of [-1, 1])
    for (let i = 0; i < n; i++) {
      const distance = 0.24 + (0.69 * i) / (n - 1);
      const visibility = ease(strength, distance - 0.1, distance + 0.07);
      if (!visibility) continue;
      const u = 0.5 - dir * (0.5 - edge) * distance;
      const { x, y, angle } = at(u);
      c.save();
      c.globalAlpha *= visibility;
      car(
        c,
        x - dir * 5 * size * Math.sin(angle),
        y + dir * 5 * size * Math.cos(angle),
        angle + (dir < 0 ? Math.PI : 0),
        size,
        i + (dir < 0 ? 1 : 0),
        t,
      );
      c.restore();
    }
  const phase = (t * 0.21) % 1;
  const ambulance = at(edge + (0.41 - edge) * (1 - (1 - phase) ** 2));
  c.save();
  c.globalAlpha *=
    ease(strength, 0.8) * Math.min(1, phase * 7, (1 - phase) * 7);
  car(
    c,
    ambulance.x + 5 * size * Math.sin(ambulance.angle),
    ambulance.y - 5 * size * Math.cos(ambulance.angle),
    ambulance.angle,
    size,
    1,
    t,
    true,
  );
  c.restore();

  const { x, y, angle } = at(0.5);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  for (const [i, a] of [0, -0.8, 0.89, 3.5].entries())
    car(c, (i - 1.5) * 15, 0, a, 1, i + 2, t);
  c.restore();
  c.save();
  c.translate(x, y);
  c.scale(size * 1.9, size * 1.9);
  smoke(c, 0, -3, t, false);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      r = 4 + Math.sin(4 * t);
    line(
      c,
      [
        [Math.cos(a) * r, Math.sin(a) * r],
        [Math.cos(a) * (r + 3), Math.sin(a) * (r + 3)],
      ],
      paper,
      1,
    );
  }
  c.restore();
}

export function epidemic(
  c: Pen,
  flights: ReturnType<typeof flight>[],
  t: number,
  px: number,
  strength: number,
) {
  const unit = Math.max(0.55, Math.min(px, 1.7));
  const marker = unit * strength;
  for (const [i, arc] of flights.entries()) {
    const { origin: city, control, stop, destination } = arc;
    c.save();
    c.setLineDash([6 * unit, 5 * unit]);
    c.lineDashOffset = -t * 6 * unit;
    c.beginPath();
    c.moveTo(city.x, city.y);
    c.quadraticCurveTo(control.x, control.y, destination.x, destination.y);
    stroke(c, plum, 2 * unit);
    c.restore();
    ripple(c, stop.x, stop.y, 19 * marker, plum, t * 0.55 + i * 0.26);
    dot(c, stop.x, stop.y, 10 * marker, plum, paper, 2 * marker);
    for (const dir of [-1, 1])
      line(
        c,
        [
          [stop.x - 4 * marker, stop.y + dir * 4 * marker],
          [stop.x + 4 * marker, stop.y - dir * 4 * marker],
        ],
        paper,
        2 * marker,
      );

    const plane = arc.plane(t + i * 1.21);
    c.save();
    c.translate(plane.x, plane.y);
    c.rotate(plane.angle);
    c.scale(unit, unit);
    c.globalAlpha *= plane.alpha * ease(strength, 0.22, 0.88);
    // The local nose points along +x.
    c.beginPath();
    c.moveTo(15, 0);
    c.quadraticCurveTo(14, -2.5, 10, -2.5);
    for (const [x, y] of [
      [4, -2.5],
      [-5, -12],
      [-8, -12],
      [-4, -2],
      [-10, -1.7],
      [-13, -5],
      [-15, -5],
      [-13, 0],
      [-15, 5],
      [-13, 5],
      [-10, 1.7],
      [-4, 2],
      [-8, 12],
      [-5, 12],
      [4, 2.5],
      [10, 2.5],
    ])
      c.lineTo(x, y);
    c.quadraticCurveTo(14, 2.5, 15, 0);
    fill(c, paper);
    stroke(c, ink, 1.8);
    c.restore();
    seal(c, "epidemic", city.x, city.y - 43 - 13 * unit, 14 * marker, plum);
  }
}
