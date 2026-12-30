import type { Game } from "./model";

export const hrTeam = 6;
export const staffPerHR = 10;

// Use headcount directly so hiring decisions don't depend on yesterday's
// workload. Avoid calling efficiency here: it includes onboarding.
export function hrSupport(g: Game, extraStaff = 0) {
  const hr = g.teams[hrTeam];
  if (!hr.count) return 0;
  const staff = g.teams.reduce((n, t) => n + t.count, extraStaff);
  return (
    Math.min(1, (staffPerHR * hr.count) / staff) *
    (hr.skill / 5) *
    (1 - hr.sick)
  );
}

export const annualSkillLoss = 1;
const trainingMultiplier = (support: number) => 1 + 0.5 * support;
const coaching = (support: number) => 0.2 * support;

export function annualSkillChange(
  g: Game,
  support = hrSupport(g),
  training = g.rules.training,
) {
  const net =
    (training / g.p.training) * trainingMultiplier(support) +
    coaching(support) -
    annualSkillLoss;
  // Slow improvement without changing the budget needed to maintain skill.
  return net > 0 ? net / 2 : net;
}

export const maintenanceBudget = (g: Game, support = hrSupport(g)) =>
  ((annualSkillLoss - coaching(support)) * g.p.training) /
  trainingMultiplier(support);

// Use the smallest whole slider step that offsets skill loss.
export const trainingStep = 1000;
export const maxTraining = 30000;
export const maintenanceSetting = (g: Game) =>
  Math.ceil(maintenanceBudget(g) / trainingStep) * trainingStep;

export function nextSkill(
  g: Game,
  skill: number,
  support: number,
  training: number,
) {
  const change = annualSkillChange(g, support, training);
  const next = Math.max(1, Math.min(5, skill + change / 365));
  // Daily fractions can otherwise leave a whole year's progress just shy of a skill threshold.
  const whole = Math.round(next);
  return Math.abs(next - whole) < 1e-10 ? whole : next;
}

// Skill is shared by the department. Bill only days that start below the cap.
export const trainingRate = (g: Game, team: number) =>
  g.teams[team].skill < 5 ? g.rules.training : 0;

export const onboardingDays = (support: number) => 60 - 45 * support;

export function onboardingOutput(g: Game, team: number) {
  const t = g.teams[team];
  if (!t.count) return 1;
  const remaining = t.onboarding.reduce((sum, n) => sum + n, 0);
  return 1 - (0.25 * remaining) / t.count;
}

// These teams can recover when their healthy staff could handle the book.
export const supportTeam = (i: number) => i === 0 || (i >= 2 && i <= 5);
export const supportSickLimit = 0.2;
export const supportCapacity = 8000;
// Underwriting and Customer service both start at 1.2 output per employee.
export const workPerPolicy = 1.2 / supportCapacity;

function supportCoverage(g: Game, team: number) {
  const t = g.teams[team];
  return t.count
    ? Math.min(1, (t.skill * (1 - t.sick)) / (3 * Math.max(1, t.load)))
    : 0;
}

// The policy register holds gross fees. Apply staff savings only when accruing
// each day so a staffing change cannot rewrite a closed period.
export function brokerFees(g: Game) {
  const { devices, partners, unpaid = 0 } = g.feeSplit;
  return g.fees - devices - partners - unpaid;
}

// Customer service handles routine broker administration in-house.
export const customerServiceCoverage = (g: Game) => supportCoverage(g, 4);
export const brokerCostFactor = (g: Game) =>
  1 - 0.4 * customerServiceCoverage(g);

/** Compliance verifies partner invoices and checks delegated sales. */
export const partnerOversight = (g: Game) => supportCoverage(g, 5);
export const partnerCostFactor = (g: Game) => 1 - 0.35 * partnerOversight(g);
