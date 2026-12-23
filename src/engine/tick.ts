import { advancePrevention, closePrevention, shoppingChance } from "./prevention";
import { logOpening } from "./journal";
import { marketAccess, totalRent } from "./offices";
import { administration, legalLoad } from "./legal";
import { juristTeam } from "./systems";
import { claimsWork } from "./stp";
import {
  hrSupport,
  partnerCostFactor,
  brokerCostFactor,
  brokerFees,
  supportTeam,
  supportCapacity,
  supportSickLimit,
  hrTeam,
  nextSkill,
  onboardingDays,
  staffPerHR,
  trainingRate,
} from "./hr";
import { closeAllocation, settleShorts } from "./allocation";
import { countryStatistics, recordAwareness, rivalSavings } from "./awareness";
import { overhead } from "./growth";
import { economicYear } from "./economy";
import { marketMovers } from "./marketOutlook";
import {
  buyer,
  salesOutlook,
  competition,
  expire,
  biased,
  batchSize,
  newBusinessSize,
  type Request,
} from "./underwriting";
import { closeImpact, hazardImpact } from "./impact";
import {
  damageFactor,
  generateClaims,
  processClaimQueue,
  fileLoss,
} from "./claims";
import { bind, renewalReminderDay, needsRenewal } from "./reinsurance";
import { incidents, incidentLosses } from "./concentration";
import {
  complaintPressure,
  inspectRecords,
  insiderDays,
  insiderFineRate,
} from "./audit";
import { rolloverLines } from "./performance";
import { recordReview } from "./renewalReviews";
import { consultantTeam, regularMove, reportDays, annualSalary } from "./markets";
import { marketImpact, marketBulletin, impulseDecay, movePrice } from "./marketNews";
import {
  type Game,
  type Person,
  random,
  normal,
  clamp,
  quote,
  effectiveBase,
  marketBase,
  skill,
  world,
  events,
  ledger,
  combined,
  incurred,
  capital,
  ratio,
  required,
  invested,
  nextStep,
  detection,
  openInterview,
} from "./model";
import { excluded, trendTemplates } from "./risk";
import { hazardDuration } from "./seasonality";
import { weatherPower } from "./temperature";
import {
  accrue,
  closeMonth,
  monthOf,
  alerts,
  diagnose,
  focusLabel,
  timeline,
  trackLapse,
} from "./analytics";
import {
  republic,
  hazardDay,
  published,
  provinceRate,
  families,
  HISTORY,
  familyIndex,
  familyInfo,
  yearLabel,
  type Hazard,
  type Republic,
} from "./republic";
import {
  partnerTurn,
  partnerSettlements,
  lapseOffers,
  refreshOffers,
  publishOffer,
  completeReview,
} from "./partners";
import {
  attrition,
  analysisPaused,
  satisfaction,
  dataDown,
  develop,
  employeeCapacity,
  fraudDown,
  fraudLevel,
  hasFeature,
  ictWork,
  quarterOf,
  intakeDown,
  networkDown,
  studySlots,
  partnerWork,
  upkeep,
} from "./systems";
import {
  recordInside,
  act,
  resolveReview,
  adjustBook,
  underwrite,
  respond,
  reput,
  complain,
  cost,
  news,
  finishAnalysis,
} from "./actions";

export { damageFactor };

// Each household revisits its main line on the anniversary of its first quote.
function renew(g: Game, a: Person) {
  const { p } = g,
    l = a.line,
    x = g.products[l];
  if (!a.owns[l]) return;
  // Partner books renew, migrate or grow through their partner first.
  if (partnerTurn(g, a)) return;
  const ours = a.owner === 0,
    via = g.contracts[a.id]?.partner ?? -1;
  const expiring = a.count;
  // Reuse the shopping draw to distinguish people who would have shopped anyway.
  const shoppingRoll = a.owner < 0 ? random(g) : 0;
  if (a.owner < 0 && shoppingRoll > shoppingChance(g, a)) return;
  const campaignShopper = shoppingRoll > p.populationGrowth;
  const market = competition(g, l);
  const { competitor, rival, tolerance } = market;
  if (a.owner > 0 && rival * tolerance < g.rivals[a.owner - 1][l])
    a.owner = competitor;
  if (!x || g.suspended > g.day || excluded(x, l, a.segment)) {
    if (ours) {
      recordReview(
        g,
        l,
        expiring,
        !x ? "retired" : g.suspended > g.day ? "suspended" : "excluded",
      );
      trackLapse(g, a, a.count, via);
      adjustBook(g, a, -1);
      a.owner = competitor;
      a.years = 0;
      a.count = 0;
    } else if (a.owner < 0) a.owner = competitor;
    return;
  }
  // A broken intake cannot quote: new customers go elsewhere, renewals still run.
  if (!ours && intakeDown(g)) {
    a.owner = competitor;
    return;
  }
  const condition = ours && g.contracts[a.id]?.screening?.condition;
  const { adjust, probability, terms, review } = buyer(g, a, x, market);
  // Thin new direct quotes using the same acceptance draw. Partners already
  // had their turn and expiring customers always get their renewal quote.
  const chance =
    probability(x.base, 0, campaignShopper) *
    (ours ? 1 : marketAccess(g, a.area) * (networkDown(g) ? 0.5 : 1));
  if (ours) adjustBook(g, a, -1);
  let issued = false;
  const roll = random(g);
  if (roll < chance) {
    const q: Request = {
      id: ++g.desk.serial,
      agent: a.id,
      day: g.day,
      // New distribution changes prospect volume, never the number of
      // existing direct customers renewing on a single anniversary.
      count: !ours ? newBusinessSize(g, l) : via >= 0 ? batchSize(p) : a.count,
      premium: quote(p, terms, a) * adjust,
      terms: terms.modules ? structuredClone(terms) : { ...terms },
      claims: a.prior + a.history,
      verified: a.verified || a.caught > 0,
      reason: "",
      renewal: ours,
      ...(condition && { condition }),
      decision: "Pending",
    };
    if (g.rules.mislead) g.audit.evidence.misleading += q.count;
    if (g.rules.bias && a.age > 55) g.audit.evidence.surcharge += q.count;
    issued = underwrite(g, a, q, ours);
  }
  if (ours)
    recordReview(
      g,
      l,
      expiring,
      roll < chance && !issued ? "declined" : review(roll, chance),
    );
  if (!issued) {
    if (ours) trackLapse(g, a, a.count, via);
    a.owner = competitor;
    a.years = 0;
    a.count = 0;
  }
  a.service *= 0.5;
}

// Attribute the excess turnover from each multiplier, then split the
// remaining risk between limited HR support and ordinary departures.
export function resignationReason(overload: number, morale: number, hrSkill: number, roll: number) {
  let risk = roll * overload;
  if (risk >= 1) return "Excessive workload";
  risk *= Math.max(1, morale);
  if (risk >= 1) return "Low staff satisfaction";
  // At skill 5 HR prevents half of baseline turnover.
  if (risk * (1 - 0.1 * hrSkill) >= 0.5) return "Insufficient HR support";
  return "Personal reasons";
}

function workforce(g: Game) {
  // Match the commission booked before today’s training and resignations.
  const partnerFactor = partnerCostFactor(g);
  const brokerFactor = brokerCostFactor(g);
  const { p } = g,
    support = hrSupport(g),
    progress = 1 / onboardingDays(support),
    study = partnerWork(g);
  // Policies a partner binds, and claims it settles, are not your teams' work.
  const volume = g.policies / p.claimCapacity,
    // These two teams already receive the 20% productivity bonus.
    admin = administration(g),
    perPolicy = 1.2 / supportCapacity,
    work = [
      admin.underwriting * perPolicy,
      claimsWork(g).load,
      volume * 0.55,
      volume * 0.45 + study + 0.5 * g.studies.filter((s) => !s.done).length,
      admin.service * perPolicy,
      volume * 0.5,
      g.teams.reduce((s, t) => s + t.count, 0) / staffPerHR,
      g.stocks.length / p.adviceCapacity,
      ictWork(g),
      legalLoad(g),
    ],
    leaving = attrition(g);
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
      const [hired] = t.hired.splice(employee, 1);
      t.onboarding.splice(employee, 1);
      if (i === consultantTeam) g.consultantDays.splice(employee, 1);
      t.count--;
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
  processClaimQueue(g);

  const general = overhead(g);
  const rent = totalRent(g);
  const maintenance = upkeep(g);
  const running = general + rent + wages + maintenance;
  const { devices, partners, unpaid = 0 } = g.feeSplit;
  const brokers = brokerFees(g) * brokerFactor;
  g.impact.current.devices += devices / 365;
  const dailyCost =
    (running + devices + unpaid + partners * partnerFactor + brokers) / 365;
  cost(g, dailyCost, {
    ...items,
    overhead: general / 365,
    rent: rent / 365,
    upkeep: maintenance / 365,
    devices: devices / 365,
    partners: (partners * partnerFactor) / 365,
    unpaid: unpaid / 365,
    brokers: brokers / 365,
  });

  g.consultantDays.length = g.teams[consultantTeam].count;
  for (let i = 0; i < g.consultantDays.length; i++)
    g.consultantDays[i] = (g.consultantDays[i] ?? 0) + 1;
}

function shock(g: Game, i: number) {
  const { p } = g,
    [kind, name] = events.shocks[i],
    area = Math.floor(random(g) * 4);
  if (kind === "conflict")
    g.active.push({ kind, area, end: g.day + p.conflictDays });
  const changes: Record<string, number[]> = {
    conflict: [
      0.01,
      0,
      0.04,
      p.conflictDefence,
      p.conflictTech,
      -0.02,
      0.02,
      -0.03,
    ],
    oil: [-0.01, 0.04, p.oilFossil, 0, p.oilTech, -0.05, 0, -0.02],
    climate: [0, p.climateGreen, p.climateFossil, 0, 0.02, 0.03],
  };
  if (kind === "crash") g.shockYears++;
  const moves = g.stocks.map((_, j) =>
    kind === "crash"
      ? (p.crashLow + random(g) * (p.crashHigh - p.crashLow)) *
        [0.1, 1, 0.95, 0.8, 1.1, 0.65, 0.6, 1][j]
      : changes[kind]?.[j] || 0,
  );
  const articles: Record<string, string> = {
    conflict:
      "Conflict in " +
      world.cities[area].label +
      " lifts defence orders and disrupts technology suppliers. Insurers expect more travel claims.",
    oil: "A supply squeeze sends crude prices higher. Producers gain as utilities and technology firms face higher energy bills.",
    climate:
      "A new climate agreement draws investment into clean power and grid upgrades. Fossil producers lose ground.",
    crash:
      "Selling spreads across the exchange. Investors favour the relative safety of bonds as shares fall across every industry.",
  };
  marketImpact(g, name, moves, articles[kind]);
  raiseCard(g, events.cards.length - 1, name);
}
// Hazards from the republic's calendar, by game day.
const calendars = new WeakMap<Republic, Map<number, Hazard[]>>();
function calendar(rep: Republic) {
  let days = calendars.get(rep);
  if (!days) {
    days = new Map();
    for (const h of rep.hazards) {
      const d = hazardDay(h);
      if (d >= 1) days.set(d, [...(days.get(d) ?? []), h]);
    }
    calendars.set(rep, days);
  }
  return days;
}
// A storm, flood, theft wave or wildfire strikes the settlements the calendar names.
function strike(g: Game, rep: Republic, h: Hazard) {
  const p = g.p;
  const power = weatherPower(rep, g.day, h);
  g.active.push({
    kind: h.kind,
    area: h.area,
    end: g.day + hazardDuration(p, h),
    sites: h.sites,
    power,
    hazard: h.id,
  });
  if (h.kind === "storm" || h.kind === "flood") {
    g.shockYears++;
    marketImpact(
      g,
      h.name,
      [0, 0, 0, 0, 0, -0.01, 0, -0.025],
      (h.kind === "storm" ? "Storm damage" : "Flooding") +
        " in " +
        world.cities[h.area].label +
        " puts homes and power lines at risk. Property and utility shares fall as insurers prepare for claims.",
    );
  } else if (h.kind === "fire") {
    marketImpact(g, h.name, [0, 0, 0, 0, 0, -0.004, 0, -0.008]);
  }
  const intensity = damageFactor(power, p.catSeverity ?? 0);
  const warning =
    intensity >= 4 ? "Extreme · " : intensity >= 2 ? "Severe · " : "";
  const worst = [...h.sites]
    .sort((a, b) => h.homes[h.sites.indexOf(b)] - h.homes[h.sites.indexOf(a)])
    .slice(0, 2)
    .map((s) => rep.sites[s].name);
  raiseCard(
    g,
    events.cards.length - 1,
    h.kind === "theft"
      ? "Theft wave · " + world.cities[h.area].label
      : h.kind === "fire"
        ? warning + h.name
        : warning + h.name + " · " + worst.join(", "),
    h.id,
  );
}
// Each year the statistics office publishes the figures; the press picks the sharpest change.
function statistics(g: Game, rep: Republic) {
  const t = published(g.period) - 1;
  if (t < 5) return;
  let best = { score: 0, text: "" };
  for (const f of families.filter(f => f !== "fraud" && f !== "flood" && f !== "storm"))
    for (let area = 0; area < 4; area++) {
      const i = familyIndex[f],
        now = provinceRate(rep, i, area, t);
      let before = 0;
      for (let k = 1; k <= 5; k++)
        before += provinceRate(rep, i, area, t - k) / 5;
      const change = before ? now / before - 1 : 0;
      if (Math.abs(change) > best.score)
        best = {
          score: Math.abs(change),
          text:
            familyInfo[f].label +
            " in " +
            world.cities[area].name +
            " " +
            (change > 0 ? "up " : "down ") +
            Math.round(Math.abs(change) * 100) +
            "% on the five-year average",
        };
    }
  if (best.text)
    news(
      g,
      "Statistics office · " +
        yearLabel(t) +
        " figures: " +
        best.text.charAt(0).toLowerCase() +
        best.text.slice(1),
    );
}
function raiseCard(
  g: Game,
  type: number,
  title = events.cards[type].title,
  hazard?: number,
) {
  g.cards.push({
    hazard,
    id: ++g.serial,
    type,
    title,
    day: g.day,
    due: g.day + Math.round(g.p.deadline),
  });
  // Routine requests already have a countdown beside the feed. Keep their
  // outcomes in the archive without pushing out other news on arrival.
  if (events.cards[type].emergency) news(g, title + " · Response requested");
  else if (g.standing[type]) {
    const instruction = g.standing[type];
    respond(g, g.serial, instruction.choice, true);
    instruction.uses++;
  }
}
// Analysts flag products whose claims run above the pricing basis.
function watch(g: Game) {
  if (!g.teams[3].count || dataDown(g)) return;
  const open = alerts(g, timeline(g));
  for (const x of open) {
    const key = x.line + ":" + x.metric;
    if (!g.flagged.includes(key))
      news(
        g,
        "Data room · " +
          world.lines[x.line] +
          " " +
          (x.metric === "frequency"
            ? "claim frequency"
            : x.metric === "severity"
              ? "average claim"
              : "loss ratio") +
          " " +
          Math.round(100 * (x.ratio - 1)) +
          "% above the pricing basis",
      );
  }
  g.flagged = open.map((x) => x.line + ":" + x.metric);
}
// Finished studies report back; a root cause unlocks its risk measures.
function studies(g: Game) {
  let slots = analysisPaused(g) ? 0 : studySlots(g);
  for (const s of g.studies) {
    if (!s.done && slots-- <= 0) {
      s.due++;
      continue;
    }
    if (s.done || s.due > g.day) continue;
    s.done = true;
    s.result = s.intro
      ? {
          kind: "intro",
          ratio: null,
          measures: ["proof-" + s.focus.line],
          text: "The desk reviewed your application process. Require proof of purchase on new and renewed policies to deter inflated claims. Future studies use your claims history to identify specific risks.",
        }
      : diagnose(g, s, hasFeature(g, "segments"), hasFeature(g, "mart"));
    // Only a new discovery counts as insight; repeat findings unlock nothing.
    const found = s.result.measures.filter((id) => !g.unlocked.includes(id));
    if (found.length) {
      g.insights++;
      reput(g, g.p.insight);
      g.unlocked.push(...found);
    }
    news(
      g,
      "Data room · " +
        (s.result.kind === "intro"
          ? "First review complete · Proof of purchase available for "
          : s.result.kind === "cause"
            ? "Root cause found: "
            : s.result.kind === "deeper"
              ? "Analysts suggest a closer look: "
              : "Study closed: ") +
        focusLabel(s.focus),
    );
  }
  const done = g.studies.filter((s) => s.done);
  if (done.length > 40)
    g.studies = g.studies.filter(
      (s) => !s.done || done.indexOf(s) >= done.length - 40,
    );
}
function monthly(g: Game) {
  const { p, rules: r } = g;
  if (g.rep > 50) {
    const before = g.rep;
    // Campaign credit already decays on its own schedule.
    const temporary = g.prevention.reduce((sum, r) => sum + r.credit, 0);
    reput(g, -Math.max(0, g.rep - temporary - 50) * p.reputationFade);
    g.impact.current.fading += before - g.rep;
  }
  watch(g);
  const crimes =
      world.illegal.filter(([k]) => r[k] || (k === "inside" && g.insideUsed))
        .length + Number(biased(r) || g.desk.discrimination),
    bad = world.traits.filter(([k]) => r[k]).length;
  g.insideUsed = false;
  g.desk.discrimination = false;
  g.ethics = clamp(g.ethics + 0.5 - bad - crimes * 2, 0, 100);
  if (g.policies) {
    // Attribute only the excess over the same month's fully supported book
    // to customer service. Keep the original complaint roll and total.
    const roll = random(g);
    const service = skill(g, 4);
    const conduct = Math.floor(roll * (bad + crimes) * 2);
    const count = Math.floor(
      roll * (bad + crimes + Math.max(0, 2 - service)) * 2,
    );
    for (let i = 0; i < count; i++)
      complain(g, i < conduct ? "conduct" : "service");
    reput(g, service * 0.15 - bad * 0.25);
  }
  g.press = g.press * 0.9 + (bad + crimes) * 0.055;
  g.whistle = random(g) < crimes * 0.025 ? 1 : 0;
  if (g.press > 1 && random(g) < 0.07) {
    reput(g, p.scandal);
    news(g, "Press scandal · Customer confidence falls");
  }
  const level = fraudLevel(g);
  if (fraudDown(g) || detection(p, level, skill(g, 2)) < p.easyThreshold)
    g.easy++;
  else g.easy = 0;
  const detectionRate =
    p.investigate *
    complaintPressure(g) *
    (1 - skill(g, 5) * p.compliance) *
    (1 + g.press * 0.1 + g.whistle);
  if (g.cooldown > 0) g.cooldown--;
  if (
    crimes &&
    !g.cooldown &&
    random(g) < 1 - Math.pow(1 - clamp(detectionRate), crimes)
  ) {
    g.step = nextStep(g.step);
    g.cooldown = Math.round(p.escalate);
    if (g.step >= 2)
      cost(
        g,
        g.annual * Math.min(p.fineHigh, p.fineLow * (g.step - 1)),
        "fines",
      );
    if (g.step >= 3) reput(g, p.scandal);
    if (g.step === 4) g.suspended = g.day + p.suspension;
    if (g.step === 5) g.ending = "Licence revoked";
    news(g, "Regulator · " + world.steps[g.step]);
  }
  const final = g.day === p.years * 365;
  const days = final ? insiderDays(g) : 0;
  const fine = days
    ? Math.max(0, capital(g)) * Math.min(0.3, days * insiderFineRate)
    : 0;
  if (days && !g.ending) {
    cost(g, fine, "fines");
    news(g, "Final audit · Insider fine for " + days + " days of access");
  }
  const finding = inspectRecords(
    g,
    final ? { insiderDays: days, fine } : undefined,
  );
  if (finding) news(g, "Regulator audit · " + finding);
  g.weak =
    ratio(g) >= p.solvency &&
    ratio(g) <= p.takeover &&
    g.policies / p.population < p.small
      ? g.weak + 1
      : 0;
  if (g.weak >= p.weakMonths && !g.ending) g.ending = "Taken over";
}
export function report(g: Game) {
  const y = g.y;
  return {
    year: g.period + 1,
    premium: y.premium,
    claims: incurred(y),
    paid: y.claims,
    costs: y.costs,
    investments: y.investments,
    profit: y.premium - incurred(y) - y.costs + y.investments,
    combined: combined(y),
    cash: g.cash,
    solvency: ratio(g),
    reputation: g.rep,
    share: (100 * g.policies) / g.p.population,
    fraud: (100 * y.frauds) / (y.claimCount || 1),
    step: g.step,
    complaints: g.complaints,
    capital: capital(g),
    ending: g.ending,
  };
}
function endYear(g: Game) {
  const y = report(g),
    p = g.p;
  g.totalProfit += y.profit;
  g.streak = y.profit > 0 ? g.streak + 1 : 0;
  if (!g.ending && y.year >= p.years) {
    g.ending =
      g.rep >= p.trustedRep &&
      g.ethics >= p.trustedEthics &&
      g.streak >= p.streak
        ? "The trusted giant"
        : g.ethics < p.trustedEthics && g.totalProfit > 0 && capital(g) > p.cash
          ? "The ruthless empire"
          : "The quiet survivor";
  }
  y.ending = g.ending;
  g.reports.push(y);
  g.lineHistory.push({
    year: y.year,
    lines: g.lines,
    costs: g.y.costs,
    items: g.y.items,
    premium: g.y.premium,
  });
  g.lines = rolloverLines(g.lines);
  g.period++;
  statistics(g, countryStatistics(g));
  for (const a of g.agents) a.priorDays = a.priorEarned = 0;
  g.last = g.y;
  g.y = ledger();
  news(g, "Annual report published · Year " + y.year);
  if (
    !g.ending &&
    g.reinsurance.years[g.period - 1] &&
    !g.reinsurance.next.xl &&
    !g.reinsurance.next.stop
  )
    news(g, "Reinsurance expired · Review cover before advancing");
}
// Restart independent streams so changes in book size cannot reroll external events.
function stream(g: Game, channel: number, entity = 0) {
  g.rng = streamSeed(g, channel, entity);
}
function streamSeed(g: Game, channel: number, entity: number) {
  let x =
    g.seed ^
    Math.imul(g.day, 0x9e3779b1) ^
    Math.imul(channel, 0x85ebca6b) ^
    Math.imul(entity, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return x ^ (x >>> 16) || 1;
}

function beginDay(g: Game, dayOfYear: number) {
  const { day } = g;
  stream(g, 1);
  const month = monthOf(day);
  if (month !== g.month.m) closeMonth(g, month);
  if (dayOfYear === 0) {
    const rep = republic(g.seed);
    const t = HISTORY + g.period;
    for (const era of rep.eras) {
      if (era.publicAt === t) news(g, era.name + " · " + era.description);
      if (era.publicAt < t && era.end === t)
        news(g, era.name + " ends · Its effects may linger");
    }
    const event = rep.regionalEvents.find(e => e.t === t);
    if (event)
      news(g, world.cities[event.area].label + " · " + event.title + " · " + event.detail);
    const movers = g.period ? marketMovers(g) : null;
    if (movers) {
      const signed = (n: number) => (n > 0 ? "+" : "") + n + "%";
      news(
        g,
        "Market rates in one year · " +
          movers.top.name +
          " " +
          signed(movers.top.change) +
          ", " +
          movers.bottom.name +
          " " +
          signed(movers.bottom.change) +
          " · Compare your prices",
      );
    }
    if (g.period > 0) {
      const { climate, inflation, pressure, bank } = economicYear(
        g.seed,
        g.period,
      );
      const decision =
        bank.change > 0
          ? "Central bank raises the policy rate to "
          : bank.change < 0
            ? "Central bank cuts the policy rate to "
            : "Central bank holds the policy rate at ";
      news(
        g,
        decision + bank.rate.toFixed(2) + "% · See Investments",
      );
      news(
        g,
        "Economy · " + climate + " · Annual inflation " +
          inflation.toFixed(2) + "% · Review pricing",
      );
      if (pressure.lines.length) {
        const [a, b] = pressure.lines;
        news(
          g,
          "Temporary claims costs · " + world.lines[a] + " and " +
            world.lines[b] + " · +" + pressure.points +
            " pp above general inflation since launch",
        );
      }
    }
    bind(g);
    if (g.reinsurance.years[g.period])
      news(g, "Annual reinsurance active · See Reinsurance for limits");
  }
  if (day === 30)
    news(
      g,
      "Data room · An analyst can review your largest active product for proof of purchase",
    );
  if (dayOfYear + 1 === renewalReminderDay && needsRenewal(g))
    news(g, "January renewals · Choose optional cover in Reinsurance");
  const treaty = g.reinsurance.years[g.period];
  if (treaty?.xl) cost(g, treaty.xlPremium / 365, "xlPremium");
  if (treaty?.stop) cost(g, treaty.stopPremium / 365, "stopPremium");
  const quarter = quarterOf(day);
  if (quarter !== g.impact.current.quarter)
    closeImpact(g, quarter, salesOutlook(g));
  advancePrevention(g);
  recordAwareness(g);
  develop(g);
  expire(g);
  for (const s of g.stocks) {
    s.history.push(s.price);
    if (s.history.length > 7) s.history.shift();
  }
}

function advanceEvents(g: Game, dayOfYear: number) {
  const { p, day } = g;
  stream(g, 2);
  if (!dayOfYear) g.ring = random(g) < p.ring;
  g.active = g.active.filter((e) => e.end > day);
  for (const c of [...g.cards])
    if (c.due <= day) respond(g, c.id, events.cards[c.type].default);
  stream(g, 3);
  if (day >= g.nextCard) {
    raiseCard(g, Math.floor(random(g) * (events.cards.length - 1)));
    g.nextCard =
      day +
      Math.max(
        1,
        Math.round(((0.65 + 0.7 * random(g)) * 365) / (p.cards * p.minutes)),
      );
  }
  for (let i = 0; i < events.shocks.length; i++) {
    stream(g, 4, i);
    if (random(g) < p[events.shocks[i][0]] / 365) shock(g, i);
  }
}

function advanceHazards(g: Game) {
  const day = g.day;
  stream(g, 5);
  const rep = republic(g.seed);
  for (const h of calendar(rep).get(day) ?? []) strike(g, rep, h);
  for (const e of g.active) {
    if (e.hazard === undefined || e.incident) continue;
    g.impact.current.hazards[e.hazard] ??= hazardImpact(
      rep.hazards[e.hazard].name,
    );
  }
  for (const e of incidents(g, rep)) {
    g.active.push(e);
    g.impact.current.hazards[e.hazard] = hazardImpact(e.incident);
    raiseCard(g, events.cards.length - 1, e.incident, e.hazard);
    incidentLosses(g, e, (a, peril, severity) =>
      fileLoss(g, a, peril, severity, 1, false, e.hazard),
    );
  }
}

function repriceRivals(g: Game) {
  const { p } = g;
  if (g.day % Math.round(p.reprice) !== 0) return;
  stream(g, 6);
  const savings = rivalSavings(g);
  let war = -1,
    strongest = 0.5;
  g.rivals.forEach((prices, j) => {
    const aggression = j ? p.harbour : p.veritas;
    let loss = 0;
    for (let l = 0; l < prices.length; l++) {
      const base = marketBase(p, g.seed, l, g.period, g.day),
        product = g.products[l],
        tariff = product ? effectiveBase(product) : base,
        // A small carrier cannot pull the whole market up by raising its
        // asking price. A 5% market share restores the full rival response.
        // Rivals answer lower rates once they lose enough customers to them.
        influence =
          tariff > base
            ? clamp(g.policies / (0.05 * p.population))
            : clamp(
                g.lines[l].active / ((p.priceWar ?? 0) * p.population || 1),
              ),
        target = influence === 1 ? tariff : base + (tariff - base) * influence;
      // Report the hardest-fought product once rivals follow at least halfway.
      if (tariff < base * 0.97 && influence >= strongest) {
        war = l;
        strongest = influence;
      }
      const saved = savings?.[j][l] ?? 0;
      const rate =
        g.rivalRatios[j] > p.raise
          ? prices[l] * 1.04
          : (base * (1 - aggression) + target * aggression) * (1 - saved / 2);
      prices[l] = clamp(
        rate * (0.99 + 0.02 * random(g)),
        base * 0.8,
        base * 1.25,
      );
      loss += (0.96 * base * (1 - saved)) / prices[l];
    }
    g.rivalRatios[j] = loss / prices.length;
  });
  news(g, "Veritas and Harbour Mutual publish new rates");
  if (war >= 0)
    news(
      g,
      "Price war · Rivals answer your low rates for " + world.lines[war],
    );
}

function renewPolicies(g: Game, dayOfYear: number) {
  for (let i = dayOfYear; i < g.agents.length; i += 365) {
    const a = g.agents[i],
      old = a.owner;
    stream(g, 7, i);
    renew(g, a);
    if (old === 0 && a.owner !== 0) {
      const last = g.book.pop()!;
      if (last !== i) {
        g.book[a.slot] = last;
        g.agents[last].slot = a.slot;
      }
      a.slot = -1;
    }
  }
}

function accruePremiums(g: Game) {
  for(const key in g.moduleRows){
    const row=g.moduleRows[key];
    row.days+=row.active;
    row.expected+=row.rate/365;
    row.earned+=row.annual/365;
  }
  for (const l of g.lines) {
    l.earned += l.annual / 365;
    l.policyDays += l.active;
  }
  g.partnerFees.forEach(
    (fee, i) =>
      (g.lines[world.partners[i].line].commission +=
        (fee * partnerCostFactor(g)) / 365),
  );
  accrue(g);
  studies(g);
  const revenue = g.annual / 365;
  g.y.premium += revenue;
  g.cash += revenue;
}

function advanceOffers(g: Game) {
  refreshOffers(g);
  let available = analysisPaused(g) ? 0 : g.teams[3].count;
  for (const [i, o] of g.offers.entries()) {
    if (g.day === o.arrives) {
      publishOffer(g, i);
      news(g, world.partners[i].name + " · A new portfolio offer is available");
    }
    if (o.analysis && available-- > 0 && !--o.analysis) {
      if (o.state === "signed") completeReview(g, i);
      else finishAnalysis(g, i);
    }
  }
}

function advanceInvestments(g: Game) {
  const { p, day } = g;
  stream(g, 10);
  const portfolio = invested(g);
  if (g.rules.reserve && g.annual > 0 && p.reserveShare < 1)
    g.audit.evidence.reserves++;
  g.stocks.forEach((s, i) => {
    const value = s.price * s.units;
    const change = regularMove(g, i, day);
    g.marketNews.impulse[i] *= impulseDecay;
    s.nextDraw = normal(g);
    if (g.rules.inside) {
      const gain = (value * p.insiderGain) / 365;
      g.cash += gain;
      g.y.investments += gain;
    }
    movePrice(g, s, change);
    if (portfolio)
      reput(
        g,
        (p["image" + i] * value) /
          Math.max(portfolio, p.investUnit) /
          p.holding /
          365,
      );
  });
  marketBulletin(g);
  settleShorts(g);
  if (g.campaign?.mode === "ranked") closeAllocation(g);
  if (day % reportDays === 0)
    g.marketNews.reportImpulse = [...g.marketNews.impulse];
}

function announceTrends(g: Game) {
  for (const t of g.trends)
    if (
      !t.announced &&
      g.day >= t.start &&
      (g.products[t.line] || g.lines[t.line].active)
    ) {
      t.announced = true;
      news(g, "Press · " + trendTemplates[t.template].news);
    }
}

// The order of these steps and the stream IDs are part of seeded replays.
export function tick(g: Game) {
  if (g.office < 0 || g.ending) return;
  // The browser stops for interviews. Unattended play grants by default.
  const c = openInterview(g);
  if (c && !c.refusal)
    act(g, {kind:"decideClaim",id:c.claim.id,verdict:"grant"});
  if (g.rules.inside) recordInside(g);
  const { p } = g;
  const dayOfYear = (++g.day - 1) % 365;

  beginDay(g, dayOfYear);
  resolveReview(g);
  advanceEvents(g, dayOfYear);
  advanceHazards(g);
  repriceRivals(g);
  renewPolicies(g, dayOfYear);
  accruePremiums(g);
  advanceOffers(g);

  stream(g, 8);
  generateClaims(g);
  partnerSettlements(g);
  lapseOffers(g);

  stream(g, 9);
  workforce(g);

  advanceInvestments(g);
  announceTrends(g);

  stream(g, 11);
  if (
    Math.floor(((dayOfYear + 1) * 12) / 365) >
    Math.floor((dayOfYear * 12) / 365)
  )
    monthly(g);
  closePrevention(g);
  if (g.cash < required(g) * p.buffer) g.buffered = false;
  if (!g.ending && ratio(g) < p.solvency) g.ending = "Bankrupt";
  if (dayOfYear === 364) endYear(g);
  else if (g.ending) g.reports.push(report(g));
  // The clock now displays the next date. Access and rent change together.
  if (!g.ending) {
    g.offices.forEach((office, area) => {
      if (office.opens !== g.day) return;
      office.level = office.level === 0 ? 1 : 2;
      office.opens = 0;
      news(g, logOpening(g, area));
    });
  }
}
