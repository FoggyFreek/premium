// node --import tsx scripts/economyLab.ts [--runs 12] [--from 42] [--years 10]
//   [--players static,follower,reader] [--offices 2] [--invest] [--set key=value,...] [--json path]
// Whole games under identical staffing and research. Only the attention paid to
// prices and products differs, so the gaps show what reading the market earns.
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { act } from "../src/engine/actions";
import { totals } from "../src/engine/campaign";
import {
  capital,
  create,
  defaults,
  market,
  ratio,
  standard,
  world,
  type Action,
  type Game,
} from "../src/engine/model";
import { stpActivity } from "../src/engine/stp";
import { efficiency } from "../src/engine/systems";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";
import { research } from "./research";
import { fillBacklog } from "./strategy";

const arg = (key: string, fallback: string) => {
  const i = process.argv.indexOf("--" + key);
  return i < 0 ? fallback : process.argv[i + 1];
};
const years = Number(arg("years", "10"));
const invest = process.argv.includes("--invest");
const overrides = Object.fromEntries(
  arg("set", "")
    .split(",")
    .filter(Boolean)
    .map((pair) => pair.split("="))
    .map(([key, value]) => [key, Number(value)]),
);

const cover = 0.9;
const terms = (g: Game, line: number, base: number) => ({
  ...standard(g.p, line),
  ...g.products[line],
  base: Math.round(base),
  cover,
});
const steps = [0.75, 0.85, 0.95, 1.05, 1.15, 1.25, 1.35];
// The best of a few prices, judged by the contribution shown while pricing.
function bestPrice(g: Game, line: number) {
  return steps
    .map((step) => {
      const base = market(g, line) * step;
      return {
        line,
        base,
        value: opportunity(g, line, terms(g, line, base)).contribution,
      };
    })
    .reduce((a, b) => (b.value > a.value ? b : a));
}

const familiar = [0, 5, 6, 7];
function priceProducts(g: Game, player: string, send: (a: Action) => void) {
  const set = (line: number, base: number) => {
    const value = terms(g, line, base);
    if (g.products[line]?.base !== value.base)
      send({ kind: "product", line, value });
  };
  if (player === "static") {
    if (!g.day) for (const l of familiar) set(l, g.p["rate" + l] * 1.05);
    return;
  }
  if (g.day % 91) return;
  if (player === "follower") {
    for (const l of familiar) set(l, market(g, l) * 1.15);
    return;
  }
  const options = world.lines
    .map((_, line) => bestPrice(g, line))
    .sort((a, b) => b.value - a.value);
  // Products stay on sale through a soft market at a price that protects
  // the margin. New ones open one at a time, once last quarter's book settles.
  const open = options.filter((x) => g.products[x.line]);
  for (const x of open) set(x.line, x.base);
  const wanted = g.day ? open.length + 1 : 3;
  if (g.day % 182 === 0)
    for (const x of options) {
      if (g.products.filter(Boolean).length >= Math.min(5, wanted)) break;
      if (!g.products[x.line] && x.value > 150000) set(x.line, x.base);
    }
}

function play(seed: number, player: string, office: number) {
  const g = create(seed, { ...defaults, ...overrides, years });
  const send = (a: Action) => act(g, a);
  send({ kind: "office", city: office });
  let lowest = Infinity;
  const profits: number[] = [];
  while (!g.ending && g.day < years * 365) {
    for (const card of [...g.cards])
      send({ kind: "respond", id: card.id, choice: 0 });
    priceProducts(g, player, send);
    if (g.day % 14 === 0) {
      const claims = Math.max(
        1,
        Math.ceil(
          (g.exposure * (1 - stpActivity(g).share) * 1.85) /
            365 /
            g.p.capacity /
            Math.max(0.8, efficiency(g, 1)) +
            g.queue.length / 100,
        ),
      );
      const support = Math.ceil(g.policies / 24000);
      const developers = 1 + Math.floor(g.policies / 20000);
      const team = [support, claims, 1, 1, support, 0, 0, 0, developers];
      team.forEach((n, i) => {
        const delta = n - g.teams[i].count;
        if (delta) send({ kind: "staff", team: i, delta });
      });
      fillBacklog(g, "balanced");
      research(g);
    }
    if (invest && g.day % 90 === 0)
      for (const [sector, share] of [
        [0, 0.4],
        [2, 0.11],
        [3, 0.11],
        [4, 0.11],
      ]) {
        const s = g.stocks[sector];
        send({
          kind: "trade",
          sector,
          amount: capital(g) * share - s.units * s.price,
        });
      }
    tick(g);
    if (g.day > 90) lowest = Math.min(lowest, ratio(g));
    if (g.day % 365 === 0) profits.push(totals(g).profit);
  }
  return {
    seed,
    player,
    office,
    ending: g.ending,
    day: g.day,
    profit: totals(g).profit,
    underwriting: totals(g).underwriting,
    lowest,
    policies: g.policies,
    profits,
    reports: g.reports.map(({ premium, claims, costs }) => ({
      premium,
      claims,
      costs,
    })),
    items: g.lineHistory.reduce(
      (sum, y) => {
        for (const [k, v] of Object.entries(y.items ?? {}))
          sum[k] = (sum[k] ?? 0) + v / g.lineHistory.length;
        return sum;
      },
      {} as Record<string, number>,
    ),
    rep: g.rep,
    products: g.products.flatMap((x, i) => (x ? [i] : [])),
  };
}
type Run = ReturnType<typeof play>;

const median = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b);
  return (v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2;
};
const millions = (n: number) => +(n / 1e6).toFixed(2);

async function main() {
  const players = arg("players", "static,follower,reader").split(",");
  const offices = arg("offices", "2").split(",").map(Number);
  const jobs = Array.from({ length: Number(arg("runs", "12")) }, (_, i) =>
    players.flatMap((player) =>
      offices.map((office) => ({
        seed: (Number(arg("from", "42")) + Math.imul(i, 0x9e3779b1)) >>> 0,
        player,
        office,
      })),
    ),
  ).flat();
  const runs: Run[] = [];
  const workers = Math.min(
    jobs.length,
    Number(arg("workers", "8")),
    Math.max(1, availableParallelism() - 2),
  );
  await Promise.all(
    Array.from(
      { length: workers },
      () =>
        new Promise<void>((resolve, reject) => {
          const child = fork(
            fileURLToPath(import.meta.url),
            process.argv.slice(2),
            { execArgv: ["--import", "tsx"] },
          );
          const next = () => {
            const job = jobs.shift();
            if (job) child.send(job);
            else child.disconnect();
          };
          child.on("message", (run: Run) => {
            runs.push(run);
            next();
          });
          child.on("exit", (code) =>
            code ? reject(Error("Worker exited " + code)) : resolve(),
          );
          next();
        }),
    ),
  );
  console.table(
    players.flatMap((player) =>
      offices.map((office) => {
        const own = runs.filter(
          (r) => r.player === player && r.office === office,
        );
        const profits = own.map((r) => r.profit);
        return {
          player,
          office: world.cities[office].name,
          median: millions(median(profits)),
          worst: millions(Math.min(...profits)),
          best: millions(Math.max(...profits)),
          profitable: own.filter((r) => r.profit > 0).length,
          failed: own.filter((r) => r.day < years * 365).length,
          lowestSolvency: Math.round(median(own.map((r) => r.lowest))),
          policies: Math.round(median(own.map((r) => r.policies))),
          byYear: Array.from({ length: years }, (_, y) => y)
            .filter((y) => y % Math.ceil(years / 5) === 0 || y === years - 1)
            .map((y) => {
              const reached = own.filter((r) => r.profits.length > y);
              return reached.length
                ? millions(median(reached.map((r) => r.profits[y])))
                : "—";
            })
            .join(" "),
        };
      }),
    ),
  );
  // Loss ratio + expense ratio on total earned premium per year, across runs.
  console.table(
    Object.fromEntries(
      players.map((player) => [
        player,
        Object.fromEntries(
          Array.from({ length: years }, (_, y) => {
            const rows = runs.flatMap((r) =>
              r.player === player && r.reports[y] ? [r.reports[y]] : [],
            );
            const total = (key: "premium" | "claims" | "costs") =>
              rows.reduce((n, r) => n + r[key], 0);
            const share = (n: number) =>
              Math.round((100 * n) / Math.max(1, total("premium")));
            return [
              "y" + (y + 1),
              rows.length
                ? `${share(total("claims"))}+${share(total("costs"))} €${(total("premium") / rows.length / 1e6).toFixed(1)}M`
                : "—",
            ];
          }).filter((_, y) => years <= 10 || y % 2 === 0),
        ),
      ]),
    ),
  );
  for (const player of players) {
    const own = runs.filter((r) => r.player === player);
    const items: Record<string, number> = {};
    for (const r of own)
      for (const [k, v] of Object.entries(r.items))
        items[k] = (items[k] ?? 0) + v / own.length / 1000;
    console.log(
      `${player} · reputation ${Math.round(median(own.map((r) => r.rep)))} · yearly costs in €k:`,
      Object.entries(items)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([k, v]) => k + " " + Math.round(v))
        .join(", "),
    );
  }
  const path = arg("json", "");
  if (path)
    writeFileSync(
      path,
      JSON.stringify(
        runs.sort(
          (a, b) => a.seed - b.seed || a.player.localeCompare(b.player),
        ),
      ),
    );
}

if (process.send)
  process.on(
    "message",
    (job: { seed: number; player: string; office: number }) =>
      process.send!(play(job.seed, job.player, job.office)),
  );
else
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
