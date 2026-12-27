import { tradeShort, tradeStock } from "./allocation";
import { applicationRisk } from "./applicationRisk";
import {
  attachRecords,
  defaultRuling,
  evaluate,
  portion,
  solution,
  type Ruling,
  validRuling,
} from "./assessment";
import { recordComplaint } from "./audit";
import { balance, clamp, world } from "./core";
import { validSchedule } from "./coverage";
import { forgetResponse, reinforceEvent, respondToCard } from "./events";
import {
  changeRegion,
  sameRegionalPrices,
  snapRegion,
  validLocalPrices,
} from "./formulas";
import {
  caseEffect,
  caseJudgement,
  caseReputation,
  streakBonus,
} from "./interviewImpact";
import {
  availableQuestions,
  boardFine,
  canExtend,
  extraTurnFee,
  refusalReasons,
  type Interview,
} from "./interviews";
import {
  create,
  type Action,
  type ActionOf,
  type Game,
  type Product,
} from "./model";
import { openOffice, orderOffice } from "./offices";
import { decline, terminate } from "./partnerAgreements";
import { startPartnerAnalysis } from "./partnerAnalysis";
import { counterPartner, renewPartner } from "./partnerDeals";
import { partnerPlans } from "./partnerReach";
import { canAdjust, sign } from "./partners";
import { issue, processOverflow, retireProduct } from "./policies";
import { availableProducts, releaseProductLater } from "./productLicences";
import { cost, news, recordInside, reput } from "./posting";
import { schedule, stop } from "./prevention";
import { elect } from "./reinsurance";
import {
  flagMeasure,
  LOCAL_PRICING,
  measureById,
  REGIONAL_PRICING,
} from "./risk";
import {
  payClaim,
  recordSettlement,
  recoverClaim,
  releaseReserve,
  settle,
} from "./settlement";
import { openInterview } from "./state";
import { startStudy } from "./studies";
import { operationsPaused } from "./systemStatus";
import {
  hotfix,
  setBacklog,
  sprintLimits,
  stpCeiling,
  stpKeys,
  stpReady,
} from "./systems";
import { canReview, record } from "./underwriting";
import { changeStaff, dismissResignation } from "./workforce";

export {
  finishAnalysis,
  partnerAnalysisBlock,
  partnerAnalysisDays,
  partnerAnalysisFee,
} from "./partnerAnalysis";
export * from "./posting";
export * from "./policies";
export * from "./settlement";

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
    recordComplaint(g, "claims");
    a.service = -0.5;
    q.status = "Refused";
    if (c.appeal) {
      payClaim(g, q, false, null, "overturned");
      q.status = "Refusal overturned";
      fine = boardFine(q);
      cost(g, fine, "fines");
    }
  }
  const recovered = recoverClaim(g, q);
  c.result = { day: g.day, fine, recovered, reputation: 0 };
  const stakes = caseReputation(c);
  const grade = caseJudgement(c)!.grade;
  if (grade === "supported") reput(g, stakes.supported);
  else if (grade === "wrong")
    reput(
      g,
      !c.refusal ? stakes.overpaid : fine ? stakes.overturned : stakes.refused,
    );
  c.result.reputation = g.rep - before;
  if (c.conclusion)
    c.result.effect = caseEffect(g, c, fine, grade === "supported");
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
function signAssessment(g: Game, c: Interview, draft: Ruling): boolean {
  if (!validRuling(c, draft)) return false;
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
  return true;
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
  const stakes = caseReputation(c);
  const supported = d.grade === "supported";
  const bonus = supported ? streakBonus(g, c) : 0;
  if (d.linked && short) d.grade = "wrong";
  if (due) a.history++;
  if (q.fraud) a.frauds++;
  if (fine) cost(g, fine, "fines");
  let rep = stakes.supported,
    renewal = 0,
    detection = 0;
  if (penalty) {
    recordComplaint(g, "claims");
    g.audit.evidence.refused++;
    a.service = -0.5;
    const accuse = r.reason === "fraud" && !q.fraud;
    rep = accuse ? stakes.accused : fine ? stakes.overturned : stakes.refused;
    renewal = accuse || fine ? -0.08 : -0.04;
    q.status = accuse
      ? "False accusation"
      : fine
        ? "Refusal overturned"
        : "Payment corrected";
  } else if (paid > due) {
    rep = stakes.overpaid;
    if (q.fraud) detection = -0.06;
    q.status = "Overpaid";
  } else if (!supported) {
    rep = stakes.unsupported;
    q.status = "Unsupported decision";
  } else if (q.fraud) {
    detection = 0.06 + bonus;
    a.caught++;
    q.status = "Fraud caught";
  } else if (!due) {
    q.status = "No payment due";
  } else {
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
  a: Extract<
    Action,
    { kind: "askClaim" | "extendClaim" | "decideClaim" | "assess" }
  >,
): boolean {
  const c = openInterview(g);
  if (!c || c.claim.id !== a.id || c.refusal || operationsPaused(g))
    return false;
  if (a.kind === "askClaim") {
    if (!availableQuestions(c).some((q) => q.id === a.question)) return false;
    c.asked.push(a.question);
  } else if (a.kind === "extendClaim") {
    if (!canExtend(c)) return false;
    cost(g, extraTurnFee(c), "investigations");
    c.extra = (c.extra ?? 0) + 1;
  } else if (c.assessment) {
    if (a.kind === "assess") return signAssessment(g, c, a.ruling);
    if (a.verdict !== "grant") return false;
    return signAssessment(g, c, defaultRuling(c.assessment));
  } else if (a.kind === "assess") return false;
  else if (a.verdict === "grant") closeInterview(g, c);
  else {
    const reason = refusalReasons(c).find((r) => r.id === a.citation);
    if (a.verdict !== "reject" || !reason) return false;
    c.refusal = { citation: reason.id, reason: reason.label };
  }
  return true;
}

// Store only adjustments, without retaining references to the action.
function pricedTerms({ regions, localPrices, ...terms }: Product): Product {
  const r = world.cities.map((_, i) => snapRegion(regions?.[i] ?? 1));
  const prices: Product["localPrices"] = {};
  r.forEach((v, i) => {
    const pair = localPrices?.[i];
    if (pair && (pair.city !== v || pair.towns !== v)) prices[i] = { ...pair };
  });
  return {
    ...terms,
    ...(r.some((v) => v !== 1) && { regions: r }),
    ...(Object.keys(prices).length && { localPrices: prices }),
  };
}

function tuneBalance(g: Game, a: ActionOf<"tune">): boolean {
  const { p } = g;
  if (g.campaign?.mode === "ranked" || (g.campaign && a.key === "years"))
    return false;
  const spec = balance.values[a.key as keyof typeof balance.values];
  if (spec && Number.isFinite(a.value))
    p[a.key] = clamp(a.value, spec.min, spec.max);
  if (g.office < 0)
    Object.assign(g, create(g.seed, p), {
      campaign: g.campaign,
      interviews: g.interviews,
    });
  return true;
}

function updateProduct(g: Game, a: ActionOf<"product">): boolean {
  const { line } = a;
  let { value } = a;
  if (!Number.isInteger(line) || !world.lines[line]) return false;
  if (value && !g.products[line] && availableProducts(g) <= 0) return false;
  if (value?.modules !== undefined) {
    if (!validSchedule(line, value) || value.excess >= g.p["sev" + line])
      return false;
    value = structuredClone(value);
  } else if (
    value?.localPrices !== undefined &&
    !validLocalPrices(value.localPrices)
  )
    return false;
  if (value) {
    value = pricedTerms(value);
    // An existing tariff may be kept on a national edit, even in an older save.
    const prior = g.products[line];
    const changed = prior
      ? !sameRegionalPrices(value, prior)
      : value.regions || value.localPrices;
    if (changed && !g.unlocked.includes(REGIONAL_PRICING)) return false;
    if (
      changed &&
      (value.localPrices || prior?.localPrices) &&
      !g.unlocked.includes(LOCAL_PRICING)
    )
      return false;
  } else {
    if (g.products[line]) releaseProductLater(g);
    retireProduct(g, line);
  }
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
    value = { ...value, measures: after };
    for (const flag of ["proof", "wait", "frame"] as const) {
      const m = flagMeasure(line, flag);
      value[flag] = !!m && after.includes(m.id);
    }
  }
  for (const id of new Set([...before, ...after]))
    if (before.includes(id) !== after.includes(id))
      g.measureLog.push({ day: g.day, line, id, on: after.includes(id) });
  g.products[line] = value ? { ...value } : null;
  return true;
}

function updateRegion(g: Game, a: ActionOf<"region">): boolean {
  const x = g.products[a.line];
  if (!x || x.partner !== undefined || !world.cities[a.area]) return false;
  if (
    !g.unlocked.includes(REGIONAL_PRICING) ||
    (x.localPrices && !g.unlocked.includes(LOCAL_PRICING))
  )
    return false;
  g.products[a.line] = pricedTerms({
    ...x,
    ...changeRegion(x, a.area, a.value),
  });
  return true;
}

function decideRequest(g: Game, a: ActionOf<"decide">): boolean {
  const index = g.desk.pending.findIndex((q) => q.id === a.id);
  if (index < 0) return false;
  const q = g.desk.pending[index];
  if (!canReview(g, q)) return false;
  if (a.accept && !q.renewal && operationsPaused(g)) return false;
  if (
    a.accept &&
    (g.suspended > g.day ||
      (q.terms.partner === undefined && !g.products[g.agents[q.agent].line]))
  )
    return false;
  g.desk.pending.splice(index, 1);
  if (a.accept) {
    if (a.condition && applicationRisk(g.agents[q.agent], true))
      q.condition = true;
    issue(g, q, g.day + 1);
  } else record(g, q, "Declined");
  return true;
}

function handleOffer(
  g: Game,
  a: ActionOf<"analyse" | "decline" | "terminate" | "accept">,
): boolean {
  const o = g.offers[a.id],
    info = world.partners[a.id];
  if (!o || o.arrives > g.day || o.state !== "pending") return false;
  if (a.kind === "analyse") return startPartnerAnalysis(g, a.id);
  if (a.kind === "accept") return sign(g, a.id, a.services);
  decline(g, a.id);
  news(g, info.name + " · Offer declined");
  return true;
}

// Applies a decision and says whether it was accepted. A refused decision
// leaves the game exactly as it was.
export function act(g: Game, a: Action): boolean {
  if (g.ending) return false;
  if (a.kind === "tune") {
    return tuneBalance(g, a);
  }
  if (a.kind === "office" && g.office === -1) {
    return openOffice(g, a);
  }
  if (g.office < 0) return false;
  switch (a.kind) {
    case "branch":
      return orderOffice(g, a);
    case "prevent":
      return schedule(g, a.plan);
    case "stopPrevention":
      return stop(g, a.id);
    case "reinsurance":
      return elect(g, a.year, a.choice);
    case "product":
      return updateProduct(g, a);
    case "region":
      return updateRegion(g, a);
    case "study":
      return startStudy(g, a);
    case "rule":
      if (
        (a.key === "legal" || a.key === "outageHelp") &&
        ![0, 1, 2].includes(a.value)
      )
        return false;
      if (
        a.key.startsWith("stp") &&
        (!stpReady(g) ||
          !stpKeys.includes(a.key) ||
          !Number.isSafeInteger(a.value) ||
          a.value < 0 ||
          a.value > stpCeiling(g))
      )
        return false;
      if (a.key === "inside" && a.value) {
        g.insideUsed = true;
        recordInside(g);
      }
      g.rules[a.key] = a.value;
      if (a.key === "skipConditions" && !a.value) processOverflow(g, g.day + 1);
      return true;
    case "staff":
      if (!changeStaff(g, a)) return false;
      if (a.team === 0) processOverflow(g, g.day + 1);
      return true;
    case "dismissResignation":
      return dismissResignation(g, a.team, a.day);
    case "sprintCapacity":
      if (
        !Number.isInteger(a.value) ||
        a.value < sprintLimits.min ||
        a.value > sprintLimits.max
      )
        return false;
      g.rd.sprintCapacity = a.value;
      g.rd.pendingSafeSprint = false;
      return true;
    case "backlog":
      return setBacklog(g, a.projects);
    case "hotfix":
      return hotfix(g, a.system);
    case "trade":
      return tradeStock(g, a);
    case "short":
      return tradeShort(g, a);
    case "forgetResponse":
      return forgetResponse(g, a.type);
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
      if (operationsPaused(g)) return false;
      const i = g.queue.findIndex((q) => q.id === a.id);
      if (
        i < 0 ||
        g.queue[i].legal ||
        !["Pay", "Investigate"].includes(a.choice)
      )
        return false;
      settle(g, g.queue.splice(i, 1)[0], a.choice);
      return true;
    }
    case "counterPartner":
      return counterPartner(g, a.id, a.cuts, a.services);
    case "renewPartner":
      return renewPartner(g, a.id, a.measures);
    case "terminate":
      return terminate(g, a.id);
    case "reviewPartner":
      return (
        g.offers[a.id]?.state === "signed" && startPartnerAnalysis(g, a.id)
      );
    case "adjustPartner": {
      if (!Object.hasOwn(partnerPlans, a.plan) || !canAdjust(g, a.id))
        return false;
      const o = g.offers[a.id];
      o.reviews.at(-1)!.decision = o.plan = a.plan;
      news(
        g,
        world.partners[a.id].name +
          " · " +
          partnerPlans[a.plan].name +
          " for new sales and renewals",
      );
      return true;
    }
    case "analyse":
    case "decline":
    case "accept":
      return handleOffer(g, a);
    // Reading a notice changes only what the browser still has to show.
    case "readPaper":
      g.marketNews.readDay = g.day;
      return true;
    case "closeAudit":
      if (!g.audit.pending) return false;
      g.audit.pending = false;
      return true;
  }
  return false;
}
