import { type Game, overdueClaims, ratio } from "../engine/model";
import { filters } from "../engine/underwriting";

export function earlySolvencyLoss(g: Game) {
  return (
    g.day <= 365 &&
    (g.ending === "Bankrupt" ||
      (g.ending === "Licence revoked" && g.solvencyReview?.day === g.day))
  );
}

// Stable keys are shared across companies and releases.
export const achievements = {
  office: {
    name: "Home base",
    group: "Firsts",
    rule: "Open your first headquarters.",
    topic: "office",
    hint: "You can reach every prospect in your home province. Check Office network in Investments before expanding.",
  },
  product: {
    name: "Open for business",
    group: "Firsts",
    rule: "Launch your first product.",
    topic: "product",
    hint: "New customers can now apply. You decide which applications need a closer look.",
  },
  partner: {
    name: "Better together",
    group: "Firsts",
    rule: "Sign your first partnership.",
    topic: "partner",
    hint: "Check who handles claims. For a continuing partnership, compare the annual result with the fees at renewal.",
  },
  campaign: {
    name: "Word gets around",
    group: "Firsts",
    rule: "Start your first prevention campaign.",
    topic: "campaign",
    hint: "Check campaign History for spending and savings. For market awareness, watch applications and renewals too.",
  },
  review: {
    name: "Second look",
    group: "Operations",
    rule: "Set your first rule to Review.",
    topic: "review",
    hint: "New applications that match go to the review queue. They expire after seven days.",
  },
  claim: {
    name: "Case closed",
    group: "Firsts",
    rule: "Settle your first in-house claim.",
    topic: "claim",
    hint: "The reserve is released when you settle. Check the next file before it gets overdue.",
  },
  treaty: {
    name: "Safety net",
    group: "Operations",
    rule: "Start a year with reinsurance in force.",
    topic: "treaty",
    hint: "Your cover lasts one calendar year. Check your exposure before renewing.",
  },
  invest: {
    name: "Money at work",
    group: "Firsts",
    rule: "Complete your first investment purchase.",
    topic: "invest",
    hint: "Holdings change your required capital. Keep an eye on solvency after each trade.",
  },
  hire: {
    name: "Now hiring",
    group: "Firsts",
    rule: "Hire your first team member.",
    topic: "hire",
    hint: "New hires start at 75% output under standard rules. Allow time for them to reach full speed.",
  },
  ship: {
    name: "Ship it!",
    group: "Firsts",
    rule: "Deliver your first Product & ICT project.",
    topic: "ship",
    hint: "Successful delivery unlocks the improvement. Watch its effect next quarter.",
  },
  cause: {
    name: "Follow the clues",
    group: "Operations",
    rule: "Complete a study that identifies a root cause.",
    topic: "cause",
    hint: "A finding can unlock a new risk measure in Products & pricing.",
  },
  measure: {
    name: "An ounce of prevention",
    group: "Firsts",
    rule: "Apply your first risk measure to a product.",
    topic: "measure",
    hint: "Stricter terms can cut losses and cost you sales. Watch both after the change.",
  },
  combined: {
    name: "Under a hundred",
    group: "Finance",
    rule: "Close a year with earned premium and a COR below 100%.",
    topic: "combined",
    hint: "Your earned premiums covered both claims and operating costs, before investment results.",
  },
  buffer: {
    name: "Room to breathe",
    group: "Finance",
    rule: "Stay at or above 150% solvency for all 12 month-ends in a year.",
    topic: "buffer",
    hint: "At 150%, you hold one and a half times the required capital.",
  },
  profit: {
    name: "In the black",
    group: "Firsts",
    rule: "Record your first profitable year.",
    topic: "combined",
    hint: "Net profit includes investment results. Compare it with your underwriting result.",
  },
  returns: {
    name: "Going steady",
    group: "Finance",
    rule: "Finish a year with a positive investment result.",
    topic: "invest",
    hint: "Compare investment results with trading and borrowing costs in the statement.",
  },
  basket: {
    name: "Mixed basket",
    group: "Finance",
    rule: "Hold bonds and long positions in three equity sectors at once.",
    topic: "invest",
    hint: "Compare the capital charge for each type of holding.",
  },
  gold: {
    name: "Good as gold",
    group: "Mastery",
    rule: "Finish three years in a row with COR below 95% and earned premium in each.",
    topic: "combined",
    hint: "Check whether your best line is carrying a weaker one.",
  },
  storm: {
    name: "Stormproof",
    group: "Mastery",
    rule: "Receive an Event XL recovery while solvent.",
    topic: "treaty",
    hint: "Compare total event losses with the amount your treaty recovered.",
  },
  rebound: {
    name: "On the rebound",
    group: "Mastery",
    rule: "Close a profitable year after a loss-making year in the same company.",
    topic: "combined",
    hint: "Check the two annual reports to see where the recovery came from.",
  },
  clear: {
    name: "All caught up",
    group: "Operations",
    rule: "Clear every overdue in-house claim after having at least ten.",
    topic: "claim",
    hint: "Check the queue before another claim reaches day eight.",
  },
  grade: {
    name: "Top of the class",
    group: "Mastery",
    rule: "Earn an A in a partner performance review.",
    topic: "partner",
    hint: "An A means reported claims and allocated expenses used less than 80% of premiums.",
  },
  forecast: {
    name: "Watchful eye",
    group: "Operations",
    rule: "View a forecast with Early-warning models in Country history.",
    topic: "office",
    hint: "Forecasts use published observations. Compare them with next year’s results.",
  },
  teams: {
    name: "Full house",
    group: "Operations",
    rule: "Have staff in every department at the same time, including Jurists.",
    topic: "hire",
    hint: "Compare workloads before adding more people.",
  },
  bankrupt: {
    name: "Short shelf life",
    group: "Hard lessons",
    rule: "Lose your licence over solvency in your first year.",
    topic: "buffer",
    hint: "You get one solvency warning. Check your capital buffer before expanding.",
  },
  upside: {
    name: "Upside down",
    group: "Hard lessons",
    rule: "Close a year with earned premium and a COR above 120%.",
    topic: "combined",
    hint: "You spent more than €1.20 per euro earned. Separate claims from operating costs.",
  },
  thin: {
    name: "On thin ice",
    group: "Hard lessons",
    rule: "End a month with solvency from 100% to just under 110%.",
    topic: "buffer",
    hint: "Look for changes in claim reserves and investment charges before taking on more risk.",
  },
  failed: {
    name: "Back to the drawing board",
    group: "Hard lessons",
    rule: "Have a development project fail testing and enter rework.",
    topic: "ship",
    hint: "Keep a delayed project in development until it ships.",
  },
  expired: {
    name: "Missed the boat",
    group: "Hard lessons",
    rule: "Let a referred application expire.",
    topic: "review",
    hint: "Review the oldest files first. Each application has seven days.",
  },
  squeeze: {
    name: "Squeezed",
    group: "Hard lessons",
    rule: "Have a short forced closed by a loss limit or margin call.",
    topic: "invest",
    hint: "A rising sector can force a buyback even during a trading lock.",
  },
} as const;
export type Badge = keyof typeof achievements;
export const badgeIds = Object.keys(achievements) as Badge[];
export type Topic = (typeof achievements)[Badge]["topic"];
export const groups = [
  "Firsts",
  "Operations",
  "Finance",
  "Mastery",
  "Hard lessons",
] as const;
export const milestones = badgeIds.filter(
  (id) => achievements[id].group !== "Hard lessons",
);

export const emptyProgress = () => ({ backlog: false, year: 0, months: 0 });
type Progress = ReturnType<typeof emptyProgress>;

// Observe completed actions and days. Only the career's scratch counters change.
// A final report can cover a partial year, but period counts full years only.
export function observe(
  g: Game,
  progress: Progress,
  closedDay = false,
): Badge[] {
  if (g.office < 0) return [];
  const qualified: Badge[] = ["office"];
  const has = (id: Badge, condition: boolean) => {
    if (condition) qualified.push(id);
  };
  has(
    "product",
    g.products.some((p, i) => !!p && i >= g.initial.products),
  );
  has(
    "partner",
    g.offers.some((o) => o.state === "signed" || o.state === "ended"),
  );
  has(
    "grade",
    g.offers.some(
      (o) =>
        o.reviews.some((r) => r.grade === "A") ||
        o.previousReviews.some((r) => r.grade === "A"),
    ),
  );
  has(
    "campaign",
    g.prevention.some((p) => p.launched),
  );
  has("review", !!g.rules.reviewAll || filters.some(([k]) => g.rules[k] === 1));
  has(
    "claim",
    g.recent.some((q) => q.due === undefined),
  );
  has(
    "hire",
    g.teams.some((t) => t.count > 0),
  );
  has(
    "teams",
    g.teams.every((t) => t.count > 0),
  );
  has(
    "ship",
    Object.keys(g.rd.done).length > 0 || g.rd.history.some(r=>!r.delay),
  );
  has("failed", g.rd.history.some(r=>r.delay>0));
  has(
    "cause",
    g.studies.some((s) => s.done && s.result?.kind === "cause"),
  );
  has(
    "measure",
    g.measureLog.some((m) => m.on),
  );
  has(
    "invest",
    g.stocks.some((s) => s.units > 0),
  );
  has(
    "basket",
    g.stocks[0].units > 0 &&
      g.stocks.slice(1).filter((s) => s.units > 0).length >= 3,
  );
  has("squeeze", g.shortBook.calls > 0);
  const treaties = Object.values(g.reinsurance.years);
  has("treaty", treaties.length > 0);
  has("storm", treaties.some((t) => t.paid.xl > 0) && ratio(g) >= g.p.solvency);
  has("bankrupt", earlySolvencyLoss(g));
  has(
    "expired",
    g.desk.recent.some(
      (q) => q.decision === "Expired" && q.reason === "Offer timed out",
    ),
  );
  const overdue = overdueClaims(g);
  if (overdue >= 10) progress.backlog = true;
  has("clear", progress.backlog && overdue === 0);
  // Match the monthly regulator checks, including day 365.
  const day = ((g.day - 1) % 365) + 1,
    month = Math.floor((day * 12) / 365);
  if (closedDay && g.day > 0 && month > Math.floor(((day - 1) * 12) / 365)) {
    const year = Math.ceil(g.day / 365);
    if (progress.year !== year) {
      progress.year = year;
      progress.months = 0;
    }
    const solvency = ratio(g);
    const bit = 1 << (month - 1);
    progress.months =
      solvency >= 150 ? progress.months | bit : progress.months & ~bit;
    has("thin", solvency >= 100 && solvency < 110);
    has("buffer", month === 12 && progress.months === 4095);
  }
  const years = g.reports.slice(0, g.period);
  has(
    "profit",
    years.some((y) => y.profit > 0),
  );
  has(
    "returns",
    years.some((y) => y.investments > 0),
  );
  has(
    "rebound",
    years.some((y, i) => y.profit > 0 && years[i - 1]?.profit < 0),
  );
  has(
    "combined",
    years.some((y) => y.premium > 0 && y.combined !== null && y.combined < 100),
  );
  has(
    "upside",
    years.some((y) => y.premium > 0 && y.combined !== null && y.combined > 120),
  );
  let streak = 0;
  for (const y of years) {
    streak =
      y.premium > 0 && y.combined !== null && y.combined < 95 ? streak + 1 : 0;
    if (streak === 3) {
      qualified.push("gold");
      break;
    }
  }
  return qualified;
}
