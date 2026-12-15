import {
  create,
  defaults,
  standard,
  world,
  capital,
  required,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { mkdirSync, writeFileSync } from "node:fs";

function sample(seed: number) {
  // Preserve the original pre-implementation experiment.
  const g = create(seed, { ...defaults, catSeverity: 0, pileupChance: 0, spreeChance: 0, epidemicChance: 0 });
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) => {
    const value = standard(g.p, line);
    value.base *= 1.13;
    act(g, { kind: "product", line, value });
  });
  const days = [];
  let opening = 0,
    base = 0;
  while (!g.ending && g.day < 1095) {
    for (const c of [...g.cards])
      act(g, { kind: "respond", id: c.id, choice: 0 });
    if (g.day % 14 === 0) {
      const handlers = Math.max(
        1,
        Math.ceil(
          (g.exposure * 1.85) / 365 / g.p.capacity + g.queue.length / 100,
        ),
      );
      [1, handlers, 1, 1, 1, 1, 0, 0].forEach((n, team) => {
        const delta = n - g.teams[team].count;
        if (delta) act(g, { kind: "staff", team, delta });
      });
    }
    if (g.day === 730) {
      opening = capital(g) - (required(g) * g.p.solvency) / 100;
      base = g.annual;
    }
    tick(g);
    // Continue the gross path after recording a breach via the daily margin.
    if (g.ending === "Bankrupt" && g.day > 730 && g.day < 1095) {
      g.ending = "";
      g.reports.pop();
    }
    if (g.day > 730) {
      const y = g.day === 1095 ? g.reports.at(-1)! : g.y;
      const events: Record<string, number> = {};
      for (const period of [g.impact.current, ...g.impact.history]) {
        if (period.since <= 730) continue;
        for (const [id, h] of Object.entries(period.hazards))
          events[id] = (events[id] ?? 0) + h.paid;
      }
      days.push({
        margin: capital(g) - (required(g) * g.p.solvency) / 100,
        earned: y.premium,
        paid: "paid" in y ? (y.paid ?? y.claims) : y.claims,
        events,
      });
    }
  }
  return { seed, opening, base, days, ending: g.ending };
}
export type Path = ReturnType<typeof sample>;
mkdirSync("reports/reinsurance", { recursive: true });
for (
  let i = Number(process.argv[2] ?? 0);
  i < Number(process.argv[3] ?? 1);
  i += Number(process.argv[4] ?? 1)
) {
  const path = sample((1590106 + Math.imul(i, 2654435761)) >>> 0);
  writeFileSync("reports/reinsurance/" + i + ".json", JSON.stringify(path));
  console.log(
    i,
    path.opening,
    path.base,
    path.days.length,
    path.days.at(-1),
    path.ending,
  );
}
