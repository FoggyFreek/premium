import { claimValueFactor, fraudMultiplier } from "./applicationRisk";
import { bikeTheft, stolenValue, theftFactor } from "./bikes";
import { ordinaryPressure } from "./bookRisk";
import { repairFactor } from "./weatherExposure";
import { modulePayment, moduleReport, valueModules } from "./moduleBook";
import { assessment, canAssess, lossDetail, sample } from "./assessment";
import { limitOf } from "./coverage";
import { activeMeasures, perils } from "./risk";
import { trackClaim } from "./analytics";
import { preventionEstimate } from "./impact";
import { intakeCost } from "./processing";
import { hazardPeril, localFrequency } from "./localRisk";
import type { Game, Person, Claim } from "./model";
import { partnerClaim, partnerSeverity } from "./partners";
import { changeReserve } from "./performance";
import { protection, recordLoss } from "./prevention";
import { lockClaimCover, notifyClaim } from "./reinsurance";
import {
  republic,
  yearOf,
  fraudFactor,
  hazardDay,
  type Republic,
} from "./republic";
import { objectRisk, riskCeiling, PERILS } from "./risk";
import { claimSeason } from "./seasonality";
import { stpLimit } from "./systems";
import { startInterview } from "./interviews";
import { recordStp } from "./stp";
import { clamp, random, normal, stream, streamSeed, world } from "./core";
import {
  fraudFactors,
  fraudLevel,
  operationsPaused,
  fraudDown,
  employeeCapacity,
  efficiency,
} from "./systemStatus";
import { baseFrequency } from "./formulas";
import { costPressure } from "./economy";
import { customerServiceCoverage } from "./hr";
import { complain, news, cost, reput } from "./posting";
import {
  claimEvent,
  settle,
  settlementChecks,
  processLegal,
} from "./settlement";
import { overdueClaims, longWaitDays, dailyReputationLoss } from "./state";

// Claim multiplier of a hazard at one settlement.
export function hazardLift(
  g: Game,
  rep: Republic,
  kind: string,
  site: number,
  power: number,
) {
  const p = g.p;
  if (kind === "flood")
    return (
      1 + (p.floodFactor - 1) * Math.min(1, 2 * rep.sites[site].plain * power)
    );
  return kind === "storm"
    ? p.stormFactor
    : kind === "theft"
      ? p.theftFactor
      : p.fireFactor;
}

// Damage rises only in the upper tail of the seeded weather intensity.
export function damageFactor(power: number, extra: number) {
  return 1 + extra * clamp((power - 1.6) / 0.9) ** 2;
}

export function localPerils(
  g: Game,
  rep: Republic,
  a: Person,
  season = claimSeason(rep, g.p, g.day),
) {
  const { p } = g;
  const { line } = a;
  const risk = objectRisk(g.contracts[a.id], a, g.trends, g.day);
  const current = rep.current[yearOf(g.day)][a.site][line];
  const scales = season.scales[a.site]?.[line];
  const local: number[] = [],
    hazards: (number | undefined)[] = [];
  const damage: number[] = [];
  let totalWeight = 0;
  for (let k = 0; k < risk.weights.length; k++) {
    // Overlapping events use the strongest applicable lift, keeping the
    // thinning ceiling valid. The selected peril uses these same weights.
    let shock = 1,
      event = false;
    for (const e of g.active) {
      if (e.incident) continue; // One-off losses were already sampled on arrival.
      if (e.kind === "conflict" && line === 3)
        shock = Math.max(shock, p.conflictFactor);
      else if (e.sites?.includes(a.site) && hazardPeril(e.kind, line) === k) {
        event = true;
        const damageLift = damageFactor(e.power ?? 1, p.catSeverity ?? 0);
        const factor =
          hazardLift(g, rep, e.kind, a.site, e.power ?? 1) * damageLift;
        if (factor > shock) {
          shock = factor;
          hazards[k] = e.hazard;
          damage[k] =
            damageLift * repairFactor(g, e.kind, a.area, e.power ?? 1);
        }
      }
    }
    // Keep the entire mapped hazard unchanged. Conflict adds its original
    // excess travel claims independently of the ordinary holiday season.
    const i = a.segment * PERILS + k;
    const weather =
      season.weather[rep.sites[a.site].area]?.[line * PERILS + k] ?? 1;
    const ordinary = event
      ? 1
      : season.rates[line][i] * (scales?.[i] ?? 1) * weather;
    local[k] =
      localFrequency(a.local.history[k], current[k]) * (ordinary + (shock - 1));
    // For modular policies generate the physical loss first. Contract
    // exclusions are then applied once to the actual case facts.
    if (g.contracts[a.id]?.modules)
      for (const m of activeMeasures(g.contracts[a.id], line, a.segment))
        if (
          m.kind === "Exclusion" &&
          !m.exclude &&
          m.peril === perils[line][k] &&
          m.freq > 0
        )
          risk.weights[k] /= m.freq;
    risk.weights[k] *= local[k];
    totalWeight += risk.weights[k];
  }

  const x = g.contracts[a.id];
  const pressure = ordinaryPressure(g, line, x?.partner, x?.settles);
  if (pressure && hazards[pressure.peril] === undefined)
    damage[pressure.peril] = pressure.factor;
  return { risk, local, hazards, damage, totalWeight };
}

export function generateClaims(g: Game) {
  if (!g.book.length) return;
  const { p } = g,
    rep = republic(g.seed),
    t = yearOf(g.day),
    national = rep.national[t],
    checks = fraudFactors(g),
    season = claimSeason(rep, p, g.day);
  // Poisson thinning with a conservative upper rate per policy, including active shocks,
  // the settlements' current location risk, object types and emerging trends.
  const baseCeiling =
    0.23 *
    Math.max(
      season.peak,
      ...g.active.map((e) =>
        e.kind === "conflict"
          ? season.peak + p.conflictFactor - 1
          : (p[e.kind + "Factor"] || 1) *
            damageFactor(e.power ?? 1, p.catSeverity ?? 0),
      ),
    ) *
    rep.peak[t] *
    Math.max(...national) *
    riskCeiling(g.trends, g.day);
  for (const id of g.book) {
    // Each household has its own luck for the day. Winning, losing or
    // repricing one customer cannot reroll anyone else's claims.
    stream(g, 8, id + 1);
    const a = g.agents[id],
      l = a.line,
      x = g.contracts[id];
    if (x.wait && g.day - a.joined < p.waiting) continue;
    // The theft multiplier also bounds the smaller fatbike accident lift.
    // Keep the other households' sampling rates and draws unchanged.
    const ceiling =
      l === 2 ? baseCeiling * theftFactor(a, x.insuredValue) : baseCeiling;
    const lambda = (ceiling * a.count) / 365;
    for (let t = -Math.log(random(g)); t < lambda; t -= Math.log(random(g))) {
      const { risk, local, hazards, damage, totalWeight } = localPerils(
        g,
        rep,
        a,
        season,
      );
      let weight = totalWeight;
      // The local weights are relative to the national level. Apply the
      // latter once to both sampled losses and counterfactual savings.
      const exposure = national[l] / ceiling;
      const fraudShare =
        p.fraud *
        checks.deter *
        fraudFactor(rep, a.site, g.day) *
        fraudMultiplier(a, x.screening) *
        (g.easy >= p.easyMonths ? p.easy : 1) *
        (g.ring ? 1 + (p.ringBoost - 1) * checks.ring : 1);
      if (x.measures?.length)
        preventionEstimate(
          g,
          a,
          x,
          risk,
          exposure,
          fraudShare,
          local,
          hazards,
          damage,
        );
      if (g.prevention.length) {
        weight = 0;
        for (let k = 0; k < risk.weights.length; k++) {
          const effect = protection(g, a, k, hazards[k] !== undefined, {
            weight: risk.weights[k],
            severity: risk.sev[k],
            damage: damage[k] ?? 1,
            fraud: fraudShare,
            exposure,
          });
          risk.weights[k] *= effect.freq;
          risk.sev[k] *= effect.sev;
          weight += risk.weights[k];
        }
      }
      const rate = baseFrequency(p, a, x) * weight * national[l];
      if (random(g) * ceiling > rate) continue;
      let pick = random(g) * weight,
        peril = 0;
      while (peril < risk.weights.length - 1 && pick >= risk.weights[peril])
        pick -= risk.weights[peril++];
      const fraud =
        random(g) <
        fraudShare *
          (x.proof ? p.proofFraud : 1) *
          (x.frame && l === 2 ? p.frameFraud : 1);
      fileLoss(
        g,
        a,
        peril,
        risk.sev[peril],
        damage[peril] ?? 1,
        fraud,
        hazards[peril],
      );
    }
  }
}

export function fileLoss(
  g: Game,
  a: Person,
  peril: number,
  severity: number,
  damage: number,
  fraud: boolean,
  id?: number,
  delay = 0,
) {
  const { p } = g,
    l = a.line,
    x = g.contracts[a.id],
    level = fraudLevel(g);
  // Keep the severity draw even when the bike's value fixes the theft loss.
  const variation = Math.exp(normal(g) * p.sigma - p.sigma ** 2 / 2);
  const covered = bikeTheft(l, peril)
    ? stolenValue(a, severity, x.insuredValue) * x.cover
    : claimValueFactor(x.screening) *
      p["sev" + l] *
      (x.partner === undefined
        ? 1
        : partnerSeverity(g.seed, x.partner, g.day)) *
      (1 + costPressure(g, l) / 100) *
      severity *
      a.local.severity[peril] *
      damage *
      variation *
      x.cover *
      a.value *
      (fraud ? p.severityFraud : 1);
  const detail = x.modules
    ? lossDetail(g, a.id, peril, covered / x.cover)
    : undefined;
  const investigateCoverage =
    detail &&
    (detail.item ||
      detail.excluded ||
      !detail.amount ||
      sample(g, a.id, peril, 11) >= 0.45 ||
      (l === 5 && peril === 1));
  const featured =
    detail &&
    investigateCoverage &&
    !x.settles &&
    !operationsPaused(g) &&
    canAssess(g, a.id, peril, detail.gross, id);
  const amount = featured
    ? Math.max(
        0,
        Math.round(
          Math.min(Math.round(detail.gross) * x.cover, limitOf(x, l, peril)) -
            x.excess,
        ),
      )
    : (detail?.amount ?? Math.round(Math.max(0, covered - x.excess)));
  if (
    !amount &&
    !featured &&
    (!detail || fraud || sample(g, a.id, peril, 3) >= 0.08)
  )
    return;
  if (fraud && g.ring && a.area === 1 && random(g) < p.fraudShop) a.shop = 4;
  const claim: Claim = {
    ...(detail && {
      filed: Math.round(detail.gross),
      coverageReason: featured
        ? undefined
        : detail.excluded
          ? "Excluded"
          : !limitOf(x, l, peril, detail.item)
            ? "Outside cover"
            : !amount
              ? "Below excess"
              : covered > limitOf(x, l, peril, detail.item)
                ? "Limit reached"
                : "Covered",
    }),
    ...(detail &&
      l === 5 &&
      peril === 1 &&
      id !== undefined && {
        roof: {
          limit: limitOf(x, l, peril),
          cover: x.cover,
          excess: x.excess,
          proof: x.proof,
        },
      }),
    id: ++g.serial,
    hazard: id,
    agent: a.id,
    line: l,
    area: a.area,
    site: a.site,
    day: g.day,
    amount,
    shop: a.shop,
    peril,
    status: "Pending",
    score: Math.round(
      clamp(
        0.5 +
          (random(g) - 0.5) * 0.8 +
          (fraud ? 1 : -1) * (0.08 + 0.027 * level),
      ) * 100,
    ),
    fraud: fraud ? world.frauds[g.ring ? 2 : Math.floor(random(g) * 4)] : "",
    partner: x.partner,
  };
  if (detail) valueModules(a, x, claim, detail.item);
  else if (x.partner === undefined)
    claim.beforeDeductible = Math.round(covered);
  if (id !== undefined && id < 0) {
    claim.incidentDay = g.day;
    if (delay) {
      claim.day += delay;
      lockClaimCover(g, claim, g.period);
      // Partner turnaround and instant screening historically draw from the
      // incident stream between hits. Preserve those draws for the next loss.
      // Automation enabled after the loss gets its own stream.
      let rng = g.rng;
      if (amount && x.settles) random(g);
      else if (amount && !operationsPaused(g) && instantEligible(g, claim))
        settlementChecks(g, claim);
      else rng = streamSeed(g, 16, claim.id);
      g.incidentReports.push({ claim, delegated: !!x.settles, rng });
      return;
    }
  }
  reportLoss(
    g,
    claim,
    !!x.settles,
    featured ? detail : undefined,
    investigateCoverage ? undefined : covered / x.cover,
  );
}

function instantEligible(g: Game, q: Claim) {
  return q.score < 50 && q.amount <= stpLimit(g, q.line) && !fraudDown(g);
}

export function reportIncidents(g: Game, closing = false) {
  if (!g.incidentReports.length) return;
  const previous = g.rng;
  g.incidentReports = g.incidentReports.filter(({ claim, delegated, rng }) => {
    if (!closing && claim.day > g.day) return true;
    claim.day = g.day;
    g.rng = rng;
    reportLoss(g, claim, delegated);
    return false;
  });
  g.rng = previous;
}

function reportLoss(
  g: Game,
  claim: Claim,
  delegated: boolean,
  review?: ReturnType<typeof lossDetail>,
  interviewLoss?: number,
) {
  const { amount, hazard: id, line: l, fraud } = claim;
  const a = g.agents[claim.agent],
    peril = claim.peril!,
    partner = claim.partner ?? -1;
  const impact = g.impact.current;
  impact.reported++;
  if (!delegated) cost(g, intakeCost(g, l), "claimIntake");
  impact.gross += amount;
  const event = claimEvent(g, claim);
  if (event) {
    event.claims++;
    event.gross += amount;
  }
  if (amount && !review) a.history++;
  a.claims++;
  g.y.claimCount++;
  if (fraud) {
    g.y.frauds++;
    a.frauds++;
  }
  changeReserve(g, a, amount);
  recordLoss(g, a, peril, amount, partner);
  trackClaim(g, a, peril, amount, partner);
  moduleReport(g, claim);
  const origin =
    id === undefined
      ? g.period
      : Math.floor(
          ((claim.incidentDay ?? hazardDay(republic(g.seed).hazards[id])) - 1) /
            365,
        );
  notifyClaim(g, claim, origin);
  if (review) {
    g.interviews!.unshift(assessment(g, claim, review));
    if (fraud) a.frauds--;
    news(
      g,
      "Claim #" + claim.id + " · Coverage review · " + world.lines[l],
      claim.id,
    );
  } else if (!amount) {
    claim.paid = 0;
    modulePayment(g, claim);
    claim.status = claim.coverageReason!;
    g.recent.unshift(claim);
    if (g.recent.length > 80) g.recent.pop();
    impact.settled++;
    if (event) event.settled++;
  } else if (delegated) partnerClaim(g, claim);
  else if (operationsPaused(g)) g.queue.push(claim);
  else if (instantEligible(g, claim)) {
    claim.instant = true;
    settle(g, claim);
  } else if (
    interviewLoss !== undefined &&
    startInterview(g, claim, interviewLoss)
  ) {
    // Count fraud for this household when the interview closes.
    if (fraud) a.frauds--;
    news(
      g,
      "Claim #" + claim.id + " · Interview requested · " + world.lines[l],
      claim.id,
    );
  } else g.queue.push(claim);
  if (!delegated) recordStp(g, !!claim.instant);
}

export const investigationScore = 70;
export const investigationMinimum = 1000;
export function investigationCapacity(g: Game) {
  if (g.rules.skipInvestigations || fraudDown(g) || operationsPaused(g))
    return 0;
  return Math.round(g.teams[2].count * employeeCapacity(g, 2));
}

// Each open file can prompt another complaint. Keep its daily draw independent
// of the other files and of the workforce and settlement stream.
function processWaitingComplaints(g: Game, overdue: number) {
  const limit = 0.02 * (1 - 0.5 * customerServiceCoverage(g));
  const before = g.rep;
  for (let i = 0; i < overdue; i++) {
    const q = g.queue[i];
    const daysLate = g.day - q.day - g.p.late;
    const chance = (limit * daysLate) / (daysLate + 30);
    if (random({ rng: streamSeed(g, 17, q.id) }) < chance)
      complain(g, "claims");
  }
  g.impact.current.claimRep += g.rep - before;
}

export function processClaimQueue(g: Game) {
  const { p } = g;
  const handlers = g.teams[1];
  const speed =
    (handlers.count *
      p.capacity *
      (1 + p.productivity * (handlers.skill - 3)) *
      (1 - handlers.sick) *
      efficiency(g, 1)) /
    (handlers.over > 14 ? 1.2 : 1);
  const relief =
    g.active.filter((event) => event.reinforced).length * p.capacity;
  const capacity = speed + relief + random(g);
  // Keep the capacity draw and overdue penalties even when relief staff cannot pay.
  let remaining = operationsPaused(g) ? 0 : Math.floor(capacity);
  // Investigators use only the risk score and the amount visible to players.
  // Leave the remaining files in arrival order for the regular claims team.
  let checks = investigationCapacity(g);
  for (let i = 0; checks > 0 && i < g.queue.length; i++) {
    const q = g.queue[i];
    if (
      q.legal ||
      q.score < investigationScore ||
      q.amount < investigationMinimum
    )
      continue;
    g.queue.splice(i--, 1);
    q.investigated = true;
    settle(g, q, "Investigate");
    checks--;
  }
  let handled = 0;
  for (let i = 0; remaining > 0 && i < g.queue.length; i++) {
    const q = g.queue[i];
    if (g.day - q.day < (g.rules.delay ? p.delayDays : p.normalDays)) break;
    if (q.legal) continue;
    const effort = q.line === 7 ? 0.25 : 1;
    if (remaining < effort) break;
    remaining -= effort;
    g.queue.splice(i--, 1);
    settle(g, q);
    handled += effort;
  }
  if (!operationsPaused(g)) processLegal(g);
  const impact = g.impact.current;
  impact.extra += Math.max(0, handled - Math.floor(capacity - relief));
  const overdue = overdueClaims(g);
  if (overdue) processWaitingComplaints(g, overdue);
  const followUp = overdue * p.lateCaseCost;
  if (followUp) cost(g, followUp, "followUp");
  impact.followUp += followUp;
  const longWaits = overdueClaims(g, longWaitDays);
  if (longWaits) {
    const before = g.rep;
    reput(g, -dailyReputationLoss(longWaits));
    impact.waitRep += g.rep - before;
    impact.claimRep += g.rep - before;
    if (
      g.day - g.queue[0].day === longWaitDays + 1 &&
      g.day - (g.lastBacklogNotice ?? 0) >= longWaitDays
    ) {
      g.lastBacklogNotice = g.day;
      news(
        g,
        "Claims waiting over " + longWaitDays + " days · Reputation falling",
      );
    }
  }
}
