import type { Game } from "./model";
import { ownLiability } from "./legal";
import { annualSalary } from "./markets";
import { projectChain, stpReady } from "./systems";
import { bonus, projectById } from "./systemStatus";

export type StpDay = { day: number; reported: number; automated: number };
export const stpDays = 90;

// Count at intake. Queued claims and manual reviews are part of the denominator
// immediately, even when it takes months to close them.
export function recordStp(g: Game, automated: boolean) {
  if (!stpReady(g)) return;
  const history = (g.rd.stpHistory ??= []);
  let today = history.at(-1);
  if (today?.day !== g.day) {
    while (history.length && history[0].day <= g.day - stpDays) history.shift();
    today = { day: g.day, reported: 0, automated: 0 };
    history.push(today);
  }
  today.reported++;
  if (automated) today.automated++;
}

export function stpActivity(g: Game) {
  let reported = 0,
    automated = 0;
  for (const row of g.rd.stpHistory ?? []) {
    if (row.day <= g.day - stpDays) continue;
    reported += row.reported;
    automated += row.automated;
  }
  return { reported, automated, share: reported ? automated / reported : 0 };
}

// Automation reduces expected intake only. Legal review has its own backlog.
export function claimsWork(g: Game, extraIntake = 0) {
  const own = Math.max(0, g.exposure - g.delegated[1]);
  const activity = stpActivity(g);
  const intake = Math.max(0, own - 0.75 * ownLiability(g)) + extraIntake;
  const base = (intake * 1.35) / 365 / g.p.capacity;
  const manual = base * (1 - activity.share);
  const reviewDays = g.rules.delay ? g.p.delayDays : g.p.normalDays;
  const backlog =
    Math.max(
      0,
      g.queue.filter((q) => !q.legal).length -
        ((own * 1.5) / 365) * (reviewDays + 1),
    ) / 40;
  return { ...activity, base, manual, load: manual + backlog };
}

// Compare normal staffing at the same skill and systems output. Temporary
// sickness, outages and existing arrears must not inflate long-term savings.
export function stpSavings(g: Game) {
  const work = claimsWork(g);
  const skill = Math.max(0.2, 1 + g.p.productivity * (g.teams[1].skill - 3));
  const output = skill * (1 + bonus(g, "team1"));
  const path = projectChain("instant").map((id) => projectById(id)!);
  // Keep unrelated upgrades (e.g. core replacement) in both comparisons.
  const otherBonus = Object.keys(g.rd.done).reduce(
    (sum, id) =>
      sum +
      (path.some((p) => p.id === id)
        ? 0
        : (projectById(id)?.effects.team1 ?? 0)),
    0,
  );
  // Leave room for spikes before the overload threshold. In the five-year
  // trials, planning right up to 90% regularly left a single handler behind.
  const target = Math.min(0.8, g.p.load);
  const capacity = output * target;
  const before = Math.ceil(work.base / capacity);
  const beforePath = Math.ceil(work.base / (skill * (1 + otherBonus) * target));
  // Keep a handler for exceptions, even after an all-automatic sample.
  const after = before ? Math.max(1, Math.ceil(work.manual / capacity)) : 0;
  function payback(cost: number, handlers: number) {
    const payroll = (handlers - after) * annualSalary(g, 1);
    const maintenance = cost * g.p.maintenance;
    const net = payroll - maintenance;
    return {
      cost,
      maintenance,
      payroll,
      net,
      years: net > 0 ? cost / net : null,
    };
  }
  return {
    ...work,
    target,
    before,
    beforePath,
    after,
    freed: (work.base - work.manual) / output,
    project: payback(projectById("instant")!.cost, before),
    path: payback(
      path.reduce((sum, p) => sum + p.cost, 0),
      beforePath,
    ),
  };
}
