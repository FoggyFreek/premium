// node --import tsx scripts/rankedLab.mjs [systems|tune|final|cash|ethics|events|markets|shorts|offices|officeControl|oneOffice|treaties|bench3|bench7|bench15|check3|check7|check15]
// Run bench batches through bench.mjs and check batches through balanceCheck.mjs for a faster prebuilt bot.
import { rankedBusinessReason, rankedScore } from "../src/config/challenges.ts";
import { challenges, startCompany, result } from "../src/engine/campaign.ts";
import { eventLog } from "./eventLog.mjs";
import { tracer } from "./timeline/trace.ts";
import { prices } from "../src/engine/reinsurance.ts";
import { productLimit } from "../src/engine/productLicences.ts";
import {
  benchmarkGroups,
  benchmarkRuns,
  treatyMatrix,
} from "./benchStrategies.mjs";
import {
  historyFour,
  communityPlan,
  expansion,
  indexPrices,
  launchOutlook,
  manageConduct,
  negotiate,
  reviewPartnerPrice,
  reviewPrices,
  targetedPlan,
} from "./benchDecisions.ts";
import { schedule } from "../src/engine/coverage.ts";
import { deskTerms, distributionCredit } from "../src/engine/partnerDeals.ts";
import { maintenanceSetting } from "../src/engine/hr.ts";
import { availableParallelism } from "node:os";
import {
  adviceUnits,
  annualUnits,
  legalDemand,
  legalFee,
  legalWork,
} from "../src/engine/legal.ts";
import { juristTeam, bonus } from "../src/engine/systems.ts";
import { annualSalary, sectorReturn } from "../src/engine/markets.ts";
import {
  balance,
  defaults,
  standard,
  world,
  capital,
  ratio,
  required,
  shortWatchActive,
  shortValue,
  shortLimit,
  buyLimit,
} from "../src/engine/model.ts";
import { act } from "../src/engine/actions.ts";
import { tick } from "../src/engine/tick.ts";
import { efficiency } from "../src/engine/systems.ts";
import { marketAdvice } from "../src/engine/markets.ts";
import { openingTrend } from "../src/engine/marketNews.ts";
import { defaultPlan, quotePlan, capacity } from "../src/engine/prevention.ts";
import { initiatives } from "../src/engine/initiatives.ts";
import { resolve, commissionOf } from "../src/engine/partners.ts";
import { research } from "./research.ts";
import { costWatch } from "../src/engine/bookRisk.ts";
import { developmentBatch, fillBacklog } from "./strategy.ts";
import { fork } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

function partners(
  g,
  doIt,
  negotiateTerms,
  allowedLines,
  retainClaims,
  stopReviews,
  priceReviews,
  acquireRivals,
) {
  g.offers.forEach((o, id) => {
    const p = world.partners[id];
    if (allowedLines && !allowedLines.includes(String(o.line))) {
      if (o.state === "pending" && o.arrives <= g.day)
        doIt({ kind: "decline", id });
      return;
    }
    const yearsLeft = g.p.years - g.day / 365;
    if (o.deal.renewal) {
      if (negotiateTerms)
        negotiate(
          o,
          id,
          o.services,
          yearsLeft,
          doIt,
          distributionCredit(g, id),
        );
      if (o.deal.renewal) doIt({ kind: "renewPartner", id });
    }
    if (o.state === "pending" && o.arrives <= g.day) {
      if (o.sale) {
        if (!acquireRivals || !g.products[o.line])
          return doIt({ kind: "decline", id });
        if (!o.estimate && g.day + 14 < o.arrives + g.p.offerValid) {
          if (!o.analysis) doIt({ kind: "analyse", id });
          return;
        }
        const renewal = Math.min(1.22, g.products[o.line].base / o.base);
        const margin =
          0.87 -
          o.commission -
          o.estimate +
          1.35 * (0.87 * renewal - o.estimate) +
          0.065;
        const buy =
          o.estimate > 0 &&
          margin >= o.price / o.premium &&
          g.cash >= o.price + 1200000 &&
          capital(g) - o.price >= required(g) + 0.22 * o.premium;
        return doIt({ kind: buy ? "accept" : "decline", id });
      }
      if (!o.estimate) {
        if (!o.analysis) doIt({ kind: "analyse", id });
        return;
      }
      const services = resolve(p, { accept: true, claims: !retainClaims });
      const buffer = p.line === 2 ? 0.29 : p.line === 3 ? 0.16 : 0.08;
      const expectedCost = () =>
        o.estimate +
        commissionOf(p, services, o.deal.fees) +
        o.price / o.premium / 3 +
        buffer;
      if (negotiateTerms && expectedCost() < 0.98)
        negotiate(o, id, services, yearsLeft, doIt);
      if (o.state !== "pending") return;
      const buy = expectedCost() < 0.95;
      doIt(buy ? { kind: "accept", id, services } : { kind: "decline", id });
    } else if (
      !p.migration &&
      !stopReviews &&
      o.state === "signed" &&
      !o.analysis
    ) {
      const last = o.reviews.at(-1);
      if (last && !last.decision) {
        if (
          last.combined > 115 &&
          last.plan === "repair" &&
          o.reviews.at(-2)?.combined > 100
        )
          doIt({ kind: "terminate", id });
        else
          doIt({
            kind: "adjustPartner",
            id,
            plan: priceReviews
              ? reviewPartnerPrice(g, id)
              : last.combined > 95
                ? "repair"
                : last.combined < 75
                  ? "expand"
                  : "standard",
          });
      } else if (g.day >= (last ? last.day + 300 : o.signed + 150))
        doIt({ kind: "reviewPartner", id });
    }
  });
}

function prevent(g, doIt) {
  if (
    !g.policies ||
    g.prevention.filter((r) => !r.finished).length >= capacity(g)
  )
    return;
  let best = 0,
    plan;
  for (const x of initiatives) {
    if (!x.freq && !x.sev) continue;
    const sources = [-1];
    if (x.type)
      g.offers.forEach((o, i) => {
        if (o.state === "signed" && x.targets[o.line]) sources.push(i + 1);
      });
    for (const source of sources) {
      const p = {
        ...defaultPlan(g, x.id),
        source,
        weeks: 16,
        budget: 2,
        cap: 50000,
      };
      const q = quotePlan(g, p);
      if (
        !q.error &&
        q.total < g.cash - required(g) &&
        q.saved >= 1.3 * q.total &&
        q.saved - q.total > best
      ) {
        best = q.saved - q.total;
        plan = p;
      }
    }
  }
  if (plan) doIt({ kind: "prevent", plan });
}

// Hold bonds and, for the paired long/short runs, two equally weighted equities.
// All decisions use only forecasts and prices available on the trading day.
function rebalance(g, style, doIt, stopPct) {
  const stop = stopPct === undefined ? {} : { stopPct };
  const c = capital(g);
  const f = marketAdvice(g).forecasts;
  const order = f
    .map((x, i) => ({ i, score: x ? x.estimate + x.uncertainty : 0 }))
    .slice(1)
    .sort((a, b) => a.score - b.score);
  // These three variants only use visible Max, Short one lot and Exit actions.
  if (style.startsWith("desk")) {
    const pick =
      style === "deskBonds"
        ? undefined
        : order.find(
            ({ i }) =>
              f[i]?.action === "Short" ||
              (g.stocks[i].short && f[i]?.action === "Hold"),
          )?.i;
    g.stocks.forEach((s, i) => {
      if (s.short && i !== pick)
        doIt({ kind: "short", sector: i, amount: -shortValue(s) });
    });
    const bonds = buyLimit(g, 0);
    if (bonds >= 0.01) doIt({ kind: "trade", sector: 0, amount: bonds });
    if (pick && !g.stocks[pick].short) {
      const max = shortLimit(g, pick);
      if (max >= 0.01)
        doIt({
          kind: "short",
          sector: pick,
          ...stop,
          amount: style === "deskMax" ? max : Math.min(g.p.investUnit, max),
        });
    }
    return;
  }
  const longs = style.startsWith("mixed")
    ? order.slice(-2).map((x) => x.i)
    : [];
  const publicOutlook = (i) =>
    sectorReturn(g, i) +
    openingTrend(g, i, g.day + 1) +
    g.marketNews.impulse[i];
  let picks = [];
  if (style === "public") {
    picks = order
      .map((x) => x.i)
      .filter((i) => publicOutlook(i) < 0)
      .sort((a, b) => publicOutlook(a) - publicOutlook(b))
      .slice(0, 2);
  } else if (style === "fixed") {
    picks = [2, 4];
  } else {
    picks = order
      .filter(({ i }) => {
        const forecast = f[i];
        if (!forecast) return false;
        if (style === "negative") return forecast.estimate < -0.02;
        if (style === "inside" || style === "weakest") return true;
        if (!["signals", "mixedSignals", "small", "large"].includes(style))
          return false;
        return (
          forecast.action === "Short" ||
          (g.stocks[i].short && forecast.action === "Hold")
        );
      })
      .slice(0, 2)
      .map((x) => x.i);
  }
  const target = (i) =>
    picks.includes(i) && !longs.includes(i)
      ? c * (style === "small" ? 0.04 : style === "large" ? 0.1 : 0.075)
      : 0;
  g.stocks.forEach((s, i) => {
    if (s.short && shortValue(s) > target(i))
      doIt({ kind: "short", sector: i, amount: target(i) - shortValue(s) });
    if (i && s.units && !longs.includes(i))
      doIt({ kind: "trade", sector: i, amount: -s.price * s.units });
  });
  for (const sector of [0, ...longs])
    doIt({
      kind: "trade",
      sector,
      amount:
        c * (sector ? 0.1 : 0.4) -
        g.stocks[sector].price * g.stocks[sector].units,
    });
  for (const sector of picks) {
    const amount = Math.min(
      shortLimit(g, sector),
      target(sector) - shortValue(g.stocks[sector]),
    );
    if (amount > 0) doIt({ kind: "short", sector, amount, ...stop });
  }
}
// Hybrid hires while the forecast fees exceed a salary. In-house sizes for 80%
// use, allowing for illness and for waiting files to clear within a month.
function jurists(g) {
  const team = g.teams[juristTeam];
  const capacity =
    annualUnits * Math.max(0.2, 1 + g.p.productivity * (team.skill - 3));
  if (g.rd.done.legalDesk !== undefined) {
    const output =
      capacity * (1 + bonus(g, "team" + juristTeam)) * (1 - team.sick);
    return Math.ceil((legalWork(g) + adviceUnits) / (0.85 * output));
  }
  const demand = legalDemand(g);
  const waiting = g.queue.reduce((sum, q) => sum + (q.legal?.units ?? 0), 0);
  return g.rules.legal === 2
    ? Math.max(
        1,
        Math.ceil(
          (demand + (waiting * 365) / 30) / (capacity * 0.8 * (1 - team.sick)),
        ),
      )
    : Math.max(
        0,
        Math.ceil((demand - annualSalary(g, juristTeam) / legalFee) / capacity),
      );
}
function manageMotor(g, send, modes, lastHire) {
  // Fill vacancies immediately. Allow two weeks for a hire to ease overload.
  for (const team of [6, 1, 0, 3, 4, 8]) {
    const t = g.teams[team];
    if (!t.count || (t.over >= 14 && g.day - lastHire[team] >= 14)) {
      if (send({ kind: "staff", team, delta: 1 })) lastHire[team] = g.day;
    }
  }
  if (
    modes.includes("ICT") &&
    !g.rd.active &&
    !g.rd.backlog.length &&
    g.day % 14 === 0
  ) {
    const projects = developmentBatch(
      g,
      ["stp", "tickets", "claimsapp", "portal"],
      capital(g) - required(g) * g.p.buffer,
    );
    if (projects.length) send({ kind: "backlog", projects });
  }
  if (modes.includes("pricing") && [0, 182].includes(g.day % 365))
    reviewPrices(g, send, false);
  if (modes.includes("prevention") && g.day % 28 === 0) {
    const plan = targetedPlan(g);
    if (plan) send({ kind: "prevent", plan });
  }
}

function play(job) {
  const {
    years,
    seed,
    price,
    cover,
    city = 2,
    portfolio,
    extra = 0,
    features = [],
  } = job;
  const has = (f) => features.includes(f);
  const choice = job.reinsurance ?? {
    xl: has("xl") ? 6 : 0,
    stop: has("stop") ? 95 : 0,
  };
  const advice = job.roadmap === "legal";
  // Sensitivity runs replace balance values without editing balance.json. Set
  // them first: market prices and households are built with the company.
  if (job.params) Object.assign(defaults, job.params);
  if (job.params?.cash !== undefined)
    balance.rankedThreeYearCash = job.params.cash;
  const g = startCompany(
    { years, name: "Lab", mode: "ranked" },
    seed,
    "offline",
  );
  const decisions = {
    repriced: 0,
    bids: 0,
    agreed: 0,
    renewed: 0,
    deskDeals: 0,
    costStudies: 0,
  };
  const construction = [];
  const doIt = (a) => {
    const prior = a.kind === "product" && g.products[a.line];
    const shared =
      a.kind === "counterPartner" &&
      a.cuts.distribution &&
      deskTerms(g, a.id).credit;
    const accepted = act(g, a);
    if (prior && prior !== g.products[a.line]) decisions.repriced++;
    if (a.kind === "counterPartner") {
      decisions.bids++;
      if (g.offers[a.id].deal.response === "accepted") {
        decisions.agreed++;
        if (shared) decisions.deskDeals++;
      }
    }
    if (a.kind === "renewPartner" && !g.offers[a.id].deal.renewal)
      decisions.renewed++;
    if (a.kind === "branch" && g.offices[a.area].opens)
      construction.push({ day: g.day, area: a.area, level: a.level });
    return accepted;
  };
  doIt({ kind: "office", city });
  if (has("community") || job.training)
    doIt({ kind: "rule", key: "training", value: maintenanceSetting(g) });
  if (job.legal) doIt({ kind: "rule", key: "legal", value: job.legal });
  const areas = [0, 1, 3, 2].filter((area) => area !== city);
  let built = 0;
  const outlook = job.lines === "outlookFour";
  const catalogue = job.lines === "historyFour" ? historyFour(g) : job.lines;
  let lines = [
    ...new Set((job.openingPair ?? "") + (outlook ? "" : catalogue)),
  ].join("");
  const target = outlook ? 4 : lines.length;
  const opening = [];
  let launched = 0;
  const canLaunch = () => launched < Math.min(target, productLimit(g));
  function launchNext() {
    if (outlook && launched === lines.length) {
      const options = launchOutlook(g, cover / 100);
      (decisions.outlook ??= []).push({ day: g.day, options });
      lines += options[0].line;
    }
    const line = Number(lines[launched]);
    const value = job.pricing ? schedule(g.p, line) : standard(g.p, line);
    value.base = Math.round((value.base * price) / 100);
    value.cover = cover / 100;
    value.excess += extra;
    if (!doIt({ kind: "product", line, value }))
      throw Error("Invalid product launch");
    opening[line] = value.base;
    launched++;
  }
  while (canLaunch()) launchNext();
  for (const key of job.rules ?? []) doIt({ kind: "rule", key, value: 1 });
  if (has("screen")) {
    doIt({ kind: "rule", key: "fraudRecord", value: 2 });
    doIt({ kind: "rule", key: "repeated", value: 1 });
  }
  let min = Infinity,
    peak = 0,
    reviewed = 0,
    investigated = 0;
  const log = job.track ? eventLog(g) : null;
  let high = 0,
    drawdown = 0,
    watched = 0,
    worstDay = 0,
    net = 0;
  const trace = job.timeline ? tracer(g) : undefined;
  const manageDay = ((job.manageFrom ?? 4) - 1) * 365;
  const lastHire = [];
  while (!g.ending) {
    if (job.idle || job.motor) {
      if (!job.idle) manageMotor(g, doIt, job.motor, lastHire);
      tick(g);
      trace?.day();
      min = Math.min(min, ratio(g));
      continue;
    }
    if (job.conduct)
      manageConduct(g, job.conduct, (action) => {
        if (doIt(action))
          (decisions.conduct ??= []).push({
            day: g.day,
            step: g.step,
            ...action,
          });
      });
    if (canLaunch()) {
      const first = launched;
      while (canLaunch()) launchNext();
      if (job.pricing === "research" && ![0, 182].includes(g.day % 365))
        reviewPrices(
          g,
          (a) => {
            if (
              a.kind === "product" &&
              lines.slice(first, launched).includes(String(a.line))
            )
              doIt(a);
          },
          false,
          job.splitPricing,
        );
    }
    if (g.day === manageDay && job.outageHelp)
      doIt({ kind: "rule", key: "outageHelp", value: job.outageHelp });
    // Largest markets first. Retry unfunded projects at the next trading window.
    if (
      has("expand") &&
      built < (has("oneOffice") ? 1 : 6) &&
      g.day % 90 === 0 &&
      g.day >= built * 180
    ) {
      const area = areas[built % 3];
      doIt({ kind: "branch", area, level: built < 3 ? 1 : 2 });
      if (g.offices[area].opens) built++;
    }
    // Target levels per province. A regional branch starts as a sales office,
    // and an unaffordable step is retried.
    if (has("reviewExpansion")) {
      if (g.day % 91 === 0) {
        const order = expansion(g, job.offices);
        if (order) doIt(order);
      }
    } else if (job.offices && g.day >= (job.buildFrom ?? 0))
      job.offices.forEach((target, area) => {
        const o = g.offices[area];
        if (area !== city && !o.opens && o.level < target)
          doIt({ kind: "branch", area, level: o.level + 1 });
      });
    for (const c of [...g.cards]) {
      if (has("response") && !has("relief") && c.hazard !== undefined)
        doIt({ kind: "reinforce", id: c.id });
      log?.respond(c, g.cards.includes(c) ? "relief" : "handler");
      if (g.cards.includes(c)) doIt({ kind: "respond", id: c.id, choice: 0 });
    }
    if (g.day % 14 === 0) {
      // The Workforce alert flags two consecutive weeks of high workload.
      // Add capacity even when the usual volume estimate would cut staffing.
      const handlers = g.teams[1];
      const claims = Math.max(
        has("claimsAlert") && handlers.over >= 14 ? handlers.count + 1 : 1,
        Math.ceil(
          (Math.max(0, g.exposure - g.delegated[1]) * 1.5) /
            365 /
            g.p.capacity /
            Math.max(0.8, efficiency(g, 1)) +
            g.queue.filter((q) => !q.legal).length / 100,
        ),
      );
      peak = Math.max(peak, claims);
      const counts = [
        +has("ops"),
        claims,
        +has("ops"),
        +!has("noData"),
        1,
        +has("ops"),
        +has("hr"),
        +has("advisor"),
        (has("dev") && !job.roadmap) ||
        (advice && g.rd.done.legalDesk === undefined)
          ? 2
          : 1,
      ];
      // Ranked logs accept one hire or dismissal per decision.
      function staff(team, target) {
        const change = target - g.teams[team].count;
        for (let i = 0; i < Math.abs(change); i++)
          if (!doIt({ kind: "staff", team, delta: Math.sign(change) })) break;
      }
      for (const team of [6, 0, 1, 2, 3, 4, 5, 7, 8]) staff(team, counts[team]);
      if (g.rules.legal) staff(juristTeam, jurists(g));
      if (counts[3] && !has("noStudies")) {
        if (job.costWatch && g.day >= manageDay) {
          for (const w of costWatch(g))
            if (
              w.claims >= 5 &&
              w.until <= g.day &&
              w.extra >= 0.15 &&
              doIt(w.order)
            )
              decisions.costStudies++;
        }
        research(g, has("furtherResearch"), has("bikeExclusions"));
      }
      const early = job.earlyICT?.filter((id) => g.rd.done[id] === undefined);
      if (job.roadmap || early?.length) {
        // Finish the advice desk before general upgrades, then retain one developer.
        if (!g.rd.active && !g.rd.backlog.length) {
          const priorities =
            early ??
            (advice && g.rd.done.legalDesk === undefined
              ? ["tickets", "legalDesk"]
              : ["tickets", "rules", "mart", "mfa", "stp"]);
          const projects = developmentBatch(
            g,
            priorities,
            capital(g) - required(g) * g.p.buffer,
          );
          if (projects.length) doIt({ kind: "backlog", projects });
        }
      } else if (has("dev")) fillBacklog(g, "fair");
    }
    if (job.pricing === "research" && [0, 182].includes(g.day % 365))
      reviewPrices(g, doIt, !has("noStudies"), job.splitPricing);
    else if (has("annualPricing") && g.day % 365 === 1)
      indexPrices(g, opening, doIt);
    if (has("dev") && !g.rules.outageHelp)
      g.rd.systems.forEach((s, system) => {
        if (s.outage && !s.outage.helped) doIt({ kind: "hotfix", system });
      });
    if (has("screen"))
      for (const q of [...g.desk.pending]) {
        reviewed++;
        doIt({ kind: "decide", id: q.id, accept: q.claims < 3 && !q.verified });
      }
    if (has("response"))
      for (const q of [...g.queue])
        if (
          q.score > (has("community") && g.rep < 70 ? 82 : 70) &&
          q.amount > 1000 &&
          q.partner === undefined
        ) {
          investigated++;
          doIt({ kind: "claim", id: q.id, choice: "Investigate" });
        }
    if (has("partner"))
      partners(
        g,
        doIt,
        has("negotiate"),
        has("sameLines") ? lines : undefined,
        has("retainClaims"),
        job.stopReviews && g.day >= manageDay,
        job.priceReviews,
        job.acquireRivals,
      );
    if (has("awareness") && g.day % 182 === 28) {
      // Alternate a broad invitation with workshops, resting each audience.
      const key = Math.floor(g.day / 182) % 2 ? "firstCover" : "discover";
      // Single-campaign controls keep the same dates as the alternating bot.
      if (!job.onlyKey || job.onlyKey === key) {
        const plan = defaultPlan(g, key);
        const q = quotePlan(g, plan);
        if (!q.error && q.total < g.cash * 0.08)
          doIt({ kind: "prevent", plan });
      }
    }
    if (has("community") && g.day % 84 === 0) {
      const plan = communityPlan(g);
      if (plan) doIt({ kind: "prevent", plan });
    }
    if (has("targeted") && g.day % 28 === 0) {
      const plan = targetedPlan(g);
      if (plan) doIt({ kind: "prevent", plan });
    }
    if (has("prevent") && g.day % 56 === 0) prevent(g, doIt);
    if (g.day && g.day % 365 === 0 && (choice.xl || choice.stop))
      doIt({
        kind: "reinsurance",
        year: g.period,
        choice,
      });
    if (job.strategy && g.day % 90 === 0)
      rebalance(g, job.strategy, doIt, job.stopPct);
    if (portfolio && g.day % 90 === 0) {
      const c = capital(g);
      let sectors = [...portfolio].map(Number);
      if (has("advisor")) {
        const f = marketAdvice(g).forecasts;
        if (f[1])
          sectors = f
            .map((x, i) => ({ i, s: x.estimate - x.uncertainty }))
            .slice(1)
            .sort((a, b) => b.s - a.s)
            .slice(0, 3)
            .map((x) => x.i);
        g.stocks.forEach((s, i) => {
          if (i && s.units && !sectors.includes(i))
            doIt({ kind: "trade", sector: i, amount: -s.price * s.units });
        });
      }
      for (const sector of [0, ...sectors]) {
        const s = g.stocks[sector];
        doIt({
          kind: "trade",
          sector,
          amount:
            c * (sector ? 0.35 / sectors.length : 0.4) - s.price * s.units,
        });
      }
    }
    log?.beforeTick();
    tick(g);
    trace?.day();
    if (job.strategy) {
      const { gross, fees, borrow } = g.shortBook;
      const now = gross - fees - borrow;
      worstDay = Math.min(worstDay, now - net);
      high = Math.max(high, now);
      drawdown = Math.max(drawdown, high - now);
      net = now;
      if (shortWatchActive(g)) watched++;
    }
    log?.closeDay();
    min = Math.min(min, ratio(g));
  }
  const row = result(g);
  const {
    profit,
    underwriting,
    investments,
    premium,
    claims,
    costs,
    eligible,
    completed,
    reason,
    version,
    policies,
    day,
    rep,
  } = row;
  const items = [...g.lineHistory, g.y]
    .slice(0, g.period + 1)
    .reduce((t, y) => {
      for (const [k, v] of Object.entries(y.items ?? {}))
        t[k] = (t[k] ?? 0) + v;
      return t;
    }, {});
  return {
    ...job,
    lines,
    launched,
    built,
    timeline: trace?.done(),
    levels: g.offices.map((o, i) => (i === g.office ? 3 : o.level)),
    construction: items.construction ?? 0,
    officeOrders: construction,
    rent: items.rent ?? 0,
    treaties: Object.values(g.reinsurance.years).map((t) => ({
      premium: t.xlPremium + t.stopPremium,
      xl: t.incurred.xl,
      stop: t.incurred.stop,
    })),
    legalFees: items.legal ?? 0,
    legalDesk: g.rd.done.legalDesk,
    partnerFees: items.partners ?? 0,
    development: items.projects ?? 0,
    processing: [
      "policyAdmin",
      "correspondence",
      "payments",
      "documents",
      "claimIntake",
    ].reduce((sum, key) => sum + (items[key] ?? 0), 0),
    jurists: items["salary" + juristTeam] ?? 0,
    legalUnits: g.legal,
    legalOpen: g.queue.filter((q) => q.legal).length,
    liability: g.lines[7].active,
    shortStats: job.strategy
      ? { ...g.shortBook, net, drawdown, worstDay, watched }
      : undefined,
    events: log?.finish(),
    marketLosses: log?.market(),
    ethics: g.ethics,
    rankedScore: eligible ? rankedScore(g.ethics, rep) : null,
    complaints: g.complaints,
    conductComplaints: g.audit.complaintStats?.counts.conduct ?? 0,
    rumours: g.audit.rumours ?? 0,
    step: g.step,
    audits: g.audit.reports.length,
    auditReports: job.conduct ? g.audit.reports : undefined,
    warnings: g.audit.reports.filter((r) => r.outcome === "Warning").length,
    fines: g.lineHistory.reduce(
      (total, y) => total + (y.items.fines ?? 0),
      g.y.items.fines ?? 0,
    ),
    version,
    profit,
    underwriting,
    investments,
    premium,
    claims,
    costs,
    eligible,
    completed,
    marketShare: row.marketShare,
    cumulativeCOR: row.cumulativeCOR,
    qualifyingBook: !rankedBusinessReason(row),
    premiumsEveryYear:
      g.reports.length === years && g.reports.every((r) => r.premium > 0),
    decisions: job.name ? { ...decisions, discoveries: g.insights } : undefined,
    reason,
    policies,
    day,
    rep,
    min,
    peak,
    reviewed,
    investigated,
    measures: g.measureLog,
    partners: g.offers.map((o) => [o.signed, o.reviews.length]),
    campaignSpend: g.prevention.reduce((sum, r) => sum + r.spent, 0),
    campaigns: g.prevention.filter((x) => x.launched).length,
  };
}
const batch = process.argv[2] ?? "systems";
const benchmark = Object.values(benchmarkGroups)
  .flat()
  .find((b) => b.batch === batch);
const timeline = process.argv.includes("--timeline");
const jobs = [];
// PARAMS='{"rent":0.12}' overrides balance values for one sensitivity batch.
const params = process.env.PARAMS ? JSON.parse(process.env.PARAMS) : undefined;
for (const challenge of challenges) {
  const { years, seed } = challenge;
  const base = {
    years,
    seed,
    lines: "0567",
    price: years === 7 ? 100 : 105,
    cover: years === 3 ? 85 : 80,
    portfolio: years === 15 ? "346" : "234",
  };
  const full = "ops hr dev partner prevent screen response xl stop advisor";
  const matrix = batch === "treaties";
  if (benchmark || matrix) {
    const runs = benchmarkRuns(
      matrix ? { years, strategies: treatyMatrix(prices) } : benchmark,
      challenge,
      Number(process.env.BENCH_SEEDS ?? (matrix ? 1 : 24)),
      process.env.BENCH_ONLY,
    );
    for (const { strategy, ...run } of runs) {
      const {
        name,
        city,
        offices,
        legal,
        lines,
        partners = true,
        retainClaims = false,
        roadmap,
        training,
        pricing,
        studies = true,
        campaigns = "standard",
        onlyKey,
        negotiate = false,
        reviewExpansion = false,
        annualPricing = false,
      } = strategy;
      const rest = [...offices].map(Number);
      const limited = strategy.idle || strategy.motor;
      jobs.push({
        ...base,
        ...run,
        cover: strategy.cover ?? base.cover,
        openingPair: strategy.openingPair,
        conduct: strategy.conduct,
        earlyICT: strategy.earlyICT,
        reinsurance: strategy.reinsurance,
        strategy: strategy.trading,
        stopPct: strategy.stopPct,
        idle: strategy.idle,
        motor: strategy.motor,
        costWatch: strategy.costWatch,
        manageFrom: strategy.manageFrom,
        stopReviews: strategy.stopReviews,
        priceReviews: strategy.priceReviews,
        acquireRivals: strategy.acquireRivals,
        outageHelp: strategy.outageHelp,
        portfolio: strategy.trading || limited ? "" : base.portfolio,
        name,
        lines: lines ?? "01234567",
        pricing,
        splitPricing: strategy.splitPricing,
        roadmap,
        training,
        onlyKey,
        features: limited
          ? []
          : [
              ...(strategy.features ?? []),
              ...(partners ? ["partner"] : []),
              ...(partners === "sameLines" ? ["sameLines"] : []),
              ...(retainClaims ? ["retainClaims"] : []),
              ...(["standard", "community"].includes(campaigns)
                ? ["prevent"]
                : []),
              ...(["community", "targeted", "awareness"].includes(campaigns)
                ? [campaigns]
                : []),
              ...(negotiate ? ["negotiate"] : []),
              ...(reviewExpansion ? ["reviewExpansion"] : []),
              ...(annualPricing ? ["annualPricing"] : []),
              ...(strategy.furtherResearch ? ["furtherResearch"] : []),
              ...(strategy.bikeExclusions ? ["bikeExclusions"] : []),
              ...(!studies ? ["noStudies"] : []),
              "dev",
              "response",
            ],
        city,
        legal,
        offices: [0, 1, 2, 3].map((a) => (a === city ? 0 : rest.shift())),
        params,
      });
    }
  } else if (["offices", "officeControl", "oneOffice"].includes(batch)) {
    for (const city of [0, 1, 2, 3])
      for (const expand of batch === "offices"
        ? [false, true]
        : [batch === "oneOffice"])
        jobs.push({
          ...base,
          city,
          lines: "01234567",
          features: [
            "partner",
            "prevent",
            "dev",
            "response",
            ...(expand ? ["expand"] : []),
            ...(batch === "oneOffice" ? ["oneOffice"] : []),
          ],
        });
  } else if (batch === "shorts") {
    for (const strategy of [
      "bonds",
      "fixed",
      "public",
      "advisedBonds",
      "deskBonds",
      "deskLot",
      "deskMax",
      "small",
      "signals",
      "large",
      "negative",
      "weakest",
      "mixed",
      "mixedSignals",
      "insideBonds",
      "inside",
    ]) {
      const advisor = ![
        "bonds",
        "fixed",
        "inside",
        "insideBonds",
        "public",
      ].includes(strategy);
      jobs.push({
        ...base,
        portfolio: "",
        features: ["dev", "response", ...(advisor ? ["advisor"] : [])],
        strategy,
        rules: strategy.startsWith("inside") ? ["inside"] : [],
      });
    }
  } else if (batch === "markets") {
    jobs.push({
      ...base,
      track: true,
      lines: "01234567",
      features: ["partner", "prevent", "dev", "response"],
    });
  } else if (batch === "events") {
    const track = true;
    jobs.push({
      ...base,
      track,
      lines: "01234567",
      features: ["partner", "prevent", "dev", "response"],
    });
    for (const features of [
      ["dev", "response"],
      ["dev", "response", "relief"],
    ])
      jobs.push({ ...base, track, portfolio: "", features });
  } else if (batch === "ethics") {
    const traits = world.traits.map(([key]) => key);
    for (const rules of [
      [],
      ...traits.map((key) => [key]),
      traits,
      ...world.illegal.map(([key]) => [key]),
    ])
      jobs.push({ ...base, rules });
  } else if (batch === "cash") {
    for (const f of ["dev", "response", "dev response"])
      jobs.push({ ...base, portfolio: "", features: f.split(" ") });
  } else if (batch === "final") {
    for (const [lines, f] of [
      ["0567", "partner prevent"],
      ["01234567", full],
      ["01234567", "partner prevent"],
      ["01234567", "partner prevent dev response"],
      ["0567", "partner prevent dev response"],
      ["01234567", "dev response prevent"],
    ])
      jobs.push({ ...base, lines, features: f.split(" ") });
  } else if (batch === "systems") {
    for (const f of [
      "",
      "noData",
      "noStudies",
      "ops",
      "hr",
      "dev",
      "partner",
      "prevent",
      "partner prevent",
      "screen",
      "response",
      "xl",
      "stop",
      "advisor",
      full,
    ]) {
      const features = f ? f.split(" ") : [];
      jobs.push({ ...base, features });
      if (f === full) jobs.push({ ...base, features, lines: "01234567" });
    }
    jobs.push({ ...base, portfolio: "" });
  } else if (batch === "tune") {
    for (const lines of ["0567", "01234567"])
      for (const price of [95, 100, 105])
        for (const extra of [50, 100])
          for (const cover of [75, 85, 100])
            jobs.push({ ...base, lines, price, cover, extra });
    for (const city of [0, 1, 3]) jobs.push({ ...base, city });
  } else throw Error("Unknown batch");
}
// The benchmark records the official seed, so its page is always available.
for (const job of jobs) job.timeline = timeline || job.official;
if (process.send) {
  process.on("message", (i) => process.send([i, play(jobs[i])]));
  process.send([-1]);
} else {
  let next = 0;
  let done = 0;
  const rows = [];
  await Promise.all(
    Array.from(
      {
        length: Math.min(Math.max(1, availableParallelism() - 1), jobs.length),
      },
      () =>
        new Promise((resolve, reject) => {
          const child = fork(process.argv[1], process.argv.slice(2), {
            windowsHide: true,
          });
          child.on("message", ([i, row]) => {
            if (i >= 0) {
              rows[i] = row;
              if (++done % 10 === 0) console.log(batch, done, jobs.length);
            }
            if (next < jobs.length) child.send(next++);
            else child.disconnect();
          });
          child.on("exit", (code) =>
            code === 0 ? resolve() : reject(Error("Worker failed")),
          );
        }),
    ),
  );
  if (rows.filter(Boolean).length !== jobs.length) throw Error("Missing games");
  for (const { years } of challenges) {
    const best = rows
      .filter((r) => r.years === years && r.eligible)
      .sort((a, b) => b.profit - a.profit)[0];
    console.log(
      years,
      best?.profit,
      best?.lines,
      best?.name ?? best?.strategy ?? best?.features,
    );
  }
  mkdirSync("reports", { recursive: true });
  if (batch === "shorts") {
    const table = rows.map(
      ({
        years,
        seed,
        strategy,
        day,
        eligible,
        reason,
        profit,
        underwriting,
        investments,
        shortStats,
        min,
        audits,
        warnings,
        fines,
        step,
      }) => ({
        years,
        seed,
        strategy,
        day,
        eligible,
        reason,
        profit,
        underwriting,
        investments,
        ...shortStats,
        minSolvency: min,
        audits,
        warnings,
        fines,
        step,
      }),
    );
    writeFileSync(
      "reports/shorts.csv",
      [
        Object.keys(table[0]).join(","),
        ...table.map((r) =>
          Object.values(r)
            .map((v) =>
              typeof v === "number"
                ? Math.round(v * 100) / 100
                : JSON.stringify(v),
            )
            .join(","),
        ),
      ].join("\n") + "\n",
    );
  }
  writeFileSync(
    "reports/rank-" + batch + ".jsonl",
    rows.map((r) => JSON.stringify(r) + "\n").join(""),
  );
}
