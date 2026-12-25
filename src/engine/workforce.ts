import { clamp, random, streamSeed, world } from "./core";
import { hireSkill } from "./growth";
import {
  brokerCostFactor,
  hrSupport,
  hrTeam,
  nextSkill,
  onboardingDays,
  partnerCostFactor,
  staffPerHR,
  supportCapacity,
  supportSickLimit,
  supportTeam,
  trainingRate,
} from "./hr";
import { administration, legalLoad } from "./legal";
import { annualSalary, consultantTeam } from "./markets";
import type { ActionOf, Game } from "./model";
import { cost, news } from "./posting";
import { claimsWork } from "./stp";
import {
  attrition,
  employeeCapacity,
  ictTeam,
  juristTeam,
  satisfaction,
} from "./systemStatus";
import {
  ictWork,
  partnerWork,
  safeSprintCapacity,
  sprintLimits,
} from "./systems";

export function createWorkforce() {
  return {
    teams: world.teams.map(() => ({
      count: 0,
      hired: [] as number[],
      onboarding: [] as number[],
      skill: 3,
      load: 0,
      sick: 0,
      over: 0,
    })),
    resignations: [] as {
      team: number;
      day: number;
      tenure: number;
      workload: number;
      satisfaction: number;
      reason: string;
      hrSkill: number;
    }[],
  };
}

// All three employee records use the same index, including when a
// resignation removes someone from the middle of a team.
function removeEmployees(
  g: Pick<Game, "teams" | "consultantDays">,
  team: number,
  first: number,
  count: number,
) {
  const t = g.teams[team];
  const [hired] = t.hired.splice(first, count);
  t.onboarding.splice(first, count);
  if (team === consultantTeam) g.consultantDays.splice(first, count);
  t.count -= count;
  return hired;
}

export function changeStaff(g: Game, a: ActionOf<"staff">): boolean {
  const t = g.teams[a.team];
  if (a.delta > 0)
    t.skill =
      (t.skill * t.count + hireSkill(g, a.team, a.delta) * a.delta) /
      (t.count + a.delta);
  const change = Math.max(-t.count, a.delta);
  if (!change) return false;
  cost(
    g,
    (Math.abs(change) * annualSalary(g, a.team) * (change > 0 ? 7 : 30)) / 365,
    change > 0 ? "recruitment" : "severance",
  );
  if (change < 0) {
    removeEmployees(g, a.team, t.count + change, -change);
    return true;
  }
  t.count += change;
  t.hired.push(...Array(change).fill(g.day));
  t.onboarding.push(...Array(change).fill(1));
  if (a.team === ictTeam && g.rd.pendingSafeSprint) {
    g.rd.sprintCapacity = safeSprintCapacity(g) ?? sprintLimits.min;
    g.rd.pendingSafeSprint = false;
  }
  // Hiring through Workforce also fills outstanding vacancies, oldest first.
  let remaining = change;
  g.resignations = g.resignations.filter((notice) => {
    if (notice.team !== a.team || !remaining) return true;
    remaining--;
    return false;
  });
  if (a.team === consultantTeam)
    g.consultantDays.push(...Array(change).fill(0));
  return true;
}

export function dismissResignation(
  g: Pick<Game, "resignations">,
  team: number,
  day: number,
) {
  const before = g.resignations.length;
  g.resignations = g.resignations.filter(
    (n) => n.team !== team || n.day !== day,
  );
  return g.resignations.length < before;
}

// Attribute the excess turnover from each multiplier, then split the
// remaining risk between limited HR support and ordinary departures.
export function resignationReason(
  overload: number,
  morale: number,
  hrSkill: number,
  roll: number,
) {
  let risk = roll * overload;
  if (risk >= 1) return "Excessive workload";
  risk *= Math.max(1, morale);
  if (risk >= 1) return "Low staff satisfaction";
  // At skill 5 HR prevents half of baseline turnover.
  if (risk * (1 - 0.1 * hrSkill) >= 0.5) return "Insufficient HR support";
  return "Personal reasons";
}

// Compute every load from the opening staff, before anyone trains or leaves.
function workloads(g: Game) {
  const { p } = g;
  const study = partnerWork(g);
  // Exclude the policies a partner binds and the claims it settles.
  const volume = g.policies / p.claimCapacity,
    // These two teams already receive the 20% productivity bonus.
    admin = administration(g),
    perPolicy = 1.2 / supportCapacity;
  return [
    admin.underwriting * perPolicy,
    claimsWork(g).load,
    volume * 1.8, // Fraud covers 8,000 policies at default volume and 1.2 output.
    volume * 0.45 + study + 0.5 * g.studies.filter((s) => !s.done).length,
    admin.service * perPolicy,
    volume * 0.5,
    g.teams.reduce((s, t) => s + t.count, 0) / staffPerHR,
    g.stocks.length / p.adviceCapacity,
    ictWork(g),
    legalLoad(g),
  ];
}

export function advanceWorkforce(g: Game) {
  // Match the commission booked before today’s training and resignations.
  const partnerFactor = partnerCostFactor(g);
  const brokerFactor = brokerCostFactor(g);
  const { p } = g;
  const support = hrSupport(g);
  const progress = 1 / onboardingDays(support);
  const work = workloads(g);
  const leaving = attrition(g);
  let wages = 0;
  const items: Record<string, number> = {};
  for (const [i, t] of g.teams.entries()) {
    if (!t.count) {
      t.load = work[i] ? 2 : 0;
      continue;
    }
    // Keep progress earned when HR coverage changes or someone resigns.
    for (let j = 0; j < t.onboarding.length; j++)
      t.onboarding[j] = Math.max(0, t.onboarding[j] - progress);
    const capacity = employeeCapacity(g, i);
    t.load = work[i] / (t.count * capacity);
    const healthyLoad = supportTeam(i) ? t.load * (1 - t.sick) : t.load;
    t.over = healthyLoad > p.load ? t.over + 1 : 0;
    if (g.day % 7 === 0)
      t.sick = clamp(
        t.sick +
          p.sick * (t.over > p.weeks * 7 ? 1 - support / 2 : -1 - support / 2),
        0,
        supportTeam(i) ? supportSickLimit : 0.65,
      );
    const training = trainingRate(g, i);
    const payroll = t.count * (annualSalary(g, i) + training);
    t.skill = nextSkill(g, t.skill, support, training);
    wages += payroll;
    items["salary" + i] = payroll / 365;
    const hrSkill = 5 * support;
    const overload = t.over ? p.overload : 1;
    // Adding HR must not reroll departures in investment and ICT.
    const roll =
      i === hrTeam || i === juristTeam
        ? random({ rng: streamSeed(g, 13, i) })
        : random(g);
    if (
      roll <
      ((t.count * p.turnover) / 365) * leaving * overload * (1 - 0.1 * hrSkill)
    ) {
      // Keep employee selection and reasons independent of other teams' rolls.
      const draw = { rng: streamSeed(g, 12, i) };
      const employee = Math.floor(random(draw) * t.count);
      const hired = removeEmployees(g, i, employee, 1);
      const reason = resignationReason(
        overload,
        leaving,
        hrSkill,
        random(draw),
      );
      g.resignations.push({
        team: i,
        day: g.day,
        tenure: g.day - hired,
        workload: t.load,
        satisfaction: satisfaction(g),
        hrSkill,
        reason,
      });
      news(g, world.teams[i] + " · One employee resigned · " + reason);
    }
  }

  return { wages, items, partnerFactor, brokerFactor };
}

export type Payroll = ReturnType<typeof advanceWorkforce>;

export function advanceConsultants(g: Pick<Game, "teams" | "consultantDays">) {
  g.consultantDays.length = g.teams[consultantTeam].count;
  for (let i = 0; i < g.consultantDays.length; i++)
    g.consultantDays[i] = (g.consultantDays[i] ?? 0) + 1;
}
