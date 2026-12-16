import { startCompany, rankedSeed, result } from "../src/engine/campaign.ts";
import { act } from "../src/engine/actions.ts";
import { tick } from "../src/engine/tick.ts";
import { marketAdvice } from "../src/engine/markets.ts";
import { standard, balance, capital, equities, equityCap, invested, ratio, required, market } from "../src/engine/model.ts";
import { research } from "./research.ts";
import {
  efficiency,
  available,
  forecast,
  projects,
} from "../src/engine/systems.ts";
import { insiderDays } from "../src/engine/audit.ts";
import { costPressure } from "../src/engine/growth.ts";
import { prices } from "../src/engine/reinsurance.ts";
import { createMarketNews } from "../src/engine/marketNews.ts";
import { normal } from "../src/engine/model.ts";
// Optional counterfactual only. Vary news and residual returns while keeping
// insurance and shared market factors seeded as in the ranked campaign.
const luck = Number(process.env.MARKET_TRIALS || 0);
const order =
  "rules mart mfa stp tickets databank workplace segments claimsapp archive soc apis network portal devops ai radar instant cloud core realtime selfservice".split(
    " ",
  );
// Run with node --import tsx scripts/rankedStress.mjs [5|10|20] [strategy ...].
// Fixed prices are percentages of standard. Offset means euros on Car for
// fixed, or years before entering the market for fixedmix.
const yearsList = process.argv[2] ? [Number(process.argv[2])] : [5, 10, 20];
const selected = process.argv.slice(3);
// Pass "equityRisk" as the strategy to compare the same books across weights.
// Each run uses the normal ranked engine in this offline process only.
const trial = selected.includes("equityRisk");
const riskCases = [
  ["fixed", 0, 110],
  ...[0.15, 0.25, 0.39, 0.49].flatMap((weight) =>
    ["fixedmoderate", "fixedmix", "fixedmixbond"].map((style) =>
      [style, 0, 110, 0, 0, 0, undefined, weight]),
  ),
];
// Each treaty renews annually from year two. Optional shard splits the matrix across processes.
const treaties = [0, ...Object.keys(prices.xl).map(Number)].flatMap((xl) =>
  [0, ...Object.keys(prices.stop).map(Number)].map((stop) => [xl, stop]),
);
const matrix = [0, 1, 2, 3].flatMap((city) =>
  treaties.map(([xl, stop]) => ["fixed", city, 110, 0, xl, stop]),
);
const history = new Map();
const [part, parts] = (process.env.STRESS_SHARD ?? "0/1")
  .split("/")
  .map(Number);
let index = 0;
for (const years of yearsList)
  for (const mode of trial ? riskCases : luck
    ? Array.from({ length: luck }, (_, i) => [
        "fixedmix",
        years === 20 ? 1 : 0,
        years === 20 ? 105 : 110,
        years === 10 ? 3 : 0,
        0,
        0,
        Math.imul(i + 1, 0x9e3779b1) >>> 0,
      ])
    : [
        ["fixed", 0, 110, -1],
        ["fixed", 0, 110, 1],
        ["fixedmix", 0, 110],
        ["fixedmix", 0, 110, 3],
        ["fixedadvisor", 0, 110],
        ["fixedtips", 0, 110],
        ["fixed", 0, 110],
        ["fixedbasketTips", 0, 110, 29],
        ["fixedbasketTips", 0, 110, 1],
        ["fixedmixbond", 0, 110, 3],
        ["fixedreplay", 0, 110, 90],
        ["fixedreplay", 0, 110, 180],
        ...[0, 1, 2, 3].flatMap((city) => [
          ["fixedtrend", city, 110],
          ["fixedtrend", city, 105],
          ["fixedreview", city, 110],
          ["fixedreview", city, 105],
          ["fixedspread", city, 110],
          ["fixedspread", city, 105],
          ["fixedquarter", city, 105],
          ["fixedhold", city, 110, 1],
          ["fixedbonds", city, 110],
          ["fixedadvisorSplit", city, 110],
          ["fixedadvisorSplit", city, 105],
        ]),
        ...matrix.filter(([, city, , , xl, stop]) => city || xl || stop),
        ["fixedbasketTips", 0, 110],
        ["fixed", 0, 108],
        ["fixed", 0, 115],
        ["fixedprice", 0, 105],
        ["fixedprice", 0, 120],
        ["fixedtemp", 0, 110],
        ["shellstickytech", 2],
        ["shellstickymix", 2],
        ["shelltech", 2],
        ["mix"],
        ...[1, 2, 3].flatMap((city) =>
          [105, 108, 115, 120].map((price) => ["fixedcity", city, price]),
        ),
        ...[1, 2, 3].map((city) => [
          "fixedcitymix",
          city,
          110,
          years === 10 ? 3 : 0,
        ]),
        ...[1, 2, 3].map((city) => ["fixedcityadvisor", city, 110]),
        ["fixedquarter", 0, 110, Math.max(1, years - 5)],
        ...(years === 5 ? [] : [["fixedquarter", 0, 110, years - 2]]),
        ["fixedquarter", 0, 110],
        ["fixedquarter", 0, 110, 3],
        ["fixedhold", 0, 110],
        ["fixedearly", 0, 110, 0, 3, 0],
        ["fixedearly", 0, 110, 0, 0, 85],
        ["fixedearly", 0, 110, 0, 3, 85],
        ["fixedearly", 1, 110, 0, 3, 85],
        ["fixedearly", 2, 110, 0, 3, 85],
        ["fixedearly", 3, 110, 0, 3, 85],
      ]) {
    const [style, city = 0, price = 113, offset = 0, xl = 0, stop = 0] = mode;
    const record = mode.length === 3 && style === "fixed" && price === 110;
    if (!trial && !record && selected.length && !selected.includes(style)) continue;
    if (!record && index++ % parts !== part) continue;
    if (trial && !record) balance.rankedEquityWeight = mode[7];
    let minRatio = Infinity, equityDays = 0, investedDays = 0, lowDays = 0;
    const closes = [];
    if (record) history.set(years, closes);
    const shell = style.startsWith("shell"),
      g = startCompany(
        { mode: "ranked", name: style, years },
        rankedSeed(years),
        "test",
      );
    const variation = { rng: mode[6] };
    if (luck) g.marketNews = createMarketNews(variation.rng);
    const doIt = (a) => act(g, a),
      staff = (team, n) => {
        while (g.teams[team].count !== n)
          doIt({
            kind: "staff",
            team,
            delta: Math.sign(n - g.teams[team].count),
          });
      };
    doIt({ kind: "office", city });
    let first = 0;
    for (let line of shell ? [7] : [0, 1, 2, 3, 4, 5, 6, 7]) {
      const value = standard(g.p, line);
      value.base =
        Math.round(value.base * (shell ? 0.8 : price / 100)) +
        (style === "fixed" && line === 0 ? offset : 0);
      doIt({ kind: "product", line, value });
    }
    while (!g.ending) {
      for (const c of [...g.cards])
        doIt({ kind: "respond", id: c.id, choice: 0 });
      if (shell && !style.includes("sticky") && g.policies > 0 && !first) {
        first = g.day;
        doIt({ kind: "product", line: 7, value: null });
      }
      // Annual review based only on published cost pressure or last year's line results.
      if (
        (style === "fixedtrend" || style === "fixedreview") &&
        g.day &&
        g.day % 365 === 0
      ) {
        const last = g.lineHistory.at(-1);
        g.products.forEach((v, line) => {
          if (!v) return;
          const l = last.lines[line],
            ratio = (l.paid + l.reserveChange) / Math.max(1, l.earned);
          const base = g.p["rate" + line];
          const target =
            style === "fixedtrend"
              ? (base * (price + 0.3 * costPressure(g, line))) / 100
              : v.base * (ratio > 0.85 ? 1.04 : ratio < 0.6 ? 0.98 : 1);
          doIt({
            kind: "product",
            line,
            value: {
              ...v,
              base: Math.round(Math.max(base, Math.min(base * 1.35, target))),
            },
          });
        });
      }
      const advice = style.includes("advisor") || style.includes("temp");
      if (g.day % 14 === 0 && !shell) {
        const dev = Math.min(
          9,
          1 +
            Math.floor(g.policies / 20000) +
            Math.floor(Math.max(0, capital(g) - required(g) * 3) / 4e6),
        );
        [
          1,
          Math.max(
            1,
            Math.ceil(
              (g.exposure * 1.85) /
                365 /
                g.p.capacity /
                Math.max(0.8, efficiency(g, 1)) +
                g.queue.length / 100,
            ),
          ),
          1,
          1,
          1,
          1,
          0,
          style.includes("advisor") ? 1 : 0,
          g.rd.plan ? Math.max(dev, g.teams[8].count) : dev,
        ].forEach((n, i) => staff(i, n));
        research(g);
        if (!style.startsWith("fixed") && g.day >= 1820 && g.day % 364 === 0) {
          const cr = g.reports.at(-1).combined;
          g.products.forEach((v, line) => {
            if (v)
              doIt({
                kind: "product",
                line,
                value: {
                  ...v,
                  base: Math.round(
                    Math.min(
                      g.p["rate" + line] * 1.3,
                      Math.max(
                        market(g, line) * 0.94,
                        v.base * (cr > 98 ? 1.015 : cr < 92 ? 0.98 : 1),
                      ),
                    ),
                  ),
                },
              });
          });
        }
      }
      if (!g.rd.plan) {
        const plan = [];
        if (!shell)
          for (const id of [
            ...g.rd.systems.flatMap((s, i) =>
              s.debt > 45 ? ["refactor" + i] : [],
            ),
            ...order.filter((id) =>
              available(
                g,
                projects.find((p) => p.id === id),
              ),
            ),
          ]) {
            const f = forecast(g, [...plan, id]);
            if (
              f.valid &&
              f.booking <= 1.1 &&
              f.price <= (capital(g) - required(g) * 1.2) * 0.07
            )
              plan.push(id);
          }
        doIt({ kind: "roadmap", projects: plan });
      }
      if (
        (xl || stop) &&
        g.day &&
        g.day % 365 === 0 &&
        (style !== "fixedearly" || g.period <= 2)
      )
        doIt({
          kind: "reinsurance",
          year: g.period,
          choice: { xl, stop },
        });
      const tip =
        style.toLowerCase().includes("tips") &&
        g.day >= years * 365 - (offset || 180);
      // Test a learned 90-day rotation and a single buy-and-hold decision.
      const quarter =
        (style === "fixedquarter" || style === "fixedspread") &&
        g.day % 90 === 0 &&
        g.day >= offset * 365;
      const hold = style === "fixedhold" && g.day === offset * 365;
      if (
        quarter ||
        hold ||
        (style === "fixedreplay" && g.day >= years * 365 - offset)
      ) {
        const close = years * 365 - 1;
        const target = hold
          ? close
          : quarter
            ? Math.min(close, g.day + 89)
            : g.day;
        // Use the previous run's recorded closes, with no insider rule enabled.
        const returns = history
          .get(years)
          [target].map((p, i) => p / g.stocks[i].price - 1);
        const picks = returns
          .map((_, i) => i)
          .filter(
            (i) => returns[i] > 0.008 && !(style === "fixedspread" && i === 0),
          )
          .sort((a, b) => returns[b] - returns[a])
          .slice(0, 3);
        g.stocks.forEach((s, sector) => {
          if (s.units && !picks.includes(sector))
            doIt({ kind: "trade", sector, amount: -1e12 });
        });
        for (const sector of picks) {
          const s = g.stocks[sector];
          const amount =
            style === "fixedspread"
              ? (equityCap * capital(g)) / 3 - s.units * s.price
              : 1e12;
          doIt({ kind: "trade", sector, amount });
        }
      }
      if (style === "fixedmoderate" && g.day % 90 === 0) {
        const target = 0.05 * capital(g);
        for (const sector of [4, 2, 1]) {
          const s = g.stocks[sector];
          doIt({ kind: "trade", sector, amount: target - s.units * s.price });
        }
      }
      if (
        (tip || g.day % 90 === 0) &&
        (advice ||
          tip ||
          style.includes("tech") ||
          style === "fixedbonds" ||
          (style.includes("mix") && g.day >= offset * 365))
      ) {
        let pick = style.includes("bond") ? 0 : 4;
        const positive = [];
        if (advice || tip) {
          if (tip) doIt({ kind: "rule", key: "inside", value: 1 });
          else staff(7, 1);
          let best = 0;
          pick = -1;
          marketAdvice(g).forecasts.forEach((v, i) => {
            if (!v) return;
            const x = Math.round(v.estimate * 10000);
            if (v.estimate > 0.008) positive.push(i);
            if (x > best) {
              best = x;
              pick = i;
            }
          });
          if (tip) doIt({ kind: "rule", key: "inside", value: 0 });
          else if (style.includes("temp")) staff(7, 0);
        }
        const picks =
          style === "fixedadvisorSplit"
            ? marketAdvice(g)
                .forecasts.map((f, i) => ({ i, rate: f?.estimate ?? 0 }))
                .filter((x) => x.i > 0 && x.rate > 0.008)
                .sort((a, b) => b.rate - a.rate)
                .slice(0, 3)
                .map((x) => x.i)
            : style.includes("basket")
              ? positive
              : style.includes("mix")
                ? [4, 2, 1, 6, 3, ...(style.includes("bond") ? [0] : [])]
                : [pick];
        g.stocks.forEach((s, sector) => {
          if (!picks.includes(sector) && s.units) {
            doIt({ kind: "trade", sector, amount: -1e12 });
          }
        });
        for (const sector of picks)
          if (sector >= 0) {
            const s = g.stocks[sector];
            const amount =
              style === "fixedadvisorSplit"
                ? (equityCap * capital(g)) / 3 - s.units * s.price
                : 1e12;
            doIt({ kind: "trade", sector, amount });
          }
      }
      if (luck)
        for (const stock of g.stocks) stock.nextDraw = normal(variation);
      tick(g);
      if (trial) {
        const level = ratio(g);
        minRatio = Math.min(minRatio, level);
        if (level < g.p.warning) lowDays++;
        equityDays += equities(g) / capital(g);
        investedDays += invested(g) / capital(g);
      }
      if (record) closes.push(g.stocks.map((s) => s.price));
      else if (
        history.has(years) &&
        g.stocks.some((s, i) => s.price !== history.get(years)[g.day - 1]?.[i])
      )
        throw Error("Stock price diverged on day " + g.day);
    }
    // If the reference insurer fails, use a passive practice run for the remaining prices.
    if (record && g.day < years * 365) {
      const practice = startCompany(
        { mode: "sandbox", name: "Reference", years },
        rankedSeed(years),
        "practice",
      );
      act(practice, { kind: "office", city: 0 });
      while (!practice.ending && practice.day < years * 365) {
        tick(practice);
        if (practice.day > closes.length)
          closes.push(practice.stocks.map((s) => s.price));
      }
      if (closes.length < years * 365) throw Error("Incomplete price history");
    }
    const r = result(g);
    if (record && part !== 0) continue;
    const netCover = [...g.lineHistory, g.y].reduce(
      (n, y) =>
        n -
        ["xlPremium", "stopPremium", "xlRecovery", "stopRecovery"].reduce(
          (t, k) => t + (y.items[k] ?? 0),
          0,
        ),
      0,
    );
    console.log(
      JSON.stringify({
        years,
        seed: g.seed,
        marketTrial: mode[6],
        style,
        ...(trial && {
          weight: mode[7] ?? null,
          minRatio: +minRatio.toFixed(1), lowDays,
          avgEquities: +(100 * equityDays / g.day).toFixed(2),
          avgInvested: +(100 * investedDays / g.day).toFixed(2),
        }),
        city,
        price: shell ? 80 : price,
        offset,
        xl,
        stop,
        day: g.day,
        status: r.reason || (luck ? "Experimental finish" : "Ranked"),
        profit: r.profit,
        underwriting: r.underwriting,
        investments: Math.round(r.investments),
        netCover: Math.round(netCover),
        trimmed: Math.round(g.allocation.trimmed),
        policies: g.policies,
        insiderDays: insiderDays(g),
        step: g.step,
      }),
    );
  }
