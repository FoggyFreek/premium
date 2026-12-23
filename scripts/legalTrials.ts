// node --import tsx scripts/legalTrials.ts
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import {
  writeFileSync,
  mkdirSync,
  appendFileSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { availableParallelism } from "node:os";
import { juristTeam } from "../src/engine/systems";
import { founder } from "./soloFounder";
import { legalFee, legalModes, type LegalMode } from "../src/engine/legal";

const seeds = Array.from(
  { length: 12 },
  (_, i) => (17171 + Math.imul(i, 0x9e3779b1)) >>> 0,
);
type Job = { seed: number; strategy: "direct" | "managed"; mode: LegalMode };
function run({ seed, strategy, mode }: Job) {
  const verify = seed === seeds[0];
  const r = founder(7, strategy, seed, mode, verify);
  const f = r.final;
  assert.equal(f.investments, 0);
  assert.equal(f.seed, seed);
  assert.equal(r.charges.legal ?? 0, r.legal.external * legalFee);
  if (mode === "In-house") assert.equal(r.legal.external, 0);
  if (mode === "Outsourced") assert.equal(r.legal.internal, 0);
  if (strategy === "direct") assert.equal(r.legal.partner, 0);
  const hit =
    f.completed &&
    f.policies > 0 &&
    f.underwriting > 0 &&
    f.profit >= 1e6 &&
    r.annual.length === 5 &&
    r.annual.every((y) => y.premium > 0);
  return {
    seed,
    strategy,
    mode,
    verify,
    hit,
    profit: f.profit,
    premium: f.premium,
    claims: f.claims,
    costs: f.costs,
    completed: f.completed,
    rep: f.rep,
    staff: r.average,
    lateDays: r.overdueDays,
    pending: r.pendingLegal,
    external: r.legal.external,
    internal: r.legal.internal,
    delegated: r.legal.partner,
    fees: r.charges.legal ?? 0,
    salary: r.charges["salary" + juristTeam] ?? 0,
    accepted: r.playtest.logs.some((l) => l.action?.kind === "accept"),
  };
}
if (process.send) {
  process.on("message", (job: Job) => process.send!(run(job)));
} else {
  const dir = "reports/legal055";
  mkdirSync(dir, { recursive: true });
  const file = dir + "/trials.jsonl";
  if (!process.argv.includes("--resume")) writeFileSync(file, "");
  const key = (r: Job) => [r.seed, r.strategy, r.mode].join("/");
  const done = new Set(
    existsSync(file)
      ? readFileSync(file, "utf8")
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((s) => key(JSON.parse(s)))
      : [],
  );
  function summarize() {
    const rows: ReturnType<typeof run>[] = readFileSync(file, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.equal(rows.length, seeds.length * legalModes.length * 2);
    rows.sort(
      (a, b) =>
        a.seed - b.seed ||
        a.strategy.localeCompare(b.strategy) ||
        a.mode.localeCompare(b.mode),
    );
    writeFileSync(
      dir + "/results.csv",
      [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))].join("\n") +
        "\n",
    );
    for (const strategy of ["direct", "managed"])
      for (const mode of legalModes) {
        const group = rows.filter(
          (r) => r.strategy === strategy && r.mode === mode,
        );
        assert.equal(new Set(group.map((r) => r.seed)).size, seeds.length);
        const profit = group.map((r) => r.profit).sort((a, b) => a - b);
        const sum = (k: "claims" | "costs" | "premium") =>
          group.reduce((n, r) => n + r[k], 0);
        console.log(strategy, mode, {
          median: (profit[5] + profit[6]) / 2,
          profitable: profit.filter((x) => x > 0).length,
          hits: group.filter((r) => r.hit).length,
          combined: (100 * (sum("claims") + sum("costs"))) / sum("premium"),
        });
      }
  }
  const jobs: Job[] = [];
  for (const seed of seeds)
    for (const strategy of ["direct", "managed"] as const)
      for (const mode of legalModes)
        if (!done.has(key({ seed, strategy, mode })))
          jobs.push({ seed, strategy, mode });
  process.once("beforeExit", () => {
    if (!process.exitCode) summarize();
  });
  const count = Math.min(jobs.length, 12, availableParallelism());
  for (let i = 0; i < count; i++) {
    const child = fork(process.argv[1], [], { execArgv: ["--import", "tsx"] });
    const next = () =>
      jobs.length ? child.send(jobs.shift()!) : child.disconnect();
    child.on("message", (r: ReturnType<typeof run>) => {
      appendFileSync(file, JSON.stringify(r) + "\n");
      done.add(key(r));
      console.log(done.size, key(r), Math.round(r.profit));
      next();
    });
    child.on("exit", (code) => {
      if (code !== 0) process.exitCode = 1;
    });
    next();
  }
}
