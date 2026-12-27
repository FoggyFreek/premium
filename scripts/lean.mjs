import { startCompany, rankedSeed, result } from "../src/engine/campaign.ts";
import { act } from "../src/engine/actions.ts";
import { tick } from "../src/engine/tick.ts";
import {
  standard,
  capital,
  baseFrequency,
  ratio,
} from "../src/engine/model.ts";
import { lossShares } from "../src/engine/risk.ts";
import { efficiency } from "../src/engine/systems.ts";
import { research, researchRegions } from "./research.ts";
import { fillBacklog } from "./strategy.ts";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Run from the repository root with node --import tsx scripts/lean.mjs.
// Pair and team digits follow world.json order. Prices, spread and cover are percentages.
// Portfolio 0 holds cash, 1 buys bonds, 2 adds Green/Fossil/Tech, 3 adds all sectors.
// Three-digit portfolios specify equity sector indices in order alongside bonds.

function run([
  years,
  pair,
  price = 105,
  spread = 20,
  team = "110010000",
  city = 2,
  load = 1.5,
  portfolio = 0,
  second = price,
  cover = 100,
  staffingInterval = 14,
  large = false,
]) {
  const g = startCompany(
    { mode: "ranked", years, name: "Lean" },
    rankedSeed(years),
    "test",
  );
  const doIt = (a) => act(g, a);
  doIt({ kind: "office", city });
  const settings = [];
  for (const line of pair.split("").map(Number)) {
    const value = standard(g.p, line);
    value.cover = cover / 100;
    value.base = Math.round(
      (value.base * (settings.length ? second : price)) / 100,
    );
    const risk = [0, 1, 2, 3].map((area) => {
      const pool = g.agents.filter(
        (a) => a.line === line && a.area === area && a.owns[line],
      );
      return (
        pool.reduce(
          (s, a) =>
            s +
            baseFrequency(g.p, a, value) *
              lossShares[line].reduce(
                (n, w, k) => n + w * a.local.history[k] * a.local.severity[k],
                0,
              ),
          0,
        ) / pool.length
      );
    });
    const order = [0, 1, 2, 3].sort((a, b) => risk[a] - risk[b]);
    doIt({ kind: "product", line, value });
    settings.push({ line, base: value.base, risk, order });
  }
  const exits = g.teams.map(() => 0);
  let sickDays = 0,
    skillDays = 0;
  let min = Infinity,
    peak = 0,
    days = 0;
  let adjusted = false;
  while (!g.ending) {
    if (spread && !adjusted && researchRegions(g)) {
      for (const { line, order } of settings)
        for (const area of order.slice(2))
          doIt({ kind: "region", line, area, value: 1 + spread / 100 });
      adjusted = true;
    }
    for (const c of [...g.cards])
      doIt({ kind: "respond", id: c.id, choice: 0 });
    if (g.day % staffingInterval === 0) {
      const counts = team.split("").map(Number);
      if (large === "fixed") {
        const target = [4, 4, 2, 2, 5, 2, counts[6], 0, 5];
        const scale = Math.min(1, g.day / (365 * 4));
        target.forEach((n, i) => {
          counts[i] += Math.round((n - counts[i]) * scale);
        });
      } else if (large) {
        const units = g.policies / g.p.claimCapacity;
        // Grow operations with the book. Retain experienced staff when sales dip.
        for (const [i, factor] of [
          [0, 0.8],
          [2, 0.5],
          [3, 0.4],
          [4, 1.1],
          [5, 0.4],
          [8, 0.7],
        ])
          counts[i] = Math.max(
            counts[i],
            g.teams[i].count,
            Math.ceil(units * factor),
          );
      }
      if (load)
        counts[1] = Math.max(
          counts[1],
          Math.ceil(
            (g.exposure * load) /
              365 /
              g.p.capacity /
              Math.max(0.8, efficiency(g, 1)) +
              g.queue.length / 100,
          ),
        );
      // Hire HR first so its recruitment benefit applies to opening hires.
      for (const team of [6, 0, 1, 2, 3, 4, 5, 7, 8]) {
        const delta = counts[team] - g.teams[team].count;
        if (delta) doIt({ kind: "staff", team, delta });
      }
    }
    if (g.day % 14 === 0 && g.teams[3].count) research(g);
    if (large) fillBacklog(g, "fair");
    if (portfolio && g.day % 90 === 0) {
      const c = capital(g);
      for (const sector of portfolio === 1
        ? [0]
        : portfolio === 2
          ? [0, 1, 2, 4]
          : portfolio === 3
            ? [0, 1, 2, 3, 4, 5, 6, 7]
            : [0, ...String(portfolio).split("").map(Number)]) {
        const s = g.stocks[sector];
        doIt({
          kind: "trade",
          sector,
          amount:
            c * (sector === 0 ? 0.4 : portfolio === 3 ? 0.05 : 0.35 / 3) -
            s.units * s.price,
        });
      }
    }
    const staff = g.teams.reduce((s, t) => s + t.count, 0);
    peak = Math.max(peak, staff);
    days += staff;
    for (const t of g.teams) {
      sickDays += t.count * t.sick;
      skillDays += t.count * t.skill;
    }
    tick(g);
    for (const n of g.resignations) if (n.day === g.day) exits[n.team]++;
    min = Math.min(min, ratio(g));
  }
  const r = result(g);
  const cost = (key) =>
    g.lineHistory.reduce(
      (sum, year) => sum + (year.items[key] ?? 0),
      g.y.items[key] ?? 0,
    );
  const book = settings.map(({ line, order }) =>
    [0, 1, 2, 3].map((i) =>
      g.book.reduce((n, id) => {
        const a = g.agents[id];
        return n + (a.line === line && a.area === order[i] ? a.count : 0);
      }, 0),
    ),
  );
  return {
    years,
    pair,
    price,
    spread,
    team,
    city,
    load,
    portfolio,
    second,
    cover,
    staffingInterval,
    large,
    sickRate: sickDays / days,
    avgSkill: skillDays / days,
    payroll: g.teams.reduce((total, _, i) => total + cost("salary" + i), 0),
    exits,
    hrPayroll: cost("salary6"),
    recruitment: cost("recruitment"),
    settings,
    measures: g.products.map((x) => x?.measures),
    book,
    peak,
    avg: days / g.day,
    min,
    ...r,
  };
}
const [file = "scripts/leanFinalists.json", part, workers] =
  process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(file));
if (part === undefined) {
  let next = 0;
  const children = Array.from({ length: 8 }, (_, i) =>
    spawn(process.execPath, ["--import", "tsx", process.argv[1], file, i, 8], {
      stdio: ["ignore", "pipe", "inherit"],
      windowsHide: true,
    }),
  );
  fs.mkdirSync("reports", { recursive: true });
  const out = fs.createWriteStream(
    path.join("reports", path.parse(file).name + ".jsonl"),
  );
  // Buffer whole JSON lines so concurrent workers cannot interleave partial records.
  for (const child of children) {
    let pending = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      pending += chunk;
      const end = pending.lastIndexOf("\n") + 1;
      if (end) {
        out.write(pending.slice(0, end));
        pending = pending.slice(end);
      }
    });
    child.on("close", (code) => {
      if (code !== 0 || pending) process.exitCode = 1;
      if (++next === children.length) out.end();
    });
  }
} else
  jobs.forEach((job, i) => {
    if (i % workers === +part) console.log(JSON.stringify(run(job)));
  });
