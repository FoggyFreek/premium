import type { ActionOf, Game } from "../engine/model";
import { changeStaff } from "../engine/workforce";

export type StaffChange = ActionOf<"staff">;

// Keep surviving clicks in order. HR coverage at the time of each hire
// affects skill, and ranked replays accept only single-employee decisions.
export function editStaffPlan(
  g: Game,
  plan: StaffChange[],
  { team, delta }: StaffChange,
) {
  if (!g.teams[team] || !Number.isSafeInteger(delta)) return false;
  const count = plan.reduce(
    (n, a) => (a.team === team ? n + a.delta : n),
    g.teams[team].count,
  );
  const change = Math.max(-count, delta);
  if (!change) return false;
  const step = Math.sign(change);
  for (let i = 0; i < Math.abs(change); i++) {
    const last = plan.findLastIndex((a) => a.team === team);
    if (last >= 0 && plan[last].delta === -step) plan.splice(last, 1);
    else plan.push({ kind: "staff", team, delta: step });
  }
  return true;
}

// Isolate the fields changeStaff writes. In particular, never run act's
// automatic underwriting checks for a tentative hire.
export function previewStaff(g: Game, plan: StaffChange[]) {
  if (!plan.length) return g;
  const preview = {
    ...g,
    teams: structuredClone(g.teams),
    consultantDays: [...g.consultantDays],
    rd: { ...g.rd },
    y: { ...g.y, items: { ...g.y.items } },
    month: { ...g.month },
  };
  for (const action of plan) changeStaff(preview, action);
  return preview;
}
