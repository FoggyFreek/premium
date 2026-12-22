// node --import tsx scripts/marketLandscape.ts [--seeds 24] [--from 7001] [--set key=value,...] [--json path]
// How much does reading the market matter? Compare the best price per product
// in each world and year with one memorised plan used everywhere. Estimates
// come from the pricing screen's own annual contribution, without any book.
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { act } from "../src/engine/actions";
import { create, defaults, market, standard, world } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { opportunity } from "../src/engine/underwriting";

const arg = (key: string, fallback: string) => {
  const i = process.argv.indexOf("--" + key);
  return i < 0 ? fallback : process.argv[i + 1];
};
const overrides = Object.fromEntries(
  arg("set", "")
    .split(",")
    .filter(Boolean)
    .map((pair) => pair.split("="))
    .map(([key, value]) => [key, Number(value)]),
);
// Multiples of the opening market rate, the scale a player remembers.
const factors = Array.from({ length: 16 }, (_, i) => 0.8 + i * 0.1);
const multiples = Array.from({ length: 11 }, (_, i) => 0.85 + i * 0.05);
const years = [1, 3, 5, 8, 11, 15, 19];
type Cell = {
  seed: number;
  year: number;
  line: number;
  market: number;
  loss: number;
  values: number[];
  // Contribution at fixed multiples of today's market rate.
  tracked: number[];
};

function survey(seed: number): Cell[] {
  const g = create(seed, { ...defaults, ...overrides });
  // An idle insurer with ample cash leaves both rivals to the market.
  g.cash = 1e9;
  act(g, { kind: "office", city: 2 });
  const cells: Cell[] = [];
  for (const year of years) {
    while (g.day < (year - 1) * 365 + 100) tick(g);
    world.lines.forEach((_, line) => {
      const rate = g.p["rate" + line];
      const at = (base: number) =>
        opportunity(g, line, { ...standard(g.p, line), base });
      cells.push({
        seed,
        year,
        line,
        market: market(g, line) / rate,
        loss: at(market(g, line)).lossRatio ?? 0,
        values: factors.map((f) => at(rate * f).contribution),
        tracked: multiples.map((f) => at(market(g, line) * f).contribution),
      });
    });
  }
  return cells;
}

const sum = (values: number[]) => values.reduce((n, v) => n + v, 0);
const mean = (values: number[]) => sum(values) / (values.length || 1);
const best = (values: number[]) => Math.max(0, ...values);
const potential = (c: Cell) => best([...c.values, ...c.tracked]);

function summarise(cells: Cell[]) {
  const lines = world.lines.map((_, line) =>
    cells.filter((c) => c.line === line),
  );
  // One fixed price per product, or none, chosen with hindsight over every world.
  const hindsight = (key: "values" | "tracked") =>
    sum(
      lines.map((own) =>
        best(own[0][key].map((_, i) => sum(own.map((c) => c[key][i])))),
      ),
    );
  const achievable = sum(cells.map(potential));
  const opening = new Map(
    cells
      .filter((c) => c.year === years[0])
      .map((c) => [
        c.seed + ":" + c.line,
        c.values.indexOf(Math.max(...c.values)),
      ]),
  );
  const unchanged = sum(
    cells.map((c) => c.values[opening.get(c.seed + ":" + c.line)!]),
  );
  const situations = [...new Set(cells.map((c) => c.seed + ":" + c.year))].map(
    (key) => cells.filter((c) => c.seed + ":" + c.year === key),
  );
  // The two products a specialist picks, against one pair used everywhere.
  const pairs = world.lines.flatMap((_, a) =>
    world.lines.slice(a + 1).map((_, i) => [a, a + 1 + i]),
  );
  const pairValue = (group: Cell[], pair: number[]) =>
    sum(group.filter((c) => pair.includes(c.line)).map((c) => best(c.tracked)));
  const samePair = Math.max(
    ...pairs.map((pair) => sum(situations.map((s) => pairValue(s, pair)))),
  );
  const chosenPair = sum(
    situations.map((s) => Math.max(...pairs.map((pair) => pairValue(s, pair)))),
  );
  const leaders = world.lines.map(
    (_, line) =>
      situations.filter((group) => {
        const top = group.reduce((a, b) =>
          potential(b) > potential(a) ? b : a,
        );
        return top.line === line && potential(top) > 0;
      }).length / situations.length,
  );
  return {
    fixedPrice: (100 * hindsight("values")) / achievable,
    fixedMultiple: (100 * hindsight("tracked")) / achievable,
    openingPlan: (100 * unchanged) / achievable,
    samePair: (100 * samePair) / chosenPair,
    topLine: 100 * Math.max(...leaders),
    products: world.lines.map((name, line) => {
      const own = lines[line];
      const optimum = own.map(
        (c) => multiples[c.tracked.indexOf(Math.max(...c.tracked))],
      );
      return {
        name,
        best: Math.round(100 * leaders[line]) + "%",
        marketMin: +Math.min(...own.map((c) => c.market)).toFixed(2),
        marketMax: +Math.max(...own.map((c) => c.market)).toFixed(2),
        lossEarly: Math.round(
          mean(own.filter((c) => c.year <= 5).map((c) => c.loss)),
        ),
        lossLate: Math.round(
          mean(own.filter((c) => c.year > 5).map((c) => c.loss)),
        ),
        priceMin: +Math.min(...optimum).toFixed(2),
        priceMax: +Math.max(...optimum).toFixed(2),
        earlyK: Math.round(
          mean(own.filter((c) => c.year <= 5).map(potential)) / 1e3,
        ),
        lateK: Math.round(
          mean(own.filter((c) => c.year > 5).map(potential)) / 1e3,
        ),
      };
    }),
  };
}

async function main() {
  const from = Number(arg("from", "7001"));
  const jobs = Array.from(
    { length: Number(arg("seeds", "24")) },
    (_, i) => (from + Math.imul(i, 0x9e3779b1)) >>> 0,
  );
  const cells: Cell[] = [];
  const workers = Math.min(
    jobs.length,
    8,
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
            {
              execArgv: ["--import", "tsx"],
            },
          );
          const next = () => {
            const seed = jobs.shift();
            if (seed === undefined) child.disconnect();
            else child.send(seed);
          };
          child.on("message", (rows: Cell[]) => {
            cells.push(...rows);
            next();
          });
          child.on("exit", (code) =>
            code ? reject(Error("Worker exited " + code)) : resolve(),
          );
          next();
        }),
    ),
  );
  const result = summarise(cells);
  console.table(result.products);
  console.log(
    `Memorised price ${result.fixedPrice.toFixed(1)}% · memorised market multiple ${result.fixedMultiple.toFixed(1)}% · memorised product pair ${result.samePair.toFixed(1)}% · opening plan kept ${result.openingPlan.toFixed(1)}% · top product leads ${result.topLine.toFixed(0)}% of situations`,
  );
  const path = arg("json", "");
  if (path) writeFileSync(path, JSON.stringify(result, null, 2));
}

if (process.send)
  process.on("message", (seed: number) => process.send!(survey(seed)));
else
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
