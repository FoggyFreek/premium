import { openAlerts, studyMetrics } from "../engine/analytics";
import { consultantTeam } from "../engine/markets";
import {
  interviewDue,
  longWaitDays,
  overdueClaims,
  world,
  type Game,
} from "../engine/model";
import { renewalDays } from "../engine/partnerDeals";
import { active, canAdjust } from "../engine/partners";
import { needsRenewal, renewalReminderDay } from "../engine/reinsurance";
import {
  dataDown,
  developmentBlock,
  ictTeam,
  intakeDown,
  onMaintenance,
  outageTitle,
} from "../engine/systems";
import {
  autoConditions,
  biased,
  filters,
  manualThreshold,
  readyRequests,
  reviewDays,
  reviewStart,
} from "../engine/underwriting";
import { date, grouped } from "../lib/format";
import { translator } from "../lib/i18n";

const tr = translator("app");

// Keep warning IDs independent of translated text and changing queue sizes.
type Warnings = Record<string, string>;
export type NavigationStatus = {
  count?: number;
  warnings?: Warnings;
  workload?: { name: string; load: number | null; high: boolean }[];
};

export function workforceStatus(g: Game): NavigationStatus {
  const warnings: Warnings = {};
  const workload = [];
  const busy = [],
    sick = [];
  for (const [i, team] of g.teams.entries()) {
    if (!team.count) continue;
    const name = tr(i === consultantTeam ? "Investment team" : world.teams[i]);
    const high = team.load > g.p.load;
    workload.push({
      name,
      load: i === ictTeam && onMaintenance(g) ? null : team.load,
      high,
    });
    if (high) busy.push(name);
    if (team.sick > 0.1) sick.push(name);
  }
  if (busy.length)
    warnings.workload = tr("High workload in {0}", busy.join(", "));
  if (sick.length)
    warnings.sick = tr("Sick leave above 10% in {0}", sick.join(", "));
  const complaints = g.audit.complaintStats;
  if (complaints?.noticeDay !== undefined && !g.teams[4].count)
    warnings.service = tr(
      "Customer service unstaffed, {0} complaints",
      grouped(complaints.unstaffed),
    );
  return { warnings, workload };
}

export function claimsStatus(g: Game): NavigationStatus {
  const warnings: Warnings = {};
  const overdue = overdueClaims(g);
  const long = overdueClaims(g, longWaitDays);
  const interview = interviewDue(g) && g.interviews?.[0];
  if (overdue) warnings.overdue = tr("Overdue claims ({0})", grouped(overdue));
  if (long)
    warnings.longWait = tr(
      "Waiting over {0} days ({1})",
      longWaitDays,
      grouped(long),
    );
  if (interview)
    warnings[`interview-${interview.claim.id}`] = tr(
      "Interview awaiting a decision",
    );
  return { count: g.queue.length + Number(!!interview), warnings };
}

// Match the new business path in underwrite. Checked applications and weekly
// overflow never pass unchecked, even when the team runs out of capacity.
function acceptsFlagged(g: Game) {
  return (
    !g.rules.reviewAll &&
    !autoConditions(g) &&
    (g.teams[0].count > 0 || g.policies < manualThreshold) &&
    filters.some(([key]) => !g.rules[key]) &&
    !intakeDown(g) &&
    (g.products.some(Boolean) ||
      g.offers.some((o, i) => o.reach && !o.services.accept && active(g, i)))
  );
}

export function underwritingStatus(g: Game): NavigationStatus {
  const warnings: Warnings = {};
  const ready = readyRequests(g);
  if (!g.teams[0].count) warnings.unstaffed = tr("No underwriter on staff");
  if (g.suspended > g.day)
    warnings.suspended = tr("New sales suspended until {0}", date(g.suspended));
  else if (acceptsFlagged(g))
    warnings.flagged = tr("Flagged applications can pass without conditions");
  const violations =
    world.illegal.filter(([key]) => g.rules[key]).length +
    Number(biased(g.rules));
  if (violations)
    warnings.violations = tr("Active compliance violations ({0})", violations);
  const urgent = ready.filter((q) => reviewStart(q) + reviewDays - g.day <= 2);
  if (urgent.length)
    warnings.expiring = tr(
      "Quotes expiring within two days ({0})",
      grouped(urgent.length),
    );
  return { count: ready.length, warnings };
}

export function researchStatus(g: Game): NavigationStatus {
  const warnings: Warnings = {};
  for (const { outage } of g.rd.systems) {
    if (outage)
      warnings[`${outage.kind}-${outage.start}`] = tr(
        outageTitle(outage.kind),
      ).replace(" · ", " — ");
  }
  const block = developmentBlock(g);
  if (block === "staff")
    warnings.staff = tr("Development paused, no developers");
  if (block === "cash")
    warnings.cash = tr("Development paused, insufficient cash");
  return { count: Object.keys(warnings).length, warnings };
}

export function partnerStatus(g: Game): NavigationStatus {
  const warnings: Warnings = {};
  let count = 0;
  for (const [i, offer] of g.offers.entries()) {
    const renewal = offer.deal.renewal;
    const pending = offer.arrives <= g.day && offer.state === "pending";
    if (renewal || pending || canAdjust(g, i)) count++;
    if (renewal || pending) {
      const deadline = renewal
        ? renewal.day + renewalDays - 1
        : offer.arrives + Math.round(g.p.offerValid) - 1;
      if (deadline >= g.day && (renewal || deadline - g.day <= 2))
        warnings[`${i}-${deadline}`] = tr(
          renewal ? "Renew {0} by {1}" : "{0} offer expires {1}",
          world.partners[i].name,
          date(deadline),
        );
    }
  }
  return { count, warnings };
}

export function dataRoomStatus(g: Game): NavigationStatus {
  const alerts = g.teams[3].count && !dataDown(g) ? openAlerts(g) : [];
  const warnings: Warnings = {};
  for (const { id, label } of studyMetrics) {
    const lines = alerts
      .filter((a) => a.metric === id)
      .map((a) => tr(world.lines[a.line]));
    if (lines.length)
      warnings[id] = tr(
        "{0} above expected levels for {1}",
        tr(label),
        lines.join(", "),
      );
  }
  return { count: alerts.length, warnings };
}

export function reinsuranceStatus(g: Game): NavigationStatus {
  return !g.ending && g.day % 365 >= renewalReminderDay && needsRenewal(g)
    ? {
        count: 1,
        warnings: { renewal: tr("No reinsurance arranged for January") },
      }
    : {};
}

export function investmentStatus(g: Game): NavigationStatus {
  return g.rules.inside
    ? { warnings: { inside: tr("Insider trading enabled") } }
    : {};
}
