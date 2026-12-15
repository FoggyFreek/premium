import {
  create,
  defaults,
  world,
  standard,
  capital,
  required,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";

import { republic, yearOf } from "../src/engine/republic";

const storm = process.argv.includes("--storm");
const holdout = process.argv.includes("--holdout");
const dir =
  (storm ? "reports/mixedStorm" : "reports/mixedBalance") +
  (holdout ? "Holdout" : "");
const strategies: Record<string, number[]> = {
  legacy: [0, 0],
  bare: [0, 0],
  xl: [6, 0],
  stop: [0, 95],
  both: [6, 95],
  lowXL: [3, 0],
  highXL: [12, 0],
  lowStop: [0, 85],
  highStop: [0, 105],
};
const count = Number(process.argv[2] ?? 100),
  workers = Number(process.argv[3] ?? 1),
  index = Number(process.argv[4] ?? 0);
function manage(g: Game) {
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
}
function run(seed: number, name: string, bad: boolean) {
  const [xl, stop] = strategies[name];
  const g = create(seed, {
    ...defaults,
    catSeverity: name === "legacy" ? 0 : defaults.catSeverity,
    ...(name === "legacy"
      ? { pileupChance: 0, spreeChance: 0, epidemicChance: 0 }
      : {}),
  });
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) => {
    const value = standard(g.p, line);
    value.base *= 1.13;
    act(g, { kind: "product", line, value });
  });
  let peak = 0;
  const clusters: Record<
    number,
    { name: string; claims: number; gross: number }
  > = {};
  while (!g.ending && g.day < 1095) {
    manage(g);
    if (g.day === 365 || g.day === 730) {
      if (bad && g.day === 730)
        world.lines.forEach((_, i) => (g.p["sev" + i] *= 1.3));
      act(g, { kind: "reinsurance", year: g.period, choice: { xl, stop } });
    }
    tick(g);
    for (const e of g.active) {
      if (!e.incident || e.hazard === undefined || clusters[e.hazard]) continue;
      const h = g.impact.current.hazards[e.hazard];
      if (h)
        clusters[e.hazard] = { name: e.kind, claims: h.claims, gross: h.gross };
    }
    if (g.day > 365) {
      for (const h of Object.values(g.impact.current.hazards))
        peak = Math.max(peak, h.gross);
    }
  }
  const items = [...g.lineHistory.map((l) => l.items), g.y.items];
  const sum = (k: string) => items.reduce((s, x) => s + (x?.[k] ?? 0), 0);
  return {
    seed,
    name,
    bad,
    alive: !g.ending,
    margin: capital(g) - required(g),
    premium: sum("xlPremium") + sum("stopPremium"),
    recovery: -sum("xlRecovery") - sum("stopRecovery"),
    peak,
    clusters,
    day: g.day,
  };
}
type Result = ReturnType<typeof run>;
if (index >= 0) {
  mkdirSync(dir, { recursive: true });
  for (let i = index; i < count; i += workers) {
    const seed = ((holdout ? 908217 : 721971) + Math.imul(i, 2654435761)) >>> 0;
    // Each seed runs in one process. Add a single extreme event before the
    // calendar is first read, using the widest historical storm footprint.
    if (storm) {
      const rep = republic(seed);
      const h = rep.hazards
        .filter((h) => h.kind === "storm" && h.t < yearOf(1))
        .sort((a, b) => b.sites.length - a.sites.length)[0];
      if (!h) throw Error("No historical storm for seed " + seed);
      rep.hazards.push({
        ...h,
        id: rep.hazards.length,
        t: yearOf(731),
        doy: 149,
        severity: 2.5,
      });
    }
    const rows = [];
    for (const bad of [false, true])
      for (const name of Object.keys(strategies)) {
        if (
          bad &&
          !["bare", "xl", "stop", "both", "lowStop", "highStop"].includes(name)
        )
          continue;
        if (
          storm &&
          (bad ||
            !["bare", "xl", "stop", "both", "lowXL", "highXL"].includes(name))
        )
          continue;
        rows.push(run(seed, name, bad));
      }
    writeFileSync(dir + "/" + i + ".json", JSON.stringify(rows));
  }
} else {
  const data: Result[] = Array.from({ length: count }, (_, i) =>
    JSON.parse(readFileSync(dir + "/" + i + ".json", "utf8")),
  ).flat();
  for (const bad of [false, true]) {
    if (storm && bad) continue;
    console.log(storm ? "Extreme storm" : bad ? "Higher severity" : "Standard");
    const bare = data.filter((x) => x.bad === bad && x.name === "bare");

    const events = bare.flatMap((r) => Object.values(r.clusters));
    for (const kind of ["pileup", "spree", "epidemic"]) {
      const group = events.filter((e) => e.name === kind);
      if (group.length)
        console.log(
          kind,
          group.length,
          "incidents, mean claims",
          group.reduce((s, e) => s + e.claims, 0) / group.length,
          "mean gross",
          group.reduce((s, e) => s + e.gross, 0) / group.length,
        );
    }
    console.table(
      Object.keys(strategies).flatMap((name) => {
        const a = data.filter((x) => x.bad === bad && x.name === name);
        if (!a.length) return [];
        const avg = (k: keyof Result) =>
          Math.round(a.reduce((s, x) => s + Number(x[k]), 0) / a.length);
        const sorted = a.map((x) => x.margin).sort((a, b) => a - b);
        return [
          {
            name,
            alive: a.filter((x) => x.alive).length,
            saved: a.filter((x, i) => x.alive && !bare[i].alive).length,
            lost: a.filter((x, i) => !x.alive && bare[i].alive).length,
            cost: avg("premium"),
            paid: avg("recovery"),
            hits: a.filter((x) => x.recovery > 0).length,
            margin: avg("margin"),
            p05: Math.round(sorted[Math.floor(a.length * 0.05)]),
            big: a.filter((x) => x.peak >= 500000).length,
          },
        ];
      }),
    );
  }
}
