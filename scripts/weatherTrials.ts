// Run with node --import tsx scripts/weatherTrials.ts
import { act } from "../src/engine/actions";
import { create, defaults, standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { hazardDay, republic } from "../src/engine/republic";
import { protection, weatherPlan } from "../src/engine/prevention";
import { weatherForecast } from "../src/engine/weather";

function trial(seed: number, choice: "none" | "long" | "alert" = "none") {
  const g = create(seed, {
    ...defaults,
    cash: 100_000_000,
    products: 0,
    turnover: 0,
    rdIncident: 0,
  });
  act(g, { kind: "office", city: 0 });
  for (const line of [4, 5, 6])
    act(g, { kind: "product", line, value: standard(g.p, line) });
  act(g, { kind: "staff", team: 1, delta: 8 });
  function until(day: number) {
    while (g.day < day && !g.ending) tick(g);
    if (g.day !== day) throw new Error("Company closed before day " + day);
  }
  until(711);
  if (choice !== "none") {
    const w = weatherForecast(g).find((w) => w.name === "Storm Kaja")!;
    act(g, { kind: "prevent", plan: weatherPlan(g, w, 0, choice === "alert") });
    if (!g.prevention.length) throw new Error("Booking failed");
  }
  until(718);
  const a = g.agents.find((a) => a.area === 0 && a.line === 5)!;
  const reduction = 100 * (1 - protection(g, a, 1, true).sev);
  until(730);
  const hazards = republic(seed).hazards.filter(
    (h) => hazardDay(h) > 0 && hazardDay(h) <= 730,
  );
  console.log(
    seed,
    choice,
    g.policies,
    g.reports.map((r) => r.claims),
    hazards.map((h) => hazardDay(h)),
  );
  if (seed !== 8) return;
  const storm = hazards.find((h) => hazardDay(h) === 718)!;
  until(717 + g.p.stormDays);
  const reports = [...g.impact.history, g.impact.current]
    .map((p) => p.hazards[storm.id])
    .filter(Boolean);
  console.log({
    reduction,
    spent: g.prevention[0]?.spent ?? 0,
    claims: reports.reduce((n, r) => n + r.claims, 0),
    gross: reports.reduce((n, r) => n + r.gross, 0),
  });
}
for (const seed of [8, 91, 501]) trial(seed);
trial(8, "long");
trial(8, "alert");
