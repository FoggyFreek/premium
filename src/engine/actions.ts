import { recordComplaint, type ComplaintSource } from "./audit";
import {
  applicationRisk,
  conditionFee,
  staffCheckFee,
  unpaidRate,
  type Screening,
} from "./applicationRisk";
import {
  adviceWork,
  legalCapacity,
  legalFee,
  referral,
  settlementShare,
} from "./legal";
import { issueContract } from "./insuredValue";
import { counterPartner, renewPartner } from "./partnerDeals";
import {moduleBook,modulePayment} from "./moduleBook";
import {attachRecords,defaultRuling,evaluate,validRuling,portion,solution,type Ruling} from "./assessment";
import {validSchedule} from "./coverage";
import { schedule, stop, customerEffect } from "./prevention";
import { lastDay, logDecision } from "./journal";
import { officePreview } from "./offices";
import { caseEffect, streakBonus } from "./interviewImpact";
import { availableQuestions, boardFine, canExtend, extraTurnFee, refusalReasons, type Interview } from "./interviews";
import { annualSalary, consultantTeam } from "./markets";
import { hireSkill, introLine } from "./growth";
import {
  type Game,
  type Person,
  collectionFee,
  type Claim,
  openInterview,
  type Action,
  type Product,
  world,
  events,
  standard,
  snapRegion,
  random,
  normal,
  clamp,
  skill,
  claimDetection,
  balance,
  buyLimit,
  shortLimit,
  shortValue,
  tradeFee,
  lockedDays,
  create,
} from "./model";
import { changeReserve, policyYear } from "./performance";
import { elect, settleRecovery } from "./reinsurance";
import {
  expire,
  record,
  screen,
  checksLeft,
  autoConditions,
  reviewBatch,
  reviewStart,
  manualThreshold,
  type Request,
} from "./underwriting";
import {
  sign,
  decline,
  terminate,
  active,
  reviewDue,
  canAdjust,
  partnerPlans,
} from "./partners";
import {
  trackBook,
  trackLapse,
  trackSettlement,
  trackNew,
  runningStudies,
  monthOf,
  LINES,
  sameFocus,
  jointFocus,
  focusFilters,
  needsGroups,
} from "./analytics";
import { deviceCost, flagMeasure, measureById } from "./risk";
import {
  setBacklog,
  stpCeiling,
  stpKeys,
  stpReady,
  sprintLimits,
  ictTeam,
  safeSprintCapacity,
  dataDown,
  focusReady,
  fraudFactors,
  operationsPaused,
  cyberOutage,
  hotfix,
  quarterOf,
  studyDays,
  studySlots,
  partnerWork,
} from "./systems";
export function recordInside(g: Game) {
  if (g.lastInsideDay === g.day) return;
  g.lastInsideDay = g.day;
  g.audit.evidence.insider++;
}
export const news = (g: Game, message: string, interview?: number) => {
  g.newsArchive.push({
    day: lastDay(g),
    headline: message,
    ...(interview !== undefined && {interview}),
  });
  g.news.unshift(message);
  g.news.length = Math.min(12, g.news.length);
};
export const reput = (g: Game, delta: number) => {
  // Only gains taper. Good service at 90 earns a fifth of the credit at 50.
  if (delta > 0 && g.rep > 50)
    delta *= clamp(
      (g.p.reputationMax - g.rep) / Math.max(1, g.p.reputationMax - 50),
    );
  g.rep = clamp(g.rep + delta, g.p.reputationMin, g.p.reputationMax);
};
// Item is a cost category from engine/statement.ts, or a split across several.
export const cost = (
  g: Game,
  n: number,
  item: string | Record<string, number>,
) => {
  g.y.costs += n;
  g.cash -= n;
  if (g.month) g.month.c += n;
  const items = (g.y.items ??= {});
  if (typeof item === "string") items[item] = (items[item] ?? 0) + n;
  else for (const k in item) items[k] = (items[k] ?? 0) + item[k];
};
export function complain(g: Game, source: ComplaintSource) {
  recordComplaint(g, source);
  reput(g, g.p.complaint);
}
export function adjustBook(
  g: Game,
  a: Person,
  sign: number,
  through = g.day - 1,
  terms?: Product,
  screening?: Screening,
) {
  if (sign > 0) {
    g.contracts[a.id] = issueContract(a, terms ?? g.products[a.line]!);
    if (screening) g.contracts[a.id].screening = screening;
  }
  const held = g.contracts[a.id],
    devices = deviceCost(held, a.line, a.segment);
  if (sign < 0) {
    const term = policyYear(g, a, through);
    a.priorEarned = term.earned;
    a.priorDays = term.policyDays;
    delete g.contracts[a.id];
  }
  const n = sign * a.count;
  if (held?.modules) moduleBook(g, a, held, n);
  trackBook(g, a, n, held);
  const unpaid = n * a.premium * unpaidRate(held.screening);
  if (unpaid) g.feeSplit.unpaid = (g.feeSplit.unpaid ?? 0) + unpaid;
  g.fees += n * devices + unpaid;
  g.feeSplit.devices += n * devices;
  // Partner policies pay the agreement's commission; delegated work leaves your teams.
  if (held?.partner !== undefined) {
    const fee = n * a.premium * (held.commission ?? 0);
    g.fees += fee;
    g.feeSplit.partners += fee;
    g.partnerFees[held.partner] = (g.partnerFees[held.partner] ?? 0) + fee;
    if (a.line === 7) {
      if (held.bind) g.legal.bound += n;
      if (held.settles) g.legal.delegated += n;
    }
    if (held.bind) g.delegated[0] += n;
    if (held.settles) g.delegated[1] += n * g.p["freq" + a.line];
  }
  g.annual += a.premium * n;
  g.policies += n;
  const line = g.lines[a.line];
  line.active += n;
  line.annual = line.active ? line.annual + n * a.premium : 0;
  g.exposure += n * g.p["freq" + a.line];
  if (a.channel && held?.partner === undefined)
    g.fees += n * a.premium * g.p.commission;
}
// Your acceptance rules decide: issue, refer to the desk or decline.
export function underwrite(g: Game, a: Person, q: Request, renewal: boolean) {
  if (!renewal && operationsPaused(g)) return false;
  const result = screen(a, g.rules, renewal);
  q.reason = result.reason;
  if (!renewal && result.mode === 0 && applicationRisk(a, false)) {
    const week = reviewBatch(g.day);
    if (autoConditions(g)) {
      if (q.count <= checksLeft(g)) {
        q.condition = true;
        q.automated = true;
        if (g.desk.checks?.week !== week) g.desk.checks = { week, used: 0 };
        g.desk.checks.used += q.count;
      } else q.reviewDay = week;
    } else if (!g.teams[0].count && g.policies >= manualThreshold)
      q.reviewDay = week;
  }
  if (result.mode === 0 && q.reviewDay === undefined) {
    issue(g, q, g.day);
    return true;
  }
  if (result.mode !== 2) g.desk.pending.push(q);
  else {
    record(g, q, "Declined");
    if (result.bias) {
      g.desk.discrimination = true;
      g.desk.biased += q.count;
      g.audit.evidence.excluded += q.count;
      complain(g, "conduct");
      g.ethics = clamp(g.ethics - 0.2, 0, 100);
    }
  }
  return false;
}
// Partner transfers and partner-bound policies skip the acceptance desk log.
export function issue(g: Game, q: Request, start: number, log = true) {
  const a = g.agents[q.agent];
  // Delegated binding and acquired portfolios keep the partner’s own screening.
  const screening = log
    ? applicationRisk(
        a,
        !!q.condition,
        q.renewal ? autoConditions(g) : q.automated,
      )
    : undefined;
  const review = g.impact.history[0];
  if (
    review &&
    q.terms.partner === undefined &&
    g.day < review.forecastStart + 90
  )
    review.issued += q.count;
  if (!q.renewal) {
    a.slot = g.book.length;
    g.book.push(a.id);
    a.joined = start;
    if (screening?.condition)
      cost(g, (q.automated ? staffCheckFee : conditionFee) * q.count, "checks");
    const fee = screening?.condition ? 0 : collectionFee(a, q.count);
    if (fee) cost(g, fee, "arrears");
  } else g.lines[a.line].renewals += a.count;
  a.renewed = start;
  a.owner = 0;
  a.years++;
  a.count = q.count;
  a.premium = q.premium;
  adjustBook(g, a, 1, g.day - 1, q.terms, screening);
  if (!q.renewal) trackNew(g, a);
  if (log) record(g, q, "Accepted");
}
type ClaimsPartner = (typeof world.partners)[number] | null;

function flagClaim(
  g: Game,
  line: number,
  choice: string,
  agent: ClaimsPartner,
  fraud: boolean,
) {
  if (choice === "Investigate") return true;
  if (choice !== "Auto" && !agent) return false;
  if (!agent && cyberOutage(g)) {
    random(g); // Preserve the automatic screening draw during an outage.
    return false;
  }
  const chance = agent ? agent.claims.detect : claimDetection(g, line);
  if (fraud) return random(g) < chance;
  const strict = (g.rules.strict - 50) / 100;
  const multiplier = agent ? 0.5 : (1 + strict * 1.9) * fraudFactors(g).flags;
  return random(g) < g.p.falseFlag * multiplier;
}

function recordService(g: Game, q: Claim, flag: boolean) {
  const { p } = g,
    age = g.day - q.day,
    a = g.agents[q.agent];
  if (age <= p.rush && !flag) {
    reput(g, p.fast);
    a.service = p.serviceFast;
  }
  if (age > p.late) {
    reput(g, p.slow);
    a.service = p.serviceLate;
    if (
      random(g) <
      0.12 * (1 - customerEffect(g, a, q.partner ?? -1, "complaints"))
    )
      complain(g, "claims");
  }
}

// Every reserve released on a claim passes through here, paid or refused.
function releaseReserve(g: Game, q: Claim, amount: number) {
  changeReserve(g, g.agents[q.agent], -amount);
  trackSettlement(g, q, 0, amount);
}

function payClaim(
  g: Game,
  q: Claim,
  flag: boolean,
  agent: ClaimsPartner,
  verdict?: "grant" | "overturned",
) {
  const a = g.agents[q.agent];
  if (flag) {
    reput(g, g.p.falseLoss);
    a.service = -0.1;
  }
  const share = verdict
    ? 1
    : (agent?.claims.leakage ?? (g.rules.hide ? 1 - g.p.exclusion : 1));
  const fraction = q.legal ? settlementShare(g, q) : 1;
  const paid = Math.round(q.amount * share * fraction * 100) / 100;
  q.paid = paid;
  a.ytdPaid += paid;
  g.lines[q.line].paid += paid;
  g.y.claims += paid;
  g.cash -= paid;
  a.paid += paid;
  trackSettlement(g, q, paid, 0);
  q.status = !fraction
    ? "No liability"
    : fraction < 1
      ? "Partial liability"
      : flag
        ? "Cleared & paid"
        : "Paid";

  if (!q.fraud && verdict !== "overturned") recordService(g, q, flag);
}

function recoverClaim(g: Game, q: Claim) {
  const recovery = settleRecovery(g, q);
  if (recovery?.xl) {
    if (!g.y.items.xlRecovery)
      news(g, "Event XL · First reimbursement this year");
    cost(g, -recovery.xl, "xlRecovery");
  }
  if (recovery?.stop) {
    if (!g.y.items.stopRecovery)
      news(g, "Stop-loss · First reimbursement this year");
    cost(g, -recovery.stop, "stopRecovery");
  }
  return recovery ? recovery.stop + recovery.xl : 0;
}

function recordEventSettlement(
  g: Game,
  q: Claim,
  paid: number,
  repChange: number,
) {
  // Follow each event's claims past the reporting boundary. The quarterly
  // totals above always belong to the quarter in which settlement happened.
  if (q.hazard === undefined) return;
  const impact = g.impact.current;
  const origin = quarterOf(q.day);
  const report =
    origin === impact.quarter
      ? impact
      : g.impact.history.find((r) => r.quarter === origin);
  const event = report?.hazards[q.hazard];
  if (event) {
    event.settled++;
    event.paid += paid;
    event.days += g.day - q.day;
    event.rep += repChange;
  }
}

function recordSettlement(g: Game, q: Claim, flag: boolean, repChange: number) {
  modulePayment(g,q);
  const impact = g.impact.current,
    age = g.day - q.day,
    paid = q.paid ?? 0;
  impact.settled++;
  impact.paid += paid;
  impact.claimRep += repChange;
  recordEventSettlement(g, q, paid, repChange);
  if (q.status === "Fraud caught") impact.fraud += q.amount;
  if (!q.fraud && q.status !== "Refused" && q.status !== "Refusal overturned") {
    if (flag) impact.falseFlags++;
    if (age <= g.p.rush && !flag) impact.fast++;
    if (age > g.p.late) impact.late++;
  }
  g.recent.unshift(q);
  if (g.recent.length > 80) g.recent.pop();
}

// A refusal remains reserved until review. Only this final step moves money,
// credits the original treaty and publishes the finding to recent decisions.
function closeInterview(g: Game, c: Interview) {
  const q = c.claim,
    a = g.agents[q.agent],
    before = g.rep;
  if (q.fraud) a.frauds++;
  releaseReserve(g, q, q.amount);
  q.paid = 0;
  let fine = 0;
  if (!c.refusal) payClaim(g, q, false, null, "grant");
  else if (q.fraud) {
    a.caught++;
    q.status = "Fraud caught";
  } else {
    complain(g, "claims");
    a.service = -0.5;
    q.status = "Refused";
    if (c.appeal) {
      payClaim(g, q, false, null, "overturned");
      q.status = "Refusal overturned";
      fine = boardFine(q);
      cost(g, fine, "fines");
      reput(g, -1.7);
    }
  }
  const recovered = recoverClaim(g, q);
  c.result = { day: g.day, fine, recovered, reputation: g.rep - before };
  if (c.conclusion) c.result.effect = caseEffect(g,c,fine);
  recordSettlement(g, q, false, c.result.reputation);
  if (c.refusal)
    news(
      g,
      (fine ? "Valdoria Disputes Board · " : "") +
        "Claim #" +
        q.id +
        " · " +
        q.status +
        (fine ? " · €" + fine + " fine and reputation loss" : ""),
      q.id,
    );
}

// Coverage reviews pay the undisputed portion immediately. Keep the
// unspent reserve on the frozen file until the independent review.
function signAssessment(g: Game, c: Interview, draft: Ruling) {
  if (!validRuling(c, draft)) return;
  const r = attachRecords(c, draft);
  const d = c.assessment!,
    q = c.claim;
  Object.assign(d, evaluate(c, r), { signed: structuredClone(r) });
  for (const [i, loss] of [q, ...(d.linked ?? [])].entries()) {
    const paid = d.linked ? portion(c.terms, d, r, i) : d.initial!;
    loss.released = paid;
    releaseReserve(g, loss, paid);
    if (paid) payClaim(g, { ...loss, amount: paid }, false, null, "overturned");
    loss.paid = paid;
    loss.status = "Under review";
  }
  c.refusal = { citation: r.source, reason: r.reason };
}

function reviewAssessment(g: Game, c: Interview) {
  const q = c.claim,
    d = c.assessment!,
    r = d.signed!,
    a = g.agents[q.agent],
    before = g.rep;
  const due = d.due!,
    paid = d.initial!;
  let recovered = 0,
    short = 0,
    total = 0;
  const answer = solution(d);
  for (const [i, loss] of [q, ...(d.linked ?? [])].entries()) {
    const owed = d.linked ? portion(c.terms, d, answer, i) : due;
    if (loss.valuation) {
      const eligible =
        d.reason !== "pay"
          ? 0
          : d.linked
            ? d.lines[i].options[d.lines[i].answer].value
            : d.lines.reduce((n, row) => n + row.options[row.answer].value, 0);
      loss.valuation = {
        eligible,
        share: c.terms.cover,
        limit: d.limit,
        excess: c.terms.excess,
        due: owed,
      };
    }
    const sent = loss.released!,
      correction = Math.max(0, owed - sent);
    short += correction;
    releaseReserve(g, loss, loss.amount - sent);
    if (correction)
      payClaim(g, { ...loss, amount: correction }, false, null, "overturned");
    loss.paid = sent + correction;
    total += loss.paid;
    recovered += recoverClaim(g, { ...loss, paid: owed });
    if (i > 0) {
      loss.status = correction
        ? "Payment corrected"
        : sent > owed
          ? "Overpaid"
          : "Storm review";
      recordSettlement(g, loss, false, 0);
    }
  }
  d.total = total;
  d.corrected = short;
  d.before = before;
  const penalty = short > 0 || (r.reason === "fraud" && !q.fraud);
  const fine = c.appeal ? Math.round(short / 2) : 0;
  const supported = d.grade === "supported";
  const bonus = supported ? streakBonus(g, c) : 0;
  if (d.linked && short) d.grade = "wrong";
  if (due) a.history++;
  if (q.fraud) a.frauds++;
  if (fine) cost(g, fine, "fines");
  let rep = 0,
    renewal = 0,
    detection = 0;
  if (penalty) {
    recordComplaint(g, "claims");
    g.audit.evidence.refused++;
    a.service = -0.5;
    const accuse = r.reason === "fraud" && !q.fraud;
    rep = accuse
      ? d.public
        ? -12
        : -8
      : fine
        ? d.public
          ? -10
          : -6
        : d.public
          ? -6
          : -3;
    renewal = accuse || fine ? -0.08 : -0.04;
    q.status = accuse
      ? "False accusation"
      : fine
        ? "Refusal overturned"
        : "Payment corrected";
  } else if (paid > due) {
    rep = d.public ? -3 : 0;
    if (q.fraud) detection = -0.06;
    q.status = "Overpaid";
  } else if (!supported) {
    rep = d.public ? -2 : 0;
    q.status = "Unsupported decision";
  } else if (q.fraud) {
    rep = d.public ? 4 : 1;
    detection = 0.06 + bonus;
    a.caught++;
    q.status = "Fraud caught";
  } else if (!due) {
    rep = d.public ? 4 : 0;
    q.status = "No payment due";
  } else {
    rep = d.public ? 6 : 1;
    renewal = 0.02 + bonus;
    q.status = "Verified payment";
    a.service = g.p.serviceFast;
  }
  reput(g, rep);
  d.after = g.rep;
  d.penalty = penalty;
  d.saved = Math.max(0, d.prior - total);
  const scrutiny =
    penalty &&
    !!g.interviews?.some(
      (other) =>
        other !== c &&
        other.result &&
        g.day - other.result.day < 730 &&
        (other.assessment
          ? other.assessment.penalty
          : other.refusal && !other.claim.fraud),
    );

  c.result = {
    day: g.day,
    fine,
    recovered,
    reputation: g.rep - before,
    effect: { renewal, detection, scrutiny, until: g.day + 365 },
  };
  recordSettlement(g, q, false, c.result.reputation);
  news(
    g,
    "Claim #" +
      q.id +
      " · " +
      q.status +
      " · €" +
      d.saved +
      " saved · €" +
      fine +
      " fine · Reputation " +
      before.toFixed(1) +
      " → " +
      g.rep.toFixed(1),
    q.id,
  );
}

export function resolveReview(g: Game) {
  const c = openInterview(g);
  if (c?.refusal && g.day >= c.reviewDay && !operationsPaused(g)) {
    if (c.assessment) reviewAssessment(g, c);
    else closeInterview(g, c);
  }
}

function interviewAction(
  g: Game,
  a: Extract<Action, { kind: "askClaim" | "extendClaim" | "decideClaim" | "assess" }>,
) {
  const c = openInterview(g);
  if (!c || c.claim.id !== a.id || c.refusal || operationsPaused(g)) return;
  if (a.kind === "askClaim") {
    if (availableQuestions(c).some((q) => q.id === a.question))
      c.asked.push(a.question);
  } else if (a.kind === "extendClaim") {
    if (!canExtend(c)) return;
    cost(g, extraTurnFee(c), "investigations");
    c.extra = (c.extra ?? 0) + 1;
  } else if (c.assessment) {
    if (a.kind === "assess") signAssessment(g, c, a.ruling);
    else if (a.verdict === "grant")
      signAssessment(g, c, defaultRuling(c.assessment));
  } else if (a.kind === "assess") return;
  else if (a.verdict === "grant") closeInterview(g, c);
  else if (a.verdict === "reject") {
    const reason = refusalReasons(c).find((r) => r.id === a.citation);
    if (reason) c.refusal = { citation: reason.id, reason: reason.label };
  }
}

// Release the original reserve and credit the original treaty only on completion.
function finishLegal(g: Game, q: Claim, external: boolean) {
  const file = q.legal!;
  file.route = external ? "External" : "Internal";
  if (external) {
    cost(g, file.units * legalFee, "legal");
    g.legal.external += file.units;
  } else {
    g.legal.internal += file.units;
    g.legal.credit -= file.units;
  }
  const before = g.rep;
  releaseReserve(g, q, q.amount);
  payClaim(g, q, file.flag, null);
  recoverClaim(g, q);
  recordSettlement(g, q, file.flag, g.rep - before);
}
export function processLegal(g: Game) {
  // Bank at most a week of capacity, with enough room for one complex case.
  const daily = g.rules.legal ? (legalCapacity(g) - adviceWork(g)) / 365 : 0;
  g.legal.credit = daily
    ? Math.min(Math.max(4, daily * 7), g.legal.credit + daily)
    : 0;
  for (let i = 0; i < g.queue.length; i++) {
    const q = g.queue[i];
    if (!q.legal) continue;
    const external = g.legal.credit < q.legal.units;
    if (external && g.rules.legal === 2) break;
    g.queue.splice(i--, 1);
    finishLegal(g, q, external);
  }
}
export function settle(g: Game, q: Claim, choice = "Auto") {
  const before = g.rep,
    { p, rules: r } = g,
    a = g.agents[q.agent],
    fraud = !!q.fraud;
  // A partner with claims authority settles on its own standards.
  const agent = choice === "Partner" ? world.partners[q.partner!] : null;
  const flag = flagClaim(g, q.line, choice, agent, fraud);
  if (choice === "Investigate") cost(g, p.audit, "investigations");
  const abuse =
    choice === "Auto" &&
    ((r.deny && random(g) < p.denial) || (r.accuse && random(g) < p.mislabel));
  if (q.line === 7 && q.amount > 0 && !(flag && fraud) && !abuse) {
    q.legal = referral(g, q, flag);
    if (agent) {
      q.legal.route = "Delegated";
      g.legal.partner += q.legal.units;
    } else {
      if (!g.rules.legal) return finishLegal(g, q, true);
      q.status = "Legal review";
      // Preserve arrival order for the overdue-claims binary search.
      const index = g.queue.findIndex(
        (other) =>
          other.day > q.day || (other.day === q.day && other.id > q.id),
      );
      g.queue.splice(index < 0 ? g.queue.length : index, 0, q);
      return;
    }
  }
  releaseReserve(g, q, q.amount);
  q.paid = 0;
  if ((flag && fraud) || abuse) {
    if (!abuse) a.caught++;
    q.status = abuse ? "Refused" : "Fraud caught";
    if (!fraud) {
      g.audit.evidence.refused++;
      complain(g, "conduct");
      a.service = -0.5;
    }
  } else payClaim(g, q, flag, agent);
  recoverClaim(g, q);
  recordSettlement(g, q, flag, g.rep - before);
}

export function respond(
  g: Game,
  id: number,
  choice: number,
  automatic = false,
) {
  const index = g.cards.findIndex((c) => c.id === id);
  if (index < 0 || !events.choices[choice]) return;
  const c = g.cards.splice(index, 1)[0],
    card = events.cards[c.type],
    effect = events.choices[choice];
  cost(g, effect.cost * g.p.responseCost * card.impact, "responses");
  reput(g, effect.rep * card.impact);
  g.ethics = clamp(g.ethics + effect.ethics, 0, 100);
  if (choice === 2) g.press += 0.2;
  if (!automatic) news(g, c.title + " — " + card.options[choice]);
}
// Province price factors in 5% steps; none when every province is at 1.
function regionsOf(regions?: number[]) {
  const r = world.cities.map((_, i) => snapRegion(regions?.[i] ?? 1));
  return r.some((v) => v !== 1) ? r : undefined;
}
type ActionOf<K extends Action["kind"]> = Extract<Action, { kind: K }>;

function tuneBalance(g: Game, a: ActionOf<"tune">) {
  const { p } = g;
  if (g.campaign?.mode === "ranked" || (g.campaign && a.key === "years"))
    return;
  const spec = balance.values[a.key as keyof typeof balance.values];
  if (spec && Number.isFinite(a.value))
    p[a.key] = clamp(a.value, spec.min, spec.max);
  if (g.office < 0)
    Object.assign(g, create(g.seed, p), {
      campaign: g.campaign,
      interviews: g.interviews,
    });
}

function openOffice(g: Game, a: ActionOf<"office">) {
  if (!Number.isInteger(a.city) || !world.cities[a.city]) return;
  const { p } = g;
  const price = p["office" + a.city];
  if (price > g.cash) return;
  g.office = a.city;
  g.cash -= price;
  g.teams.forEach((t, i) => (t.skill = hireSkill(g, i)));
  for (let i = 0; i < p.products; i++) g.products[i] = standard(p, i);
  news(
    g,
    "Headquarters established in " +
      world.cities[a.city].name +
      " · Launch a product to start selling",
  );
}

function retireProduct(g: Game, line: number) {
  const { p } = g;
  expire(g, line);
  reput(g, -p.retire);
  g.book = g.book.filter((i) => {
    const x = g.agents[i];
    // Partner books keep their own terms until renewal.
    if (x.line !== line || g.contracts[i]?.partner !== undefined) return true;
    trackLapse(g, x, x.count);
    adjustBook(g, x, -1, g.day);
    x.owner = 1;
    x.count = 0;
    x.years = 0;
    return false;
  });
}

function updateProduct(g: Game, a: ActionOf<"product">) {
  const { line } = a;
  let { value } = a;
  if (!Number.isInteger(line) || !world.lines[line]) return;
  if (value?.modules !== undefined) {
    if (!validSchedule(line, value) || value.excess >= g.p["sev" + line]) return;
    value = structuredClone(value);
  }
  if (!value && g.products[line]) retireProduct(g, line);
  if (!value) g.book.forEach((id, slot) => (g.agents[id].slot = slot));
  let status = "Retired";
  if (value) status = g.products[line] ? "Terms updated" : "Now on sale";
  news(g, world.lines[line] + " · " + status);
  // Only measures an analyst has unlocked (or already in the terms) can be used.
  const before = g.products[line]?.measures ?? [];
  const after = (value?.measures ?? []).filter(
    (id, i, all) =>
      all.indexOf(id) === i &&
      measureById.get(id)?.line === line &&
      (g.unlocked.includes(id) || before.includes(id)),
  );
  if (value) {
    const { regions, ...terms } = value;
    const priced = regionsOf(regions);
    value = { ...terms, measures: after, ...(priced && { regions: priced }) };
    for (const flag of ["proof", "wait", "frame"] as const) {
      const m = flagMeasure(line, flag);
      value[flag] = !!m && after.includes(m.id);
    }
  }
  for (const id of new Set([...before, ...after]))
    if (before.includes(id) !== after.includes(id))
      g.measureLog.push({ day: g.day, line, id, on: after.includes(id) });
  g.products[line] = value ? { ...value } : null;
}

function updateRegion(g: Game, a: ActionOf<"region">) {
  const x = g.products[a.line];
  if (!x || x.partner !== undefined || !world.cities[a.area]) return;
  const regions = world.cities.map((_, i) => x.regions?.[i] ?? 1);
  regions[a.area] = snapRegion(a.value);
  const terms = { ...x };
  delete terms.regions;
  const priced = regionsOf(regions);
  g.products[a.line] = { ...terms, ...(priced && { regions: priced }) };
}

function startStudy(g: Game, a: ActionOf<"study">) {
  const { p } = g;
  const { focus, metric } = a;
  const analysts = g.teams[3].count,
    running = runningStudies(g);
  if (
    (a.intro && (focus.line < 0 || focus.line !== introLine(g))) ||
    !analysts ||
    dataDown(g) ||
    !focusReady(g, focus) ||
    (jointFocus(focus) &&
      needsGroups(focusFilters(focus)) &&
      [...g.months, g.month].some(
        (m) => m.m >= a.from && m.m <= a.to && m.groups === undefined,
      )) ||
    running.length >= studySlots(g) ||
    g.cash < p.studyFee ||
    focus.line < -1 ||
    focus.line >= LINES ||
    a.from > a.to ||
    a.to > monthOf(g.day) ||
    running.some((s) => s.metric === metric && sameFocus(s.focus, focus))
  )
    return;
  if (p.studyFee) cost(g, p.studyFee, "studies");
  g.studies.push({
    id: ++g.serial,
    intro: a.intro,
    focus: structuredClone(focus),
    metric,
    from: a.from,
    to: a.to,
    day: g.day,
    due: g.day + studyDays(g),
    done: false,
  });
  news(g, "Data room · Analysts start a study");
}

function changeStaff(g: Game, a: ActionOf<"staff">) {
  const { p } = g;
  const t = g.teams[a.team];
  if (a.delta > 0)
    t.skill =
      (t.skill * t.count + hireSkill(g, a.team, a.delta) * a.delta) /
      (t.count + a.delta);
  const change = Math.max(-t.count, a.delta);
  if (change)
    cost(
      g,
      (Math.abs(change) * annualSalary(g, a.team) * (change > 0 ? 7 : 30)) / 365,
      change > 0 ? "recruitment" : "severance",
    );
  t.count += change;
  if (change > 0) {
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
  } else {
    t.hired.length = t.count;
    t.onboarding.length = t.count;
  }
  if (a.team === consultantTeam) {
    if (change > 0) g.consultantDays.push(...Array(change).fill(0));
    else g.consultantDays.length = t.count;
  }
}

// Internal covers bypass the order lock without restarting it.
export function coverShort(g: Game, sector: number, amount: number) {
  const s = g.stocks[sector];
  if (!s.short || amount <= 0) return;
  const value = shortValue(s);
  const fee = Math.min(value, amount) * tradeFee;
  if (amount >= value - 1e-8) s.short = undefined;
  else s.short.units -= amount / s.price;
  cost(g, fee, "trading");
  g.shortBook.fees += fee;
}

function tradeShort(g: Game, a: ActionOf<"short">) {
  const s = g.stocks[a.sector];
  if (
    lockedDays(g) ||
    !s ||
    !a.sector ||
    !Number.isInteger(a.sector) ||
    !Number.isFinite(a.amount)
  )
    return;
  if (a.amount < 0 && s.short) coverShort(g, a.sector, -a.amount);
  else {
    const amount = Math.min(a.amount, shortLimit(g, a.sector));
    if (amount < 0.01) return;
    const old = s.short;
    const units = (old?.units ?? 0) + amount / s.price;
    s.short = {
      units,
      entry: ((old ? old.entry * old.units : 0) + amount) / units,
    };
    cost(g, amount * tradeFee, "trading");
    g.shortBook.fees += amount * tradeFee;
  }
  if (g.campaign?.mode === "ranked") g.allocation.traded = g.day;
}
function tradeStock(g: Game, a: ActionOf<"trade">) {
  if (lockedDays(g) || !g.stocks[a.sector] || !Number.isFinite(a.amount))
    return;
  const s = g.stocks[a.sector],
    amount = clamp(a.amount, -s.units * s.price, buyLimit(g, a.sector));
  s.units = amount <= -s.units * s.price ? 0 : s.units + amount / s.price;
  g.cash -= amount;
  if (amount) {
    cost(g, Math.abs(amount) * tradeFee, "trading");
    if (g.campaign?.mode === "ranked") g.allocation.traded = g.day;
  }
}

function respondToCard(g: Game, a: ActionOf<"respond">) {
  const card = g.cards.find((c) => c.id === a.id);
  if (
    card &&
    a.remember &&
    !events.cards[card.type].emergency &&
    events.choices[a.choice]
  )
    g.standing[card.type] = { choice: a.choice, uses: 0 };
  respond(g, a.id, a.choice);
}

function reinforceEvent(g: Game, a: ActionOf<"reinforce">) {
  const { p } = g;
  const card = g.cards.find((c) => c.id === a.id);
  if (card?.hazard === undefined) return;
  const event = g.active.find((e) => e.hazard === card.hazard);
  if (!event || event.reinforced || event.end <= g.day + 1) return;
  cost(g, p.responseCost * events.cards[card.type].impact, "responses");
  event.reinforced = true;
  g.cards.splice(g.cards.indexOf(card), 1);
  news(g, card.title + " — Temporary claim handler assigned");
}

function decideRequest(g: Game, a: ActionOf<"decide">) {
  const index = g.desk.pending.findIndex((q) => q.id === a.id);
  if (index < 0) return;
  const q = g.desk.pending[index];
  if (g.day < reviewStart(q)) return;
  if (a.accept && !q.renewal && operationsPaused(g)) return;
  if (
    a.accept &&
    (g.suspended > g.day ||
      (q.terms.partner === undefined && !g.products[g.agents[q.agent].line]))
  )
    return;
  g.desk.pending.splice(index, 1);
  if (a.accept) {
    if (a.condition && applicationRisk(g.agents[q.agent], true))
      q.condition = true;
    issue(g, q, g.day + 1);
  } else record(g, q, "Declined");
}

export function partnerAnalysisDays(g: Game, id: number) {
  const effort = g.offers[id].state === "signed" ? 4.5 : 3;
  return Math.ceil((g.p.analysisDays * effort) / Math.max(1, skill(g, 3)));
}

export function partnerAnalysisFee(g: Game, id: number) {
  return g.offers[id]?.state === "signed"
    ? Math.round((g.p.analysisFee * 2) / 3)
    : g.p.analysisFee;
}
export function partnerAnalysisBlock(g: Game, id: number) {
  const o = g.offers[id];
  if (!o || o.arrives > g.day || (o.state !== "pending" && !active(g, id)))
    return "No eligible book";
  if (o.analysis) return "Analysis underway";
  if (o.state === "pending" && o.estimate) return "Already analysed";
  if (o.state === "signed" && g.day < reviewDue(o)) return "More time needed";
  if (!g.teams[3].count) return "Hire an analyst";
  if (dataDown(g)) return "Data warehouse offline";
  if (
    partnerWork(g) >= g.teams[3].count ||
    runningStudies(g).length >= studySlots(g)
  )
    return "All analysts busy";
  if (g.cash < partnerAnalysisFee(g, id)) return "Insufficient cash";
  return "";
}

function handleOffer(
  g: Game,
  a: ActionOf<"analyse" | "decline" | "terminate" | "accept">,
) {
  const { p } = g;
  const o = g.offers[a.id],
    info = world.partners[a.id];
  if (!o || o.arrives > g.day || o.state !== "pending") return;
  if (a.kind === "analyse") {
    if (partnerAnalysisBlock(g, a.id)) return;
    cost(g, p.analysisFee, "analysis");
    o.analysis = partnerAnalysisDays(g, a.id);
  } else if (a.kind === "accept") sign(g, a.id, a.services);
  else {
    decline(g, a.id);
    news(g, info.name + " · Offer declined");
  }
}

export function act(g: Game, a: Action) {
  if (g.ending) return;
  if (a.kind === "tune") {
    return tuneBalance(g, a);
  }
  if (a.kind === "office" && g.office === -1) {
    return openOffice(g, a);
  }
  if (g.office < 0) return;
  switch (a.kind) {
    case "branch": {
      const plan = officePreview(g, a.area);
      if (!plan?.canBuild || plan.level !== a.level) return;
      cost(g, plan.price, "construction");
      g.offices[a.area].opens = g.day + plan.days;
      logDecision(g, a);
      return;
    }
    case "prevent":
      schedule(g, a.plan);
      return;
    case "stopPrevention":
      stop(g, a.id);
      return;
    case "reinsurance":
      elect(g, a.year, a.choice);
      break;
    case "product":
      return updateProduct(g, a);
    case "region":
      return updateRegion(g, a);
    case "study":
      return startStudy(g, a);
    case "rule":
      if (a.key === "legal" && ![0, 1, 2].includes(a.value)) return;
      if (
        a.key.startsWith("stp") &&
        (!stpReady(g) ||
          !stpKeys.includes(a.key) ||
          !Number.isSafeInteger(a.value) ||
          a.value < 0 ||
          a.value > stpCeiling(g))
      )
        return;
      if (a.key === "inside" && a.value) {
        g.insideUsed = true;
        recordInside(g);
      }
      g.rules[a.key] = a.value;
      break;
    case "staff":
      return changeStaff(g, a);
    case "dismissResignation":
      g.resignations = g.resignations.filter(
        (n) => n.team !== a.team || n.day !== a.day,
      );
      return;
    case "sprintCapacity":
      if (
        Number.isInteger(a.value) &&
        a.value >= sprintLimits.min &&
        a.value <= sprintLimits.max
      ) {
        g.rd.sprintCapacity = a.value;
        g.rd.pendingSafeSprint = false;
      }
      break;
    case "backlog":
      setBacklog(g, a.projects);
      break;
    case "hotfix":
      hotfix(g, a.system);
      break;
    case "trade":
      return tradeStock(g, a);
    case "short":
      return tradeShort(g,a);
    case "forgetResponse":
      delete g.standing[a.type];
      break;
    case "respond":
      return respondToCard(g, a);
    case "reinforce":
      return reinforceEvent(g, a);
    case "decide":
      return decideRequest(g, a);
    case "assess":
    case "askClaim":
    case "extendClaim":
    case "decideClaim":
      return interviewAction(g, a);
    case "claim": {
      if (operationsPaused(g)) return;
      const i = g.queue.findIndex((q) => q.id === a.id);
      if (
        i >= 0 &&
        !g.queue[i].legal &&
        ["Pay", "Investigate"].includes(a.choice)
      )
        settle(g, g.queue.splice(i, 1)[0], a.choice);
      break;
    }
    case "counterPartner":
      return counterPartner(g, a.id, a.cuts, a.services);
    case "renewPartner":
      return renewPartner(g, a.id, a.measures);
    case "terminate":
      terminate(g, a.id);
      break;
    case "reviewPartner": {
      const o = g.offers[a.id];
      if (o?.state !== "signed" || partnerAnalysisBlock(g, a.id)) return;
      cost(g, partnerAnalysisFee(g, a.id), "analysis");
      o.analysis = partnerAnalysisDays(g, a.id);
      return;
    }
    case "adjustPartner": {
      if (!Object.hasOwn(partnerPlans, a.plan) || !canAdjust(g, a.id)) return;
      const o = g.offers[a.id];
      o.reviews.at(-1)!.decision = o.plan = a.plan;
      news(
        g,
        world.partners[a.id].name +
          " · " +
          partnerPlans[a.plan].name +
          " for new sales and renewals",
      );
      return;
    }
    case "analyse":
    case "decline":
    case "accept":
      return handleOffer(g, a);
  }
}
export function finishAnalysis(g: Game, i: number) {
  const o = g.offers[i];
  o.estimate = clamp(
    o.loss + (normal(g) * g.p.diligence) / Math.max(1, skill(g, 3)),
    0.1,
    2,
  );
  news(g, world.partners[i].name + " · Analysis ready");
}
