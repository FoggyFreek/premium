import type { Family } from "./republic";

// Annual changes in background incidence. They feed the same rates as the atlas,
// so the claims loop must not apply a second shock multiplier.
type Scenario = {
  title: string;
  detail: string;
  factors: Partial<Record<Family, number>>;
};
const scenarios: Scenario[] = [
  {
    title: "Deep freeze",
    detail: "Repeated freezes threaten pipes and leave pavements icy.",
    factors: { waterDamage: 1.8, personalAccident: 1.18 },
  },
  {
    title: "Severe hail season",
    detail: "Large hail threatens windscreens, caravans and roofs.",
    factors: { hail: 2.4 },
  },
  {
    title: "Vandalism wave",
    detail: "Damage to parked vehicles and cycle stands is spreading.",
    factors: { vandalism: 1.85 },
  },
  {
    title: "Cycle route closures",
    detail: "Bridge repairs divert cyclists onto crowded shared paths.",
    factors: { personalAccident: 1.5, propertyDamage: 1.12 },
  },
  {
    title: "Renovation boom",
    detail: "Home improvements put neighbours’ property and visitors at risk.",
    factors: { propertyDamage: 1.65, personalAccident: 1.12 },
  },
  {
    title: "Overseas health emergency",
    detail:
      "An outbreak at a popular destination raises risks for residents travelling abroad.",
    factors: { travelIncident: 1.6, travelDisruption: 1.2 },
  },
  {
    title: "Regional airline collapse",
    detail: "Cancelled departures and rerouted bags disrupt residents’ trips.",
    factors: { travelDisruption: 1.9, travelIncident: 1.1 },
  },
  {
    title: "Housing repairs programme",
    detail: "Replacement pipes and better insulation reduce leaks.",
    factors: { waterDamage: 0.73 },
  },
  {
    title: "Safer streets programme",
    detail:
      "New lighting and protected cycle lanes reduce damage and injuries.",
    factors: { vandalism: 0.73, personalAccident: 0.85 },
  },
  {
    title: "Airport modernisation",
    detail: "Improved baggage handling and reserve aircraft reduce disruption.",
    factors: { travelIncident: 0.9, travelDisruption: 0.72 },
  },
];

export type RegionalEvent = Scenario & { area: number; t: number };

// Shuffle without replacement so a long campaign sees all seven risks.
export function regionalCalendar(
  economy: { rates: Record<Family, number> }[][],
  draw: () => number,
) {
  const events: RegionalEvent[] = [];
  const pool: Scenario[] = [];
  economy.forEach((rows, t) => {
    if (draw() > 0.8) return;
    if (!pool.length) pool.push(...scenarios);
    // Favour exposed provinces and risks. Both a severe loss and a public
    // prevention programme are more plausible where pressure has built up.
    const options = pool.flatMap((scenario, i) => {
      const keys = Object.keys(scenario.factors) as Family[];
      return rows.map(({ rates }, area) => ({
        i, area, weight: Math.exp(2 * keys.reduce((n,k) => n + rates[k], 0) / keys.length),
      }));
    });
    let u = draw() * options.reduce((n, o) => n + o.weight, 0);
    const { i, area } = options.find(o => (u -= o.weight) < 0)!;
    const [scenario] = pool.splice(i, 1);
    events.push({ ...scenario, t, area });
  });
  return events;
}
