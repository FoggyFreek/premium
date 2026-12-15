import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import type { Path } from "./reinsurancePaths";

const paths = Array.from({ length: 360 }, (_, i): Path =>
  JSON.parse(readFileSync("reports/reinsurance/" + i + ".json", "utf8")),
);
const scenarios = ["ordinary", "shock", "bad"] as const;
type Scenario = (typeof scenarios)[number];
const covers = ["none", "event", "stop", "both"] as const;

const layer = (loss: number, attachment: number, limit: number) =>
  Math.min(limit, Math.max(0, loss - attachment));
function replay(p: Path, s: Scenario, size = 0.35) {
  assert.equal(p.days.length, 365);
  const b = p.base;
  let lastPaid = 0;
  return p.days.map((d, i) => {
    assert(d.paid >= lastPaid);
    lastPaid = d.paid;
    const multiplier = s === "bad" ? 1.4 : 1;
    const shock = s === "shock" && i >= 179 ? size * b : 0;
    const extra = shock + (multiplier - 1) * d.paid;
    const paid = d.paid + extra;
    const eventLayer = (x: number) => layer(x, 0.05 * b, 0.3 * b);
    const event = Math.min(
      0.3 * b,
      eventLayer(shock) +
        Object.values(d.events).reduce(
          (sum, x) => sum + eventLayer(x * multiplier),
          0,
        ),
    );
    const stopLayer = (x: number) => 0.9 * layer(x, b, 0.35 * b);
    const stop = stopLayer(paid);
    const both = event + stopLayer(paid - event);
    assert(both <= paid + 1e-6);
    return { margin: d.margin - extra, none: 0, event, stop, both };
  });
}
const training = paths.slice(0, 120),
  test = paths.slice(120);
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => total(xs) / xs.length;
for (const pricing of ["native", "stress"]) {
  const rates = { none: 0, event: 0, stop: 0, both: 0 };
  for (const p of training)
    for (const s of scenarios) {
      const end = replay(p, s).at(-1)!;
      const weight =
        pricing === "native"
          ? Number(s === "ordinary")
          : s === "ordinary"
            ? 0.9
            : 0.05;
      for (const c of covers) rates[c] += end[c] * weight;
    }
  for (const c of covers) rates[c] *= 1.3 / total(training.map((p) => p.base));
  console.log(rates, "mean base", mean(test.map((p) => p.base)));
  const rows = [];
  for (const s of scenarios) {
    if (pricing === "native" && s !== "ordinary") continue;
    for (const size of s === "shock" ? [0.2, 0.35, 0.5] : [0]) {
      const sample = test.map((p) => ({ p, days: replay(p, s, size) }));
      for (const thin of [false, true])
        for (const lag of [0, 30])
          for (const c of covers) {
            const results = sample.map(({ p, days }) => {
              const premium = rates[c] * p.base;
              const cut = thin ? Math.max(0, p.opening - 0.15 * p.base) : 0;
              let bare = true,
                alive = true;
              days.forEach((d, i) => {
                if (d.margin < cut) bare = false;
                if (
                  d.margin -
                    cut -
                    (premium * (i + 1)) / 365 +
                    (days[i - lag]?.[c] ?? 0) <
                  0
                )
                  alive = false;
              });
              const recovery = days.at(-1)![c];
              return { bare, alive, premium, recovery };
            });
            rows.push({
              size,
              s,
              thin,
              lag,
              c,
              survive: results.filter((x) => x.alive).length,
              saved: results.filter((x) => x.alive && !x.bare).length,
              lost: results.filter((x) => !x.alive && x.bare).length,
              price: Math.round(mean(results.map((x) => x.premium))),
              payout: Math.round(mean(results.map((x) => x.recovery))),
              net: Math.round(mean(results.map((x) => x.recovery - x.premium))),
            });
          }
    }
  }
  console.table(
    rows.filter(
      (r) =>
        (!r.thin && (!r.lag || r.s !== "ordinary")) ||
        (r.thin && !r.lag && r.s === "ordinary"),
    ),
  );
  writeFileSync(
    "reports/reinsurance/" + pricing + ".json",
    JSON.stringify({ rates, rows }, null, 2),
  );
}
