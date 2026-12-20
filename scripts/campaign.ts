import { create, capital, required, world } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { bot } from "./strategy";

const seeds = process.argv.slice(2).map(Number);
if (!seeds.length || seeds.some((seed) => !Number.isSafeInteger(seed)))
  throw Error("Pass numeric seeds after scripts/campaign.ts");
const scenarios = [
  "Brennick",
  "Aurel",
  "Highfold",
  "Saltmere",
  "motor",
  "mixed",
  "lab",
  "both",
  "stop",
  "xl",
  "partners",
  "noRD",
  "noStudy",
  "criminal",
  "priceHold",
  "labHold",
  "mixedHold",
  "partnersHold",
  "motorHold",
  "motorLeanHold",
  "partnersOneHold",
  "long",
];
const modes = process.env.SCENARIO?.split(",") ?? scenarios;
if (modes.some((m) => !scenarios.includes(m))) throw Error("Unknown SCENARIO");
for (const seed of seeds) {
  for (const scenario of modes) {
    const long = scenario === "long";
    const mode = long ? "priceHold" : scenario;
    const city = world.cities.findIndex((x) => x.name === mode);
    const g = create(seed);
    const opening = {
      city: city < 0 ? 1 : city,
      lines: mode.startsWith("motor")
        ? [0, 1]
        : mode.startsWith("mixed")
          ? [0, 3, 5, 7]
          : undefined,
      developers: mode.startsWith("lab")
        ? 4
        : mode === "motorLeanHold"
          ? 0
          : undefined,
      skipRoadmap: mode === "noRD",
      skipStudies: mode === "noStudy",
      holdPrice: mode.endsWith("Hold"),
    };
    let peakBacklog = 0,
      peak = 0,
      cards = 0,
      first = 0;
    while (!g.ending && g.day < (long ? 7300 : 1825)) {
      cards += g.cards.length;
      bot(g, mode === "criminal" ? mode : "balanced", opening);
      if (g.day && g.day % 365 === 0)
        act(g, {
          kind: "reinsurance",
          year: g.day / 365,
          choice: {
            xl: ["both", "xl"].includes(mode) ? 6 : 0,
            stop: ["both", "stop"].includes(mode) ? 95 : 0,
          },
        });
      if (mode.startsWith("partners"))
        g.offers.forEach((o, id) => {
          if (o.deal.renewal) act(g, { kind: "renewPartner", id });
          if (
            mode === "partnersOneHold" &&
            g.offers.some((x) => x.state === "signed")
          )
            return;
          if (o.state === "pending" && o.arrives <= g.day)
            act(g, {
              kind: "accept",
              id,
              services: { accept: true, claims: true },
            });
        });
      peakBacklog = Math.max(peakBacklog, g.rd.backlog.length);
      peak = Math.max(peak, g.queue.length);
      if (!first && g.products.some((x) => x?.measures?.length)) first = g.day;
      tick(g);
    }
    const sum = (k: string) =>
      Math.round(
        [...g.lineHistory.map((l) => l.items), g.y.items].reduce(
          (s, x) => s + (x?.[k] || 0),
          0,
        ),
      );
    console.log(
      JSON.stringify({
        seed,
        mode: long ? "long" : mode,
        annual: g.reports.map((r) => ({
          profit: r.profit,
          combined: r.combined,
          solvency: r.solvency,
        })),
        city: g.office,
        day: g.day,
        end: g.ending,
        required: required(g),
        cap: Math.round(capital(g)),
        pol: g.policies,
        ratio: g.day >= 1825 ? g.reports[4]?.combined : null,
        profit: g.day >= 1825 ? g.reports[4]?.profit : null,
        peakBacklog,
        projects: Object.keys(g.rd.done),
        studies: g.studies.length,
        causes: g.studies.filter((x) => x.result?.kind === "cause").length,
        first,
        measures: g.products.flatMap((x) => x?.measures || []),
        peak,
        cards,
        audits: g.audit.reports.length,
        step: g.step,
        signed: g.offers.filter((o) => o.state === "signed").length,
        fees: sum("xlPremium") + sum("stopPremium"),
        paid: -sum("xlRecovery") - sum("stopRecovery"),
      }),
    );
  }
}
