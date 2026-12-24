import { recordComplaint } from "./audit";
import { applicationRisk } from "./applicationRisk";
import { counterPartner, renewPartner } from "./partnerDeals";
import {attachRecords,defaultRuling,evaluate,validRuling,portion,solution,type Ruling} from "./assessment";
import {validSchedule} from "./coverage";
import { schedule, stop } from "./prevention";
import { logDecision } from "./journal";
import { officePreview } from "./offices";
import { caseEffect, streakBonus } from "./interviewImpact";
import { availableQuestions, boardFine, canExtend, extraTurnFee, refusalReasons, type Interview } from "./interviews";
import { annualSalary, consultantTeam } from "./markets";
import { hireSkill, introLine } from "./growth";
import { type Game, type Action, create } from "./model";
import { elect } from "./reinsurance";
import { expire, record, reviewStart } from "./underwriting";
import { sign, reviewDue, canAdjust } from "./partners";
import {
  trackLapse,
  runningStudies,
  monthOf,
  LINES,
  sameFocus,
  jointFocus,
  focusFilters,
  needsGroups,
} from "./analytics";
import { flagMeasure, measureById } from "./risk";
import {
  setBacklog,
  stpCeiling,
  stpKeys,
  stpReady,
  sprintLimits,
  safeSprintCapacity,
  focusReady,
  hotfix,
  studyDays,
  studySlots,
  partnerWork,
} from "./systems";
import {
  releaseReserve,
  payClaim,
  recoverClaim,
  recordSettlement,
  settle,
} from "./settlement";
import { complain, cost, reput, news, recordInside } from "./posting";
import {
  openInterview,
  shortValue,
  tradeFee,
  lockedDays,
  shortLimit,
  buyLimit,
  skill,
} from "./state";
import { operationsPaused, dataDown, ictTeam } from "./systemStatus";
import { events, clamp, world, balance, normal, stream } from "./core";
import { snapRegion, standard } from "./formulas";
import { adjustBook, issue } from "./policies";
import { active, partnerPlans } from "./partnerReach";
import { decline, terminate } from "./partnerAgreements";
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
): boolean {
  const c = openInterview(g);
  if (!c || c.claim.id !== a.id || c.refusal || operationsPaused(g)) return false;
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

export function respond(
  g: Game,
  id: number,
  choice: number,
  automatic = false,
): boolean {
  const index = g.cards.findIndex((c) => c.id === id);
  if (index < 0 || !events.choices[choice]) return false;
  const c = g.cards.splice(index, 1)[0],
    card = events.cards[c.type],
    effect = events.choices[choice];
  cost(g, effect.cost * g.p.responseCost * card.impact, "responses");
  reput(g, effect.rep * card.impact);
  g.ethics = clamp(g.ethics + effect.ethics, 0, 100);
  if (choice === 2) g.press += 0.2;
  if (!automatic) news(g, c.title + " — " + card.options[choice]);
  return true;
}
// Province price factors in 5% steps; none when every province is at 1.
function regionsOf(regions?: number[]) {
  const r = world.cities.map((_, i) => snapRegion(regions?.[i] ?? 1));
  return r.some((v) => v !== 1) ? r : undefined;
}
type ActionOf<K extends Action["kind"]> = Extract<Action, { kind: K }>;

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

function openOffice(g: Game, a: ActionOf<"office">): boolean {
  if (!Number.isInteger(a.city) || !world.cities[a.city]) return false;
  const { p } = g;
  const price = p["office" + a.city];
  if (price > g.cash) return false;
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
  return true;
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

function updateProduct(g: Game, a: ActionOf<"product">): boolean {
  const { line } = a;
  let { value } = a;
  if (!Number.isInteger(line) || !world.lines[line]) return false;
  if (value?.modules !== undefined) {
    if (!validSchedule(line, value) || value.excess >= g.p["sev" + line]) return false;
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
  return true;
}

function updateRegion(g: Game, a: ActionOf<"region">): boolean {
  const x = g.products[a.line];
  if (!x || x.partner !== undefined || !world.cities[a.area]) return false;
  const regions = world.cities.map((_, i) => x.regions?.[i] ?? 1);
  regions[a.area] = snapRegion(a.value);
  const terms = { ...x };
  delete terms.regions;
  const priced = regionsOf(regions);
  g.products[a.line] = { ...terms, ...(priced && { regions: priced }) };
  return true;
}

function startStudy(g: Game, a: ActionOf<"study">): boolean {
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
    return false;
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
  return true;
}

function changeStaff(g: Game, a: ActionOf<"staff">): boolean {
  const { p } = g;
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
  return true;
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

function tradeShort(g: Game, a: ActionOf<"short">): boolean {
  const s = g.stocks[a.sector];
  if (
    lockedDays(g) ||
    !s ||
    !a.sector ||
    !Number.isInteger(a.sector) ||
    !Number.isFinite(a.amount)
  )
    return false;
  if (a.amount < 0 && s.short) coverShort(g, a.sector, -a.amount);
  else {
    const amount = Math.min(a.amount, shortLimit(g, a.sector));
    if (amount < 0.01) return false;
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
  return true;
}
function tradeStock(g: Game, a: ActionOf<"trade">): boolean {
  if (lockedDays(g) || !g.stocks[a.sector] || !Number.isFinite(a.amount))
    return false;
  const s = g.stocks[a.sector],
    amount = clamp(a.amount, -s.units * s.price, buyLimit(g, a.sector));
  if (!amount) return false;
  s.units = amount <= -s.units * s.price ? 0 : s.units + amount / s.price;
  g.cash -= amount;
  cost(g, Math.abs(amount) * tradeFee, "trading");
  if (g.campaign?.mode === "ranked") g.allocation.traded = g.day;
  return true;
}

function respondToCard(g: Game, a: ActionOf<"respond">): boolean {
  const card = g.cards.find((c) => c.id === a.id);
  if (
    card &&
    a.remember &&
    !events.cards[card.type].emergency &&
    events.choices[a.choice]
  )
    g.standing[card.type] = { choice: a.choice, uses: 0 };
  return respond(g, a.id, a.choice);
}

function reinforceEvent(g: Game, a: ActionOf<"reinforce">): boolean {
  const { p } = g;
  const card = g.cards.find((c) => c.id === a.id);
  if (card?.hazard === undefined) return false;
  const event = g.active.find((e) => e.hazard === card.hazard);
  if (!event || event.reinforced || event.end <= g.day + 1) return false;
  cost(g, p.responseCost * events.cards[card.type].impact, "responses");
  event.reinforced = true;
  g.cards.splice(g.cards.indexOf(card), 1);
  news(g, card.title + " — Temporary claim handler assigned");
  return true;
}

function decideRequest(g: Game, a: ActionOf<"decide">): boolean {
  const index = g.desk.pending.findIndex((q) => q.id === a.id);
  if (index < 0) return false;
  const q = g.desk.pending[index];
  if (g.day < reviewStart(q)) return false;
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
): boolean {
  const { p } = g;
  const o = g.offers[a.id],
    info = world.partners[a.id];
  if (!o || o.arrives > g.day || o.state !== "pending") return false;
  if (a.kind === "analyse") {
    if (partnerAnalysisBlock(g, a.id)) return false;
    cost(g, p.analysisFee, "analysis");
    o.analysis = partnerAnalysisDays(g, a.id);
  } else if (a.kind === "accept") return sign(g, a.id, a.services);
  else {
    decline(g, a.id);
    news(g, info.name + " · Offer declined");
  }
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
    case "branch": {
      const plan = officePreview(g, a.area);
      if (!plan?.canBuild || plan.level !== a.level) return false;
      cost(g, plan.price, "construction");
      g.offices[a.area].opens = g.day + plan.days;
      logDecision(g, a);
      return true;
    }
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
      if (a.key === "legal" && ![0, 1, 2].includes(a.value)) return false;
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
      return true;
    case "staff":
      return changeStaff(g, a);
    case "dismissResignation": {
      const before = g.resignations.length;
      g.resignations = g.resignations.filter(
        (n) => n.team !== a.team || n.day !== a.day,
      );
      return g.resignations.length < before;
    }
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
      return tradeShort(g,a);
    case "forgetResponse":
      if (!g.standing[a.type]) return false;
      delete g.standing[a.type];
      return true;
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
    case "reviewPartner": {
      const o = g.offers[a.id];
      if (o?.state !== "signed" || partnerAnalysisBlock(g, a.id)) return false;
      cost(g, partnerAnalysisFee(g, a.id), "analysis");
      o.analysis = partnerAnalysisDays(g, a.id);
      return true;
    }
    case "adjustPartner": {
      if (!Object.hasOwn(partnerPlans, a.plan) || !canAdjust(g, a.id)) return false;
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
export function finishAnalysis(g: Game, i: number) {
  const o = g.offers[i];
  stream(g, 14, i);
  o.estimate = clamp(
    o.loss + (normal(g) * g.p.diligence) / Math.max(1, skill(g, 3)),
    0.1,
    2,
  );
  news(g, world.partners[i].name + " · Analysis ready");
}
