import { create } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { ictTeam } from "../src/engine/systems";
import { tick } from "../src/engine/tick";

// Hold the opening team and requested batch fixed. No retries or new hires.
for (const seed of [42, 173, 36489, 36975]) {
  const g = create(seed);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: ictTeam, delta: 4 });
  const projects = ["rules", "mart", "mfa"];
  act(g, { kind: "backlog", projects });
  const charged = g.y.items.projects ?? 0;
  for (let i = 0; i < 180; i++) tick(g);
  console.log({
    seed,
    charged,
    fees: g.y.items.projects,
    payroll: Math.round(g.y.items["salary" + ictTeam]),
    deliveries: projects.map((id) => g.rd.done[id] ?? null),
    setbacks: g.rd.history.filter((r) => r.delay).length,
    debt: Math.round(g.rd.systems.reduce((sum, s) => sum + s.debt, 0)),
  });
}
