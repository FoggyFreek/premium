import {
  screen,
  buyer,
  competition,
  expire,
  biased,
  record,
  batchSize,
  type Request,
} from "./underwriting";
import { hazardPeril, localFrequency } from "./localRisk";
import { changeReserve } from "./performance";
import { regularMove, reportDays, salary } from "./markets";
import { marketImpact, marketBulletin, impulseDecay } from "./marketNews";
import {
  type Game,
  type Person,
  type Claim,
  random,
  normal,
  clamp,
  quote,
  effectiveBase,
  baseFrequency,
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
} from "./model";
import {
  perilProfile,
  riskCeiling,
  excluded,
  trendTemplates,
} from "./risk";
import {
  accrue,
  closeMonth,
  monthOf,
  alerts,
  diagnose,
  focusLabel,
  timeline,
  trackClaim,
  trackLapse,
} from "./analytics";
import {
  republic,
  yearOf,
  fraudFactor,
  hazardDay,
  published,
  provinceRate,
  familyIndex,
  familyInfo,
  families,
  yearLabel,
  type Hazard,
  type Republic,
} from "./republic";
import {
  partnerTurn,
  partnerClaim,
  partnerSettlements,
  lapseOffers,
} from "./partners";
import {
  adjustBook,
  underwrite,
  settle,
  respond,
  reput,
  complain,
  cost,
  news,
  finishAnalysis,
} from "./actions";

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
  if (ours) g.lines[l].eligible += a.count;
  if (a.owner < 0 && random(g) > p.populationGrowth) return;
  const market = competition(g, l);
  const { competitor, rival, tolerance } = market;
  if (a.owner > 0 && rival * tolerance < g.rivals[a.owner - 1][l])
    a.owner = competitor;
  if (!x || g.suspended > g.day || excluded(x, l, a.segment)) {
    if (ours) {
      trackLapse(g, a, a.count, via);
      adjustBook(g, a, -1);
      a.owner = competitor;
      a.years = 0;
      a.count = 0;
    } else if (a.owner < 0) a.owner = competitor;
    return;
  }
  const { adjust, probability } = buyer(g, a, x, market);
  const chance = probability(x.base);
  if (ours) adjustBook(g, a, -1);
  let issued = false;
  if (random(g) < chance) {
    const q: Request = {
      id: ++g.desk.serial,
      agent: a.id,
      day: g.day,
      count: batchSize(p),
      premium: quote(p, x, a) * adjust,
      terms: { ...x },
      claims: a.prior + a.history,
      verified: a.verified || a.caught > 0,
      reason: "",
      renewal: ours,
      decision: "Pending",
    };
    issued = underwrite(g, a, q, ours);
  }
  if (!issued) {
    if (ours) trackLapse(g, a, a.count, via);
    a.owner = competitor;
    a.years = 0;
    a.count = 0;
  }
  a.service *= 0.5;
}

function claims(g: Game) {
  if (!g.book.length) return;
  const { p } = g,
    rep = republic(g.seed);
  // Poisson thinning with a conservative upper rate per policy, including active shocks,
  // the settlements' current location risk, object types and emerging trends.
  const ceiling =
    0.23 *
    Math.max(1, ...g.active.map((e) => p[e.kind + "Factor"] || 1)) *
    rep.peak[yearOf(g.day)] *
    riskCeiling(g.trends, g.day);
  // Households stand for groups of different size: sample by policy count.
  const top = Math.max(
    batchSize(p),
    ...g.offers.map((o) => (o.state === "signed" || o.state === "ended" ? o.count : 0)),
  );
  const lambda = (ceiling * top * g.book.length) / 365;
  for (let t = -Math.log(random(g)); t < lambda; t -= Math.log(random(g))) {
    const a = g.agents[g.book[Math.floor(random(g) * g.book.length)]],
      l = a.line,
      x = g.contracts[a.id];
    if (x.wait && g.day - a.joined < p.waiting) continue;
    const risk = perilProfile(x, l, a.segment, g.trends, g.day);
    const current = rep.current[yearOf(g.day)][a.site][l];
    let weight = 0;
    for (let k = 0; k < risk.weights.length; k++) {
      // Overlapping events use the strongest applicable lift, keeping the
      // thinning ceiling valid. The selected peril uses these same weights.
      let shock = 1;
      for (const e of g.active) {
        if (e.kind === "conflict" && l === 3) shock = Math.max(shock, p.conflictFactor);
        else if (e.sites?.includes(a.site) && hazardPeril(e.kind, l) === k)
          shock = Math.max(shock, lift(g, rep, e.kind, a.site, e.power ?? 1));
      }
      risk.weights[k] *= localFrequency(a.local.history[k], current[k]) * shock;
      weight += risk.weights[k];
    }
    const rate = baseFrequency(p, a, x) * weight;
    if (random(g) * ceiling * top > rate * a.count) continue;
    let pick = random(g) * weight,
      peril = 0;
    while (peril < risk.weights.length - 1 && pick >= risk.weights[peril])
      pick -= risk.weights[peril++];
    const fraud =
      random(g) <
      p.fraud *
        fraudFactor(rep, a.site, g.day) *
        (a.verified || a.caught ? 2 : 1) *
        (g.easy >= p.easyMonths ? p.easy : 1) *
        (g.ring ? p.ringBoost : 1) *
        (x.proof ? p.proofFraud : 1) *
        (x.frame && l === 2 ? p.frameFraud : 1);
    const amount = Math.round(
      Math.max(
        0,
        p["sev" + l] *
          risk.sev[peril] *
          a.local.severity[peril] *
          Math.exp(normal(g) * p.sigma - p.sigma ** 2 / 2) *
          x.cover *
          a.value *
          (fraud ? p.severityFraud : 1) -
          x.excess,
      ),
    );
    if (!amount) continue;
    if (fraud && g.ring && a.area === 1 && random(g) < p.fraudShop) a.shop = 4;
    a.history++;
    a.claims++;
    g.y.claimCount++;
    if (fraud) {
      g.y.frauds++;
      a.frauds++;
    }
    changeReserve(g, a, amount);
    trackClaim(g, a, peril, amount, x.partner ?? -1);
    const claim: Claim = {
      id: ++g.serial,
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
            (fraud ? 1 : -1) * (0.08 + 0.027 * g.level),
        ) * 100,
      ),
      fraud: fraud ? world.frauds[g.ring ? 2 : Math.floor(random(g) * 4)] : "",
      partner: x.partner,
    };
    if (x.settles) partnerClaim(g, claim);
    else g.queue.push(claim);
  }
}

function workforce(g: Game) {
  const { p } = g,
    training = g.rules.training,
    study = g.offers.some((o) => o.analysis > 0);
  // Policies a partner binds, and claims it settles, are not your teams' work.
  const volume = g.policies / p.claimCapacity,
    own = Math.max(0, g.exposure - g.delegated[1]),
    work = [
      Math.max(0, g.policies - g.delegated[0]) / p.claimCapacity,
      (own * 1.35) / 365 / p.capacity +
        Math.max(
          0,
          g.queue.length -
            ((own * 1.5) / 365) *
              (g.rules.delay ? p.delayDays + 1 : p.normalDays + 1),
        ) /
          40,
      volume * 0.55,
      volume * 0.45 +
        (study ? 1 : 0) +
        0.5 * g.studies.filter((s) => !s.done).length,
      volume * 1.3,
      volume * 0.5,
      g.teams.reduce((s, t) => s + t.count, 0) / 20,
      g.stocks.length / p.adviceCapacity,
    ];
  let wages = 0;
  const items: Record<string, number> = {};
  for (const [i, t] of g.teams.entries()) {
    if (!t.count) {
      t.load = work[i] ? 2 : 0;
      continue;
    }
    const capacity =
      Math.max(0.2, 1 + p.productivity * (t.skill - 3)) * (1 - t.sick);
    t.load = work[i] / (t.count * capacity);
    t.over = t.load > p.load ? t.over + 1 : 0;
    if (g.day % 7 === 0)
      t.sick = clamp(
        t.sick + (t.over > p.weeks * 7 ? p.sick : -p.sick),
        0,
        0.65,
      );
    t.skill = Math.min(5, t.skill + training / p.training / 365);
    wages += t.count * (salary(p, i) + training);
    items["salary" + i] = (t.count * (salary(p, i) + training)) / 365;
    if (
      random(g) <
      ((t.count * p.turnover) / 365) *
        (t.over ? p.overload : 1) *
        (1 - 0.1 * skill(g, 6))
    ) {
      t.count--;
      news(g, world.teams[i] + " · One employee resigned");
    }
  }
  const handlers = g.teams[1];
  const speed =
    (handlers.count *
      p.capacity *
      (1 + p.productivity * (handlers.skill - 3)) *
      (1 - handlers.sick)) /
    (handlers.over > 14 ? 1.2 : 1);
  let remaining = Math.floor(speed + random(g));
  while (
    remaining-- > 0 &&
    g.queue.length &&
    g.day - g.queue[0].day >= (g.rules.delay ? p.delayDays : p.normalDays)
  )
    settle(g, g.queue.shift()!);
  const running =
    p.overhead +
    p["office" + g.office] * p.rent +
    wages +
    (g.level ? p["fraud" + g.level] * p.maintenance : 0);
  const { devices, partners } = g.feeSplit;
  cost(g, (running + g.fees) / 365, {
    ...items,
    overhead: p.overhead / 365,
    rent: (p["office" + g.office] * p.rent) / 365,
    fraudMaintenance: g.level
      ? (p["fraud" + g.level] * p.maintenance) / 365
      : 0,
    devices: devices / 365,
    partners: partners / 365,
    brokers: (g.fees - devices - partners) / 365,
  });
}

function shock(g: Game, i: number) {
  const { p } = g,
    [kind, name] = events.shocks[i],
    area = Math.floor(random(g) * 4);
  if (kind === "conflict")
    g.active.push({ kind, area, end: g.day + p.conflictDays });
  const changes: Record<string, number[]> = {
    conflict: [0.01, 0, 0.04, p.conflictDefence, p.conflictTech, -0.02, 0.02, -0.03],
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
    conflict: "Conflict in " + world.cities[area].label + " lifts defence orders and disrupts technology suppliers. Insurers expect more travel claims.",
    oil: "A supply squeeze sends crude prices higher. Producers gain as utilities and technology firms face higher energy bills.",
    climate: "A new climate agreement draws investment into clean power and grid upgrades. Fossil producers lose ground.",
    crash: "Selling spreads across the exchange. Investors favour the relative safety of bonds as shares fall across every industry.",
  };
  marketImpact(g, name, moves, articles[kind]);
  raiseCard(g, events.cards.length - 1, name);
}
// Claim multiplier of a hazard at one settlement.
function lift(g: Game, rep: Republic, kind: string, site: number, power: number) {
  const p = g.p;
  if (kind === "flood")
    return 1 + (p.floodFactor - 1) * Math.min(1, 2 * rep.sites[site].plain * power);
  return kind === "storm" ? p.stormFactor : kind === "theft" ? p.theftFactor : p.fireFactor;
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
  const p = g.p,
    days =
      h.kind === "storm" ? p.stormDays : h.kind === "flood" ? p.floodDays : h.kind === "fire" ? p.fireDays : h.days;
  g.active.push({
    kind: h.kind,
    area: h.area,
    end: g.day + Math.round(days),
    sites: h.sites,
    power: h.severity,
    hazard: h.id,
  });
  if (h.kind === "storm" || h.kind === "flood") {
    g.shockYears++;
    marketImpact(g, h.name, [0, 0, 0, 0, 0, -0.01, 0, -0.025],
      (h.kind === "storm" ? "Storm damage" : "Flooding") + " in " + world.cities[h.area].label +
      " puts homes and power lines at risk. Property and utility shares fall as insurers prepare for claims.");
  } else if (h.kind === "fire") {
    marketImpact(g, h.name, [0, 0, 0, 0, 0, -0.004, 0, -0.008]);
  }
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
        ? h.name
        : h.name + " · " + worst.join(", "),
  );
}
// Each year the statistics office publishes the figures; the press picks the sharpest change.
function statistics(g: Game, rep: Republic) {
  const t = published(g.period) - 1;
  if (t < 5) return;
  let best = { score: 0, text: "" };
  for (const f of ["theft", "burglary", "collision", "fire", "crime"] as const)
    for (let area = 0; area < 4; area++) {
      const i = familyIndex[f],
        now = provinceRate(rep, i, area, t);
      let before = 0;
      for (let k = 1; k <= 5; k++) before += provinceRate(rep, i, area, t - k) / 5;
      const change = before ? now / before - 1 : 0;
      if (Math.abs(change) > best.score)
        best = {
          score: Math.abs(change),
          text:
            familyInfo[f].label + " in " + world.cities[area].name + " " + (change > 0 ? "up " : "down ") +
            Math.round(Math.abs(change) * 100) + "% on the five-year average",
        };
    }
  if (best.text) news(g, "Statistics office · " + yearLabel(t) + " figures: " + best.text.charAt(0).toLowerCase() + best.text.slice(1));
}
function raiseCard(g: Game, type: number, title = events.cards[type].title) {
  g.cards.push({
    id: ++g.serial,
    type,
    title,
    day: g.day,
    due: g.day + Math.round(g.p.deadline),
  });
  news(g, title + " · Response requested");
}
// Analysts flag products whose claims run above the pricing basis.
function watch(g: Game) {
  if (!g.teams[3].count) return;
  const open = alerts(g, timeline(g));
  for (const x of open) {
    const key = x.line + ":" + x.metric;
    if (!g.flagged.includes(key))
      news(
        g,
        "Data room · " +
          world.lines[x.line] +
          " " +
          (x.metric === "frequency" ? "claim frequency" : x.metric === "severity" ? "average claim" : "loss ratio") +
          " " +
          Math.round(100 * (x.ratio - 1)) +
          "% above the pricing basis",
      );
  }
  g.flagged = open.map((x) => x.line + ":" + x.metric);
}
// Finished studies report back; a root cause unlocks its risk measures.
function studies(g: Game) {
  for (const s of g.studies) {
    if (s.done || s.due > g.day) continue;
    s.done = true;
    s.result = diagnose(g, s);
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
        (s.result.kind === "cause"
          ? "Root cause found: "
          : s.result.kind === "deeper"
            ? "Analysts suggest a closer look: "
            : "Study closed: ") +
        focusLabel(s.focus),
    );
  }
  const done = g.studies.filter((s) => s.done);
  if (done.length > 40)
    g.studies = g.studies.filter((s) => !s.done || done.indexOf(s) >= done.length - 40);
}
function monthly(g: Game) {
  const { p, rules: r } = g;
  watch(g);
  const crimes =
      world.illegal.filter(([k]) => r[k] || (k === "inside" && g.insideUsed))
        .length + Number(biased(r) || g.desk.discrimination),
    bad = world.traits.filter(([k]) => r[k]).length;
  g.insideUsed = false;
  g.desk.discrimination = false;
  g.ethics = clamp(g.ethics + 0.5 - bad - crimes * 2, 0, 100);
  if (g.policies) {
    const count = Math.floor(
      random(g) * (bad + crimes + Math.max(0, 2 - skill(g, 4))) * 2,
    );
    for (let i = 0; i < count; i++) complain(g);
    reput(g, skill(g, 4) * 0.15 - bad * 0.25);
  }
  g.press = g.press * 0.9 + (bad + crimes) * 0.055;
  g.whistle = random(g) < crimes * 0.025 ? 1 : 0;
  if (g.press > 1 && random(g) < 0.07) {
    reput(g, p.scandal);
    news(g, "Press scandal · Customer confidence falls");
  }
  if (detection(p, g.level, skill(g, 2)) < p.easyThreshold) g.easy++;
  else g.easy = 0;
  const detectionRate =
    p.investigate *
    (1 + g.complaints / p.complaints) *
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
    estimated: g.estimatedLines,
  });
  g.lines = g.lines.map(({ active, annual }) => ({
    active,
    annual,
    earned: 0,
    paid: 0,
    reserveChange: 0,
    policyDays: 0,
    renewals: 0,
    eligible: 0,
    claims: 0,
    claimed: 0,
    commission: 0,
  }));
  g.estimatedLines = false;
  g.period++;
  statistics(g, republic(g.seed));
  for (const a of g.agents) a.priorDays = a.priorEarned = 0;
  g.last = g.y;
  g.y = ledger();
  news(g, "Annual report published · Year " + y.year);
}
export function tick(g: Game) {
  if (g.office < 0 || g.ending) return;
  const p = g.p,
    d = ++g.day,
    day = (d - 1) % 365;
  if (monthOf(d) !== g.month.m) closeMonth(g, monthOf(d));
  expire(g);
  for (const s of g.stocks) {
    s.history.push(s.price);
    if (s.history.length > 7) s.history.shift();
  }
  if (!day) g.ring = random(g) < p.ring;
  g.active = g.active.filter((e) => e.end > d);
  for (const c of [...g.cards])
    if (c.due <= d) respond(g, c.id, events.cards[c.type].default);
  if (d >= g.nextCard) {
    raiseCard(g, Math.floor(random(g) * (events.cards.length - 1)));
    g.nextCard =
      d +
      Math.max(
        1,
        Math.round(((0.65 + 0.7 * random(g)) * 365) / (p.cards * p.minutes)),
      );
  }
  for (let i = 0; i < events.shocks.length; i++)
    if (random(g) < p[events.shocks[i][0]] / 365) shock(g, i);
  const rep = republic(g.seed);
  for (const h of calendar(rep).get(d) ?? []) strike(g, rep, h);
  if (d % Math.round(p.reprice) === 0) {
    g.rivals.forEach((prices, j) => {
      const aggression = j ? p.harbour : p.veritas;
      let loss = 0;
      for (let l = 0; l < prices.length; l++) {
        const base = p["rate" + l],
          product = g.products[l],
          target = product ? effectiveBase(product) : base;
        const rate =
          g.rivalRatios[j] > p.raise
            ? prices[l] * 1.04
            : base * (1 - aggression) + target * aggression;
        prices[l] = clamp(
          rate * (0.99 + 0.02 * random(g)),
          base * 0.8,
          base * 1.25,
        );
        loss += (0.96 * base) / prices[l];
      }
      g.rivalRatios[j] = loss / prices.length;
    });
    news(g, "Veritas and Harbour Mutual publish new rates");
  }

  for (let i = day; i < g.agents.length; i += 365) {
    const a = g.agents[i],
      old = a.owner;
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

  for (const l of g.lines) {
    l.earned += l.annual / 365;
    l.policyDays += l.active;
  }
  g.partnerFees.forEach(
    (fee, i) => (g.lines[world.partners[i].line].commission += fee / 365),
  );
  accrue(g);
  studies(g);
  const revenue = g.annual / 365;
  g.y.premium += revenue;
  g.cash += revenue;
  for (const [i, o] of g.offers.entries()) {
    if (d === o.arrives)
      news(g, world.partners[i].name + " · A new portfolio offer is available");
    if (o.analysis && g.teams[3].count && !--o.analysis) finishAnalysis(g, i);
  }
  claims(g);
  partnerSettlements(g);
  lapseOffers(g);
  workforce(g);
  const portfolio = invested(g);
  g.stocks.forEach((s, i) => {
    const value = s.price * s.units;
    const change = regularMove(g, i, d);
    g.marketNews.impulse[i] *= impulseDecay;
    s.nextDraw = normal(g);
    if (g.rules.inside) {
      const gain = (value * p.insiderGain) / 365;
      g.cash += gain;
      g.y.investments += gain;
    }
    s.price *= 1 + change;
    g.y.investments += value * change;
    if (portfolio)
      reput(g, (p["image" + i] * value) / portfolio / p.holding / 365);
  });
  marketBulletin(g);
  if (d % reportDays === 0)
    g.marketNews.reportImpulse = [...g.marketNews.impulse];
  for (const t of g.trends)
    if (
      !t.announced &&
      d >= t.start &&
      (g.products[t.line] || g.lines[t.line].active)
    ) {
      t.announced = true;
      news(g, "Press · " + trendTemplates[t.template].news);
    }
  if (Math.floor(((day + 1) * 12) / 365) > Math.floor((day * 12) / 365))
    monthly(g);
  if (g.cash < required(g) * p.buffer) g.buffered = false;
  if (!g.ending && ratio(g) < p.solvency) g.ending = "Bankrupt";
  if (day === 364) endYear(g);
  else if (g.ending) g.reports.push(report(g));
}
