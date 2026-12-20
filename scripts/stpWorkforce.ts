import { act } from "../src/engine/actions";
import { create, overdueClaims, standard, world } from "../src/engine/model";
import { chain, ictTeam, projectById, stpKeys } from "../src/engine/systems";
import { tick } from "../src/engine/tick";
import { stpSavings } from "../src/engine/stp";

// Keep staffing fixed to isolate the load change. The two-handler control
// adds its second hire at the start of year three in every company.
const seeds = [42, 173, 36489, 36975];
for (const limit of [750, 3000]) {
  for (const handlers of [1, 2]) {
    const fullPath = [];
    let queued = 0,
      overdue = 0,
      overloaded = 0,
      avoided = 0;
    for (const seed of seeds) {
      const g = create(seed);
      g.p.turnover = 0;
      g.cash = 1e7 - projectById("instant")!.cost;
      act(g, { kind: "office", city: 1 });
      for (const team of [0, 1, 2, 3, 4, 5, ictTeam]) {
        act(g, {
          kind: "staff",
          team,
          delta: [1, 5, ictTeam].includes(team) ? 1 : 2,
        });
      }
      for (const id of chain(g, "instant")) g.rd.done[id] = 0;
      world.lines.forEach((_, line) => {
        const x = standard(g.p, line);
        x.base *= 1.13;
        act(g, { kind: "product", line, value: x });
        act(g, { kind: "rule", key: stpKeys[line], value: limit });
      });
      while (g.day < 365 * 5) {
        if (g.ending) throw Error("Trial ended early for seed " + seed);
        if (g.day === 730 && handlers === 2)
          act(g, { kind: "staff", team: 1, delta: 1 });
        tick(g);
        if (g.day > 730) {
          overloaded += Number(g.teams[1].load > g.p.load);
          overdue += overdueClaims(g);
        }
        if (g.day > 365 * 4) queued += g.queue.length;
      }
      const estimate = stpSavings(g);
      avoided += estimate.before - estimate.after;
      fullPath.push({
        seed,
        handlers: [estimate.beforePath, estimate.before, estimate.after].join(
          " → ",
        ),
        paybackYears: estimate.path.years,
      });
    }
    console.log({
      limit,
      handlers,
      meanQueueYearFive: queued / (365 * seeds.length),
      overloaded,
      overdue,
      meanHiresAvoided: avoided / seeds.length,
      fullPath,
    });
  }
}
