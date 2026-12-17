import { startCompany, result } from "../src/engine/campaign";
import { tick } from "../src/engine/tick";
import { ARCHITECTURE, disrupt } from "../src/engine/systems";
import { bot, type Opening } from "./strategy";

// Optional city argument for running the four offices in parallel.
const plans: Record<string, Opening> = {
  unstaffed: { developers: 0, skipRoadmap: true },
  maintenance: { developers: 1, skipRoadmap: true },
  other1: { developers: 1, skipArchitecture: true },
  other2: { developers: 2, skipArchitecture: true },
  otherAuto: { skipArchitecture: true },
  balanced: {},
};
const cityArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
const stress = process.argv.includes("--stress");
const control = process.argv.includes("--control");
const legacy = process.argv.includes("--legacy");
if (stress && legacy) throw Error("Use either --stress or --legacy");
for (const city of cityArg ? [Number(cityArg)] : [0, 1, 2, 3])
  for (const seed of [36489, 36975])
    for (const [plan, opening] of Object.entries(plans)) {
      if ((stress || control) && (city !== 1 || plan !== "balanced")) continue;
      const g = startCompany(
        { mode: "ranked", years: 5, name: "Test" },
        seed,
        "trial",
      );
      if (legacy) g.cyberStart = 1826;
      let peak = 0,
        costs = 0;
      const incidents: string[] = [];
      let recovery = 0;
      while (!g.ending) {
        bot(g, "balanced", { city, holdPrice: true, ...opening });
        const ledger = g.y;
        tick(g);
        if (stress && g.day === 1096) {
          if (g.rd.systems[ARCHITECTURE].outage) throw Error("Already offline");
          const reputation = g.rep;
          disrupt(g, ARCHITECTURE, "ransomware");
          recovery = g.rd.systems[ARCHITECTURE].outage!.end;
          console.error({
            seed,
            queue: g.queue.length,
            repChange: g.rep - reputation,
            days: recovery - g.day,
          });
        }
        if (stress && g.day === recovery - 1)
          console.error({ seed, queueBeforeReopening: g.queue.length });
        if (ledger !== g.y || g.ending) costs += ledger.items.breaches ?? 0;
        peak = Math.max(peak, g.queue.length);
        const o = g.rd.systems[ARCHITECTURE].outage;
        if (o?.start === g.day) incidents.push(o.kind + "@" + g.day);
      }
      const { profit, completed } = result(g);
      if (control || stress)
        console.error(
          g.reports
            .slice(3)
            .map(({ premium, claims, costs, investments }) => ({
              premium,
              claims,
              costs,
              investments,
            })),
        );
      console.log(
        JSON.stringify({
          seed,
          city,
          plan,
          profit,
          completed,
          peak,
          costs,
          incidents,
        }),
      );
    }
