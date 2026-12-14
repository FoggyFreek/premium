import {
  screen,
  expire,
  biased,
  record,
  batchSize,
  type Request,
} from "./underwriting";
import { changeReserve } from "./performance";
import { regularMove, salary } from "./markets";
import {
  type Game,
  type Person,
  type Claim,
  random,
  normal,
  clamp,
  demand,
  protection,
  quote,
  frequency,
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
  demandFactor,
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
  const { p, rules: r } = g,
    l = a.line,
    x = g.products[l],
    area = a.area;
  if (!a.owns[l]) return;
  // Partner books renew, migrate or grow through their partner first.
  if (partnerTurn(g, a)) return;
  const ours = a.owner === 0,
    via = g.contracts[a.id]?.partner ?? -1;
  if (ours) g.lines[l].eligible += a.count;
  if (a.owner < 0 && random(g) > p.populationGrowth) return;
  const v = g.rivals[0][l],
    h = g.rivals[1][l],
    competitor = v * 0.99 < h ? 1 : 2;
  const rival = g.rivals[competitor - 1][l],
    m = (v + h) / 2;
  if (!ours && a.owner > 0 && rival * (1 + p.switch) < g.rivals[a.owner - 1][l])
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
  const offered =
    x.base *
    (r.loyal && a.years >= 2 ? 1 + p.surcharge : 1) *
    (r.bias && a.age > 55 ? p.biasPrice : 1);
  const relative = Math.pow(offered / m, a.sensitivity);
  const value =
    protection(p, x.cover, x.excess, p["sev" + l] * a.value) *
    demandFactor(x, l, a.segment);
  let probability =
    demand(p, relative, 1, g.rep, value) +
    value *
      (a.service +
        (area === g.office ? p.officeBoost : 0) +
        (r.mislead ? p.misleading : 0));
  if (a.history > 0 || a.care < 0.9)
    probability *= 1 - p.riskSelection * skill(g, 0);
  if (ours) {
    adjustBook(g, a, -1);
    probability +=
      value * (p.retention + Math.min(p.loyaltyCap, p.loyalty * a.years));
    if (offered > rival * (1 + p.switch)) probability -= p.renewalLoss;
  } else if (a.owner > 0 && offered * (1 + p.switch) > g.rivals[a.owner - 1][l])
    probability *= 0.67;
  let issued = false;
  if (random(g) < probability) {
    const q: Request = {
      id: ++g.desk.serial,
      agent: a.id,
      day: g.day,
      count: batchSize(p),
      premium: (quote(p, x, a) * offered) / x.base,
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
  const { p } = g;
  // Poisson thinning with a conservative upper rate per policy, including active shocks,
  // object types and emerging trends.
  const ceiling =
    0.23 *
    Math.max(1, ...g.active.map((e) => p[e.kind + "Factor"] || 1)) *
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
    const risk = perilProfile(x, l, a.segment, g.trends, g.day),
      weight = risk.weights.reduce((s, w) => s + w, 0);
    let rate = frequency(p, a, x) * weight;
    for (const e of g.active) {
      if (e.kind === "storm" && e.area === a.area && (l === 5 || l === 4))
        rate *= p.stormFactor;
      if (e.kind === "conflict" && l === 3) rate *= p.conflictFactor;
      if (e.kind === "theft" && e.area === a.area && (l === 2 || l === 6))
        rate *= p.theftFactor;
    }
    if (random(g) * ceiling * top > rate * a.count) continue;
    let pick = random(g) * weight,
      peril = 0;
    while (peril < risk.weights.length - 1 && pick >= risk.weights[peril])
      pick -= risk.weights[peril++];
    const fraud =
      random(g) <
      p.fraud *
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
  const regional = kind === "storm" || kind === "theft";
  if (regional || kind === "conflict")
    g.active.push({
      kind,
      area,
      end: g.day + (kind === "conflict" ? p.conflictDays : p.stormDays),
    });
  const changes: Record<string, number[]> = {
    conflict: [0, 0, 0, p.conflictDefence, p.conflictTech],
    oil: [0, 0, p.oilFossil, 0, p.oilTech],
    climate: [0, p.climateGreen, p.climateFossil],
    storm: [0, 0, 0, 0, 0, 0, 0, -0.025],
  };
  if (kind === "crash" || kind === "storm") g.shockYears++;
  g.stocks.forEach((s, j) => {
    const delta =
      kind === "crash"
        ? p.crashLow + random(g) * (p.crashHigh - p.crashLow)
        : changes[kind]?.[j] || 0;
    g.y.investments += s.price * delta * s.units;
    s.price *= 1 + delta;
  });
  raiseCard(
    g,
    events.cards.length - 1,
    name + (regional ? " · " + world.cities[area].name : ""),
  );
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
  if (d % Math.round(p.reprice) === 0) {
    g.rivals.forEach((prices, j) => {
      const aggression = j ? p.harbour : p.veritas;
      let loss = 0;
      for (let l = 0; l < prices.length; l++) {
        const base = p["rate" + l],
          target = g.products[l]?.base ?? base;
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
