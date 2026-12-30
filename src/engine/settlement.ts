// Paying, refusing and recovering claims. Every reserve is released here once.
import { trackSettlement } from "./analytics";
import { hiddenExclusion, wordOfMouth } from "./conduct";
import { world, random } from "./core";
import {
  settlementShare,
  legalFee,
  legalCapacity,
  adviceWork,
  referral,
} from "./legal";
import type { Game, Claim } from "./model";
import { modulePayment } from "./moduleBook";
import { changeReserve } from "./performance";
import { reput, complain, news, cost } from "./posting";
import { customerEffect } from "./prevention";
import { settleRecovery } from "./reinsurance";
import { claimDetection } from "./state";
import { cyberOutage, fraudFactors } from "./systemStatus";
import { quarterOf } from "./systems";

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
export function releaseReserve(g: Game, q: Claim, amount: number) {
  changeReserve(g, g.agents[q.agent], -amount);
  trackSettlement(g, q, 0, amount);
}

export function payClaim(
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
  if (
    !verdict &&
    !agent &&
    !q.fraud &&
    g.rules.hide &&
    paid < Math.round(q.amount * fraction * 100) / 100
  )
    hiddenExclusion(g, q.id);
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

export function recoverClaim(g: Game, q: Claim) {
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

export function claimEvent(g: Game, q: Claim) {
  if (q.hazard === undefined) return;
  const impact = g.impact.current;
  const origin = quarterOf(q.incidentDay ?? q.day);
  const report =
    origin === impact.quarter
      ? impact
      : g.impact.history.find((r) => r.quarter === origin);
  return report?.hazards[q.hazard];
}

function recordEventSettlement(
  g: Game,
  q: Claim,
  paid: number,
  repChange: number,
) {
  // Follow each event's claims past the reporting boundary. The quarterly
  // totals above always belong to the quarter in which settlement happened.
  const event = claimEvent(g, q);
  if (event) {
    event.settled++;
    event.paid += paid;
    event.days += g.day - q.day;
    event.rep += repChange;
  }
}

export function recordSettlement(
  g: Game,
  q: Claim,
  flag: boolean,
  repChange: number,
) {
  modulePayment(g, q);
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
export function settlementChecks(g: Game, q: Claim, choice = "Auto") {
  const { p, rules: r } = g;
  // A partner with claims authority settles on its own standards.
  const agent = choice === "Partner" ? world.partners[q.partner!] : null;
  const flag = flagClaim(g, q.line, choice, agent, !!q.fraud);
  const abuse =
    choice === "Auto" &&
    ((r.deny && random(g) < p.denial) || (r.accuse && random(g) < p.mislabel));
  return { agent, flag, abuse };
}
export function settle(g: Game, q: Claim, choice = "Auto") {
  const before = g.rep,
    a = g.agents[q.agent],
    fraud = !!q.fraud;
  const { agent, flag, abuse } = settlementChecks(g, q, choice);
  if (choice === "Investigate") cost(g, g.p.audit, "investigations");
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
      wordOfMouth(g, "refusal");
      a.service = -0.5;
    }
  } else payClaim(g, q, flag, agent);
  recoverClaim(g, q);
  recordSettlement(g, q, flag, g.rep - before);
}
