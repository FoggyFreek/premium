import type { Game } from "./model";

export const hrTeam = 6;
export const staffPerHR = 20;

// Use headcount directly so hiring decisions don't depend on yesterday's
// workload. Avoid calling efficiency here: it includes onboarding.
export function hrSupport(g: Game, extraStaff = 0) {
  const hr = g.teams[hrTeam];
  if (!hr.count || g.day < g.hrStart) return 0;
  const staff = g.teams.reduce((n, t) => n + t.count, extraStaff);
  return (
    Math.min(1, (staffPerHR * hr.count) / staff) *
    (hr.skill / 5) *
    (1 - hr.sick)
  );
}

export const yearlyDevelopment = (g: Game, support = hrSupport(g)) =>
  (g.rules.training / g.p.training) * (1 + 0.5 * support) + 0.2 * support;

export const onboardingDays = (support: number) => 60 - 45 * support;

export function onboardingOutput(g: Game, team: number) {
  const t = g.teams[team];
  if (g.day < g.hrStart || !t.count) return 1;
  const remaining = t.onboarding.reduce((sum, n) => sum + n, 0);
  return 1 - (0.25 * remaining) / t.count;
}
