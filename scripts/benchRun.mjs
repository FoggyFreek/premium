// Shared by bench.mjs and balanceCheck.mjs: play one batch of paired games and
// compare the results seed by seed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import balance from "../balance.json" with { type: "json" };
import { benchmarkGroups } from "./benchStrategies.mjs";

export function findBatch(group, years) {
  const batch = benchmarkGroups[group].find((b) => String(b.years) === years);
  if (!batch) throw Error("Use --years 3, 7 or 15.");
  return batch;
}

export async function playBatch(
  { batch, years, lab },
  title,
  { seeds, only = "", set },
) {
  const count = Number(seeds);
  if (!Number.isSafeInteger(count) || count < 1)
    throw Error("Use --seeds with a positive integer.");
  const params = Object.fromEntries(
    set.map((entry) => {
      const [key, value] = entry.split("=");
      if (!balance.values[key] || !Number.isFinite(Number(value)))
        throw Error(
          "Use --set key=number with a key of balance.json: " + entry,
        );
      return [key, Number(value)];
    }),
  );
  // One prebuilt file starts faster and runs without the loader's overhead.
  await build({
    entryPoints: ["scripts/rankedLab.mjs"],
    outfile: lab,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    logLevel: "warning",
  });
  console.log(
    `${title} · ${years} years · ${count} ${count === 1 ? "seed" : "seeds"}`,
  );
  execFileSync(process.execPath, [lab, batch], {
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      ...process.env,
      BENCH_SEEDS: seeds,
      BENCH_ONLY: only,
      PARAMS: set.length ? JSON.stringify(params) : "",
    },
  });
  return readFileSync(`reports/rank-${batch}.jsonl`, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
export const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};
export const money = (n) => (n / 1e6).toFixed(2);

// Net profit by strategy and seed, the form kept as the reference.
export function profits(rows) {
  const now = {};
  for (const r of rows) (now[r.name] ??= {})[r.seed] = r.profit;
  return now;
}
export function delta(now, reference) {
  const d = Object.entries(now)
    .filter(([seed]) => reference?.[seed] !== undefined)
    .map(([seed, profit]) => profit - reference[seed]);
  if (!d.length) return "-";
  const better = Math.round((100 * d.filter((x) => x > 0).length) / d.length);
  return (mean(d) >= 0 ? "+" : "") + money(mean(d)) + " (" + better + "% up)";
}
export const readReference = (file) =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
export const writeReference = (file, reference) =>
  writeFileSync(file, JSON.stringify(reference));
