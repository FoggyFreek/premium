import { startCompany, result, horizons } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { ratio } from "../src/engine/model";
import { bot, type Opening } from "./strategy";

const plans: Record<string, Opening> = {
  Aurel: { city: 0 },
  Highfold: { city: 2 },
  Saltmere: { city: 3 },
  "No studies": { skipStudies: true },
  "Expansion cut": { holdPrice: false },
  "Event XL": {},
  "Home and contents": { lines: [5, 6] },
  "Four developers": { developers: 4 },
};
const short = process.argv.includes("--short");
if (short)
  Object.assign(plans, {
    "All lines": {},
    Mixed: { lines: [0, 3, 5, 7] },
    Motor: { lines: [0, 1] },
  });
for (const seed of process.argv
  .slice(2)
  .filter((s) => s !== "--short")
  .map(Number))
  for (const years of short ? [5] : horizons)
    for (const [name, plan] of Object.entries(plans)) {
      const g = startCompany(
        { mode: "ranked", name, years },
        seed,
        [seed, years, name].join("-"),
      );
      let low = Infinity,
        lowDay = 0;
      while (!g.ending) {
        bot(g, "balanced", { holdPrice: true, ...plan });
        if (name === "Event XL" && g.day && g.day % 365 === 0)
          act(g, {
            kind: "reinsurance",
            year: g.period,
            choice: { xl: 6, stop: 0 },
          });
        tick(g);
        const solvency = ratio(g);
        if (solvency < low) {
          low = solvency;
          lowDay = g.day;
        }
      }
      const r = result(g);
      console.log(
        JSON.stringify({
          name,
          seed,
          years,
          day: r.day,
          profit: r.profit,
          completed: r.completed,
          ending: r.ending,
          low,
          lowDay,
          lossYears: g.reports.filter((y) => y.profit < 0).length,
          recoveries: Object.values(g.reinsurance.years).reduce(
            (s, t) => s + t.paid.xl,
            0,
          ),
        }),
      );
    }
