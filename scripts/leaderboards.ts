import {
  startCompany,
  result,
  rankedSeed,
  horizons,
  extremes,
} from "../src/engine/campaign";
import { tick } from "../src/engine/tick";
import { bot } from "./strategy";
import { rankedChallenge } from "../src/config/challenges";
// Only the matching official seed is eligible in each horizon. Other seeds
// exercise the same economics without submitting a score to any browser.
const scenarios = ["All lines", "Motor", "Mixed", ...Object.keys(extremes)];
for (const seed of process.argv.slice(2).map(Number))
  for (const name of scenarios) {
    const settings = extremes[name];
    const opening = {
      holdPrice: true,
      lines:
        name === "Motor" ? [0, 1] : name === "Mixed" ? [0, 3, 5, 7] : undefined,
    };
    for (const years of horizons) {
      const g = startCompany(
        { name, years, mode: settings ? "sandbox" : "ranked", settings },
        seed,
        [name, seed, years].join("-"),
      );
      while (!g.ending && g.day < years * 365) {
        bot(g, "balanced", opening);
        tick(g);
      }
      const row = result(g);
      if (
        !g.ending ||
        Math.abs(row.profit - g.reports.reduce((n, r) => n + r.profit, 0)) >
          0.01 ||
        row.eligible !==
          (!settings &&
            seed === rankedSeed(years) &&
            row.completed &&
            row.underwriting > 0 &&
            row.policies >= rankedChallenge(years).minPolicies &&
            g.reports.every((r) => r.premium > 0))
      )
        throw Error("Scoring mismatch " + row.id);
      console.log(
        JSON.stringify({
          ...row,
          projects: Object.keys(g.rd.done).length,
          measures: g.unlocked.length,
        }),
      );
    }
  }
