import { create } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { ictTeam, maintainedSystem } from "../src/engine/systems";
import { tick } from "../src/engine/tick";

// Four idle years with a fixed team and an empty backlog, 24 seeds per team size.
const seeds = 24,
  days = 4 * 365;
for (const developers of [1, 2, 3]) {
  let debt = 0,
    peak = 0,
    disruptions = 0,
    switches = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const g = create(seed);
    g.p.turnover = 0;
    act(g, { kind: "office", city: 0 });
    act(g, { kind: "staff", team: ictTeam, delta: developers });
    let last = -1;
    for (let day = 0; day < days; day++) {
      tick(g);
      g.cash = 5e6;
      // The system named on screen. There is none once all debt rounds to zero.
      const now = maintainedSystem(g);
      if (now >= 0 && last >= 0 && now !== last) switches++;
      if (now >= 0) last = now;
      const all = g.rd.systems.map((s) => s.debt);
      debt += all.reduce((a, b) => a + b) / 4;
      peak += Math.max(...all);
    }
    disruptions += g.rd.disruptions.length;
  }
  console.log({
    developers,
    averageDebt: +(debt / seeds / days).toFixed(2),
    averageHighest: +(peak / seeds / days).toFixed(2),
    disruptions: +(disruptions / seeds).toFixed(2),
    switchesPerYear: Math.round(switches / seeds / 4),
  });
}
