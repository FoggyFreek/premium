// node --import tsx scripts/rankedLab.mjs [systems|tune|final|cash]
import { challenges, startCompany, result } from "../src/engine/campaign.ts";
import {
  standard,
  world,
  capital,
  ratio,
  required,
} from "../src/engine/model.ts";
import { act } from "../src/engine/actions.ts";
import { tick } from "../src/engine/tick.ts";
import { efficiency } from "../src/engine/systems.ts";
import { marketAdvice } from "../src/engine/markets.ts";
import { defaultPlan, quotePlan, capacity } from "../src/engine/prevention.ts";
import { initiatives } from "../src/engine/initiatives.ts";
import { resolve, commissionOf } from "../src/engine/partners.ts";
import { research } from "./research.ts";
import { roadmap } from "./strategy.ts";
import { fork } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

function partners(g, doIt) {
  g.offers.forEach((o, id) => {
    const p = world.partners[id];
    if (o.state === "pending" && o.arrives <= g.day) {
      if (p.migration) return doIt({ kind: "decline", id });
      if (!o.estimate) {
        if (!o.analysis) doIt({ kind: "analyse", id });
        return;
      }
      const services = resolve(p, { accept: true, claims: true });
      const buffer = p.line === 2 ? 0.29 : p.line === 3 ? 0.16 : 0.08;
      const buy =
        o.estimate +
          commissionOf(p, services) +
          o.price / o.premium / 3 +
          buffer <
        0.95;
      doIt({ kind: buy ? "accept" : "decline", id, services });
    } else if (o.state === "signed" && !o.analysis) {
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
            plan:
              last.combined > 95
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

function play(job) {
  const {
    years,
    seed,
    lines,
    price,
    cover,
    city = 2,
    portfolio,
    extra = 0,
    features = [],
  } = job;
  const has = (f) => features.includes(f);
  const g = startCompany(
    { years, name: "Lab", mode: "ranked" },
    seed,
    "offline",
  );
  const doIt = (a) => act(g, a);
  doIt({ kind: "office", city });
  for (const line of [...lines].map(Number)) {
    const value = standard(g.p, line);
    value.base = Math.round((value.base * price) / 100);
    value.cover = cover / 100;
    value.excess += extra;
    doIt({ kind: "product", line, value });
  }
  if (has("screen")) {
    doIt({ kind: "rule", key: "fraudRecord", value: 2 });
    doIt({ kind: "rule", key: "repeated", value: 1 });
  }
  let min = Infinity,
    peak = 0,
    reviewed = 0,
    investigated = 0;
  while (!g.ending) {
    for (const c of [...g.cards]) {
      if (has("response") && c.hazard !== undefined)
        doIt({ kind: "reinforce", id: c.id });
      if (g.cards.includes(c)) doIt({ kind: "respond", id: c.id, choice: 0 });
    }
    if (g.day % 14 === 0) {
      const claims = Math.max(
        1,
        Math.ceil(
          (Math.max(0, g.exposure - g.delegated[1]) * 1.5) /
            365 /
            g.p.capacity /
            Math.max(0.8, efficiency(g, 1)) +
            g.queue.length / 100,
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
        has("dev") ? 2 : 1,
      ];
      for (const team of [6, 0, 1, 2, 3, 4, 5, 7, 8]) {
        const delta = counts[team] - g.teams[team].count;
        if (delta) doIt({ kind: "staff", team, delta });
      }
      if (counts[3] && !has("noStudies")) research(g);
      if (has("dev") && !g.rd.plan) roadmap(g, "fair");
    }
    if (has("dev"))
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
        if (q.score > 70 && q.amount > 1000 && q.partner === undefined) {
          investigated++;
          doIt({ kind: "claim", id: q.id, choice: "Investigate" });
        }
    if (has("partner")) partners(g, doIt);
    if (has("prevent") && g.day % 56 === 0) prevent(g, doIt);
    if (g.day && g.day % 365 === 0 && (has("xl") || has("stop")))
      doIt({
        kind: "reinsurance",
        year: g.period,
        choice: { xl: has("xl") ? 6 : 0, stop: has("stop") ? 95 : 0 },
      });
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
    tick(g);
    min = Math.min(min, ratio(g));
  }
  const {
    profit,
    underwriting,
    investments,
    premium,
    claims,
    costs,
    eligible,
    reason,
    version,
    policies,
    day,
    rep,
  } = result(g);
  return {
    ...job,
    version,
    profit,
    underwriting,
    investments,
    premium,
    claims,
    costs,
    eligible,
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
    campaigns: g.prevention.filter((x) => x.launched).length,
  };
}
const batch = process.argv[2] ?? "systems";
const jobs = [];
for (const { years, seed } of challenges) {
  const base = {
    years,
    seed,
    lines: "0567",
    price: years === 10 ? 100 : 105,
    cover: years === 5 ? 85 : 80,
    portfolio: years === 20 ? "346" : "234",
  };
  const full = "ops hr dev partner prevent screen response xl stop advisor";
  if (batch === "cash") {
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
if (process.send) {
  process.on("message", (i) => process.send([i, play(jobs[i])]));
  process.send([-1]);
} else {
  let next = 0;
  let done = 0;
  const rows = [];
  await Promise.all(
    Array.from(
      { length: 8 },
      () =>
        new Promise((resolve, reject) => {
          const child = fork(process.argv[1], [batch], { windowsHide: true });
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
    console.log(years, best?.profit, best?.lines, best?.features);
  }
  mkdirSync("reports", { recursive: true });
  writeFileSync(
    "reports/rank-" + batch + ".jsonl",
    rows.map((r) => JSON.stringify(r) + "\n").join(""),
  );
}
