// Paired, full-size games. Each worker keeps a world together across strategies.
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import {
  challenges,
  extremes,
  result,
  startCompany,
} from "../src/engine/campaign";
import { type Game, required, standard, world } from "../src/engine/model";
import { countryStatistics } from "../src/engine/awareness";
import { familyIndex, HISTORY, republic } from "../src/engine/republic";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { capacity, defaultPlan, quotePlan } from "../src/engine/prevention";
import { initiative } from "../src/engine/initiatives";
import { bot } from "./strategy";
const controls = process.argv.includes("--controls");
const timing = process.argv.includes("--timing");
const awareness = process.argv.includes("--awareness");
const scenarios = awareness
  ? challenges.flatMap((c) =>
      ["Aurel", "Highfold"].map((strategy) => ({
        ...c,
        strategy,
        ranked: true,
      })),
    )
  : timing
    ? challenges.flatMap((c) =>
        ["Aurel", "Brennick", "Highfold", "hold"].map((strategy) => ({
          ...c,
          strategy,
          ranked: true,
        })),
      )
    : controls
      ? world.cities.flatMap((c) =>
          [103, 104, 106, 107, 108, 109].map((price) => ({
            ...challenges[2],
            strategy: c.name + "-" + price,
            ranked: true,
          })),
        )
      : [
          ...challenges.flatMap((c) =>
            ["balanced", "fair", "hold", "partners"].map((strategy) => ({
              ...c,
              strategy,
              ranked: true,
            })),
          ),
          ...challenges.flatMap((c) =>
            ["Aurel", "Brennick", "Highfold", "Saltmere", "mixed", "motor"].map(
              (strategy) => ({ ...c, strategy, ranked: true }),
            ),
          ),
          ...Object.keys(extremes)
            .concat("Standard")
            .flatMap((title) =>
              [17, 93, 305, 1479].map((seed) => ({
                seed,
                title,
                strategy: "balanced",
                years: 5,
                ranked: false,
                target: 1e6,
              })),
            ),
        ];
const modes = awareness
  ? ["off", "before", "atLaunch", "later"]
  : timing
    ? ["off", "repeat", "spaced", "selective"]
    : controls
      ? ["off"]
      : ["off", "selective", "heavy"];
function prevention(g: Game, mode: string, partners: boolean) {
  if (awareness) {
    if (
      g.day ===
      (mode === "before"
        ? 0
        : mode === "atLaunch"
          ? 56
          : mode === "later"
            ? 168
            : -1)
    )
      act(g, { kind: "prevent", plan: defaultPlan(g, "road") });
    return;
  }
  // Same initiative, price and first launch. Vary only the rest interval.
  if (mode === "repeat" || mode === "spaced") {
    const interval = mode === "repeat" ? 56 : 420;
    if (g.day >= 56 && (g.day - 56) % interval === 0)
      act(g, { kind: "prevent", plan: defaultPlan(g, "driver") });
    return;
  }
  if (
    !g.policies ||
    mode === "off" ||
    g.day % 56 !== 0 ||
    g.day === 0 ||
    g.ending
  )
    return;
  const active = g.prevention.filter((r) => !r.finished).length;
  if (active >= capacity(g)) return;
  const heavy = mode === "heavy";
  const keys = [
    "road",
    "driver",
    "chip",
    "keys",
    "double",
    "find",
    "cycling",
    "call",
    "bags",
    "storm",
    "leak",
    "tap",
    "charge",
    "occupied",
    "roof",
    "visits",
    "gear",
    "twice",
    "camp",
    "anchor",
    "pets",
    "diy",
    "roads",
    "weather",
    "watch",
  ];
  const candidates = keys
    .flatMap((key) => {
      const plan = {
        ...defaultPlan(g, key),
        weeks: heavy ? 8 : 16,
        budget: heavy ? 3 : 1,
        cap: 100000,
      };
      const source = partners
        ? world.partners.findIndex(
            (p, i) =>
              g.offers[i].state === "signed" && initiative[key].targets[p.line],
          )
        : -1;
      return (
        source >= 0 ? [{ ...plan, source: source + 1 }, plan] : [plan]
      ).flatMap((p) => {
        const q = quotePlan(g, p);
        if (
          q.error ||
          q.total > g.cash - required(g) ||
          (!heavy && q.saved < q.total * 1.3)
        )
          return [];
        return [
          {
            p,
            rank:
              (heavy ? q.saved : q.saved - q.total) * (p.source > 0 ? 2 : 1),
          },
        ];
      });
    })
    .sort((a, b) => b.rank - a.rank);
  for (const { p } of candidates) {
    if (g.prevention.filter((r) => !r.finished).length >= capacity(g)) break;
    act(g, { kind: "prevent", plan: p });
    if (!heavy) break;
  }
}
function run(index: number, mode: string) {
  const { seed, title, years, ranked, strategy, target } = scenarios[index];
  const g = startCompany(
    {
      name: "Test",
      years,
      mode: ranked ? "ranked" : "sandbox",
      settings: extremes[title],
    },
    seed,
    "testing",
  );
  const [hq, price] = strategy.split("-");
  const city = world.cities.findIndex((c) => c.name === hq);
  const fixed = city >= 0 || strategy === "mixed" || strategy === "motor";
  const manage = () => {
    bot(g, strategy === "fair" ? "fair" : "balanced", {
      holdPrice: strategy === "hold" || fixed,
      city: city >= 0 ? city : undefined,
      lines: awareness
        ? [1, 2, 3, 4, 5, 6, 7]
        : strategy === "motor"
          ? [0, 1]
          : strategy === "mixed"
            ? [0, 3, 5, 7]
            : undefined,
    });
    if (fixed) {
      if (awareness && g.day === 56) {
        const value = standard(g.p, 0);
        value.base = Math.round(g.p.rate0 * (years === 15 ? 1.05 : 1.1));
        act(g, { kind: "product", line: 0, value });
      }
      if (!g.day)
        g.products.forEach((v, line) => {
          if (v)
            act(g, {
              kind: "product",
              line,
              value: {
                ...v,
                base: Math.round(
                  g.p["rate" + line] *
                    (price ? Number(price) / 100 : years === 15 ? 1.05 : 1.1),
                ),
              },
            });
        });
      if (g.day % 90 === 0 && g.day >= (years === 7 ? 3 * 365 : 0)) {
        for (const sector of [4, 2, 1, 6, 3])
          act(g, { kind: "trade", sector, amount: 1e12 });
      }
    }
    if (strategy === "partners")
      g.offers.forEach((o, id) => {
        if (o.deal.renewal) act(g, { kind: "renewPartner", id });
        if (o.state === "pending" && g.day === o.arrives)
          act(g, { kind: "accept", id });
      });
    prevention(g, mode, strategy === "partners");
  };
  manage();
  while (!g.ending) {
    tick(g);
    if (!g.ending) manage();
  }
  const r = result(g),
    runs = g.prevention.filter((c) => c.launched);
  const spent = runs.reduce((n, c) => n + c.spent, 0),
    saved = runs.reduce((n, c) => n + c.saved, 0);
  if (![spent, saved, r.profit].every(Number.isFinite))
    throw Error("Non-finite result");
  const collisions = (rep: ReturnType<typeof republic>) =>
    rep.counts[familyIndex.collision].reduce((n, row) => n + row[HISTORY], 0);
  return {
    index,
    title,
    years,
    seed,
    strategy,
    mode,
    ranked,
    profit: r.profit,
    underwriting: r.underwriting,
    eligible: r.eligible,
    target,
    hit: r.eligible && (target === null || r.profit >= target),
    completed: r.completed,
    ending: r.ending,
    policies: r.policies,
    claims: r.claims,
    premium: r.premium,
    costs: r.costs,
    campaigns: runs.length,
    averageReach: runs.length
      ? runs.reduce((n, c) => n + (c.fatigue ?? 1), 0) / runs.length
      : null,
    partnerRuns: runs.filter((c) => c.source > 0).length,
    spent,
    saved,
    initiatives: [...new Set(runs.map((c) => c.key))],
    ...(awareness && g.period
      ? {
          preventedCollisions:
            collisions(republic(g.seed)) - collisions(countryStatistics(g)),
        }
      : {}),
  };
}
if (process.argv[2] === "worker") {
  const index = Number(process.argv[3]);
  for (const mode of modes) process.send!(run(index, mode));
} else {
  const out = "reports/prevention";
  mkdirSync(out, { recursive: true });
  const rows: ReturnType<typeof run>[] = [];
  let next = 0;
  const job = async () => {
    while (next < scenarios.length) {
      const i = next++;
      await new Promise<void>((done, fail) => {
        const child = fork(fileURLToPath(import.meta.url), [
          "worker",
          String(i),
          ...(controls ? ["--controls"] : []),
          ...(timing ? ["--timing"] : []),
          ...(awareness ? ["--awareness"] : []),
        ]);
        child.on("message", (row: ReturnType<typeof run>) => {
          rows.push(row);
          console.log(
            i,
            row.title,
            row.strategy,
            row.mode,
            row.campaigns,
            Math.round(row.profit),
            row.eligible,
          );
          writeFileSync(
            out +
              (awareness
                ? "/awareness.json"
                : timing
                  ? "/timing.json"
                  : controls
                    ? "/controls.json"
                    : "/results.json"),
            JSON.stringify(
              rows.sort(
                (a, b) =>
                  a.index - b.index ||
                  modes.indexOf(a.mode) - modes.indexOf(b.mode),
              ),
              null,
              2,
            ),
          );
        });
        child.on("exit", (code) =>
          code ? fail(new Error("worker " + i + " failed " + code)) : done(),
        );
      });
    }
  };
  await Promise.all(Array.from({ length: 6 }, job));
  if (rows.length !== scenarios.length * modes.length)
    throw Error("Incomplete playtests");
}
