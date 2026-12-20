import { act } from "../src/engine/actions";
import { create, overdueClaims, standard, world } from "../src/engine/model";
import { chain, ictTeam, stpKeys } from "../src/engine/systems";
import { tick } from "../src/engine/tick";

const seeds = [42, 173, 36489, 36975];
// Compare the full paths to major upgrades at the default starting pace.
for (const project of ["instant", "core", "cloud", "realtime", "selfservice"]) {
  for (const developers of [2, 4]) {
    const days = seeds.map((seed) => {
      const g = create(seed);
      g.cash = 5e7;
      g.p.turnover = 0;
      act(g, { kind: "office", city: 0 });
      act(g, { kind: "staff", team: ictTeam, delta: developers });
      act(g, { kind: "backlog", projects: chain(g, project) });
      while (!g.ending && !g.rd.done[project] && g.day < 365 * 12) tick(g);
      if (!g.rd.done[project]) throw Error("Unfinished project " + project);
      return g.rd.done[project];
    });
    console.log(
      project,
      developers,
      days,
      days.reduce((a, b) => a + b) / days.length,
    );
  }
}

for (const seed of seeds) {
  const g = create(seed);
  g.p.turnover = 0;
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: ictTeam, delta: 4 });
  act(g, { kind: "sprintCapacity", value: 100 });
  act(g, { kind: "backlog", projects: chain(g, "instant") });
  while (!g.ending && !g.rd.done.instant && g.day < 730) tick(g);
  console.log({ seed, delivery: g.rd.done.instant });
}
for (const limit of [0, "mixed", 750, 3000] as const) {
  let instant = 0,
    queued = 0,
    overdue = 0;
  for (const seed of seeds) {
    const g = create(seed);
    g.p.turnover = 0;
    act(g, { kind: "office", city: 0 });
    for (const team of [0, 1, 2, 3, 5])
      act(g, { kind: "staff", team, delta: team === 1 ? 1 : 2 });
    for (const id of chain(g, "instant")) g.rd.done[id] = 0;
    world.lines.forEach((_, line) => {
      act(g, { kind: "product", line, value: standard(g.p, line) });
      const value = limit === "mixed" ? (line === 3 ? 750 : 250) : limit;
      act(g, { kind: "rule", key: stpKeys[line], value });
    });
    for (let day = 1; day <= 365; day++) {
      if (g.ending) throw Error("Trial ended early for seed " + seed);
      tick(g);
      if (g.recent.length === 80 && g.recent.at(-1)!.day === day)
        throw Error("Check recent decisions for truncation");
      instant += g.recent.filter((q) => q.day === day && q.instant).length;
      queued += g.queue.length;
      overdue += overdueClaims(g);
    }
  }
  console.log({
    limit,
    instant,
    meanQueue: (queued / (365 * seeds.length)).toFixed(2),
    overdue,
  });
}
