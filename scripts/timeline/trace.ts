// Records monthly money and headcount, and the milestones, of one simulated
// company. Everything is read from game state, so any bot or replay can use it:
//
//   const trace = tracer(g);
//   while (!g.ending) { ...decisions...; tick(g); trace.day(); }
//   const timeline = trace.done();
import { world, type Game } from "../../src/engine/model";
import { totals } from "../../src/engine/campaign";
import { initiatives } from "../../src/engine/initiatives";
import { economicYear } from "../../src/engine/economy";
import { measureById } from "../../src/engine/risk";
import { projectById } from "../../src/engine/systemStatus";

function economicTimeline(seed: number, days: number) {
  return Array.from({ length: Math.ceil(days / 365) }, (_, period) => {
    const { climate, inflation, index, wages } = economicYear(seed, period);
    return { climate: period ? climate : "Launch", inflation, index, wages };
  });
}

export type EventType =
  "product" | "campaign" | "office" | "partner" | "legal" | "measure" | "ict";
type TimelineEvent = { day: number; type: EventType; label: string };
type Month = {
  day: number;
  length: number;
  premium: number;
  claims: number;
  costs: number;
  policies: number;
  staff: number[];
};
export type Timeline = {
  economy?: ReturnType<typeof economicTimeline>;
  teams: readonly string[];
  months: Month[];
  events: TimelineEvent[];
  total: {
    premium: number;
    claims: number;
    costs: number;
    investments: number;
    profit: number;
    policies: number;
    day: number;
    ending: string;
  };
};

export function tracer(g: Game) {
  const months: Month[] = [],
    events: TimelineEvent[] = [],
    products = new Set<number>(),
    campaigns = new Set<number>(),
    partners = new Set<number>(),
    levels = world.cities.map(() => 0),
    ordered = world.cities.map(() => 0);
  let last = { premium: 0, claims: 0, costs: 0 },
    staff: number[] = [],
    length = 0,
    office = -1,
    legal = 0;
  const note = (type: EventType, label: string) =>
    events.push({ day: g.day, type, label });
  function milestones() {
    if (office < 0 && g.office >= 0) {
      office = g.office;
      note("office", "Headquarters in " + world.cities[office].name);
    }
    g.products.forEach((x, line) => {
      if (x && !products.has(line)) {
        products.add(line);
        note("product", world.lines[line] + " launched");
      } else if (!x && products.delete(line))
        note("product", world.lines[line] + " withdrawn");
    });
    g.prevention.forEach((run, i) => {
      if (!run.launched || campaigns.has(i)) return;
      campaigns.add(i);
      const name = initiatives.find((x) => x.id === run.key)?.name ?? run.key;
      note("campaign", "Campaign: " + name);
    });
    g.offices.forEach((o, area) => {
      const city = world.cities[area].name;
      if (o.opens && ordered[area] !== o.opens) {
        ordered[area] = o.opens;
        note(
          "office",
          (o.level ? "Regional branch" : "Sales office") + " ordered: " + city,
        );
      }
      if (o.level > levels[area]) {
        levels[area] = o.level;
        note(
          "office",
          (o.level > 1 ? "Regional branch" : "Sales office") + " open: " + city,
        );
      }
    });
    g.offers.forEach((o, i) => {
      if (o.state !== "signed" || partners.has(i)) return;
      partners.add(i);
      note("partner", "Partner signed: " + world.partners[i].name);
    });
    const mode = g.rules.legal ?? 0;
    if (mode !== legal) {
      legal = mode;
      note(
        "legal",
        "Legal handling: " + ["Outsourced", "Hybrid", "In-house"][mode],
      );
    }
  }
  function close() {
    const t = totals(g);
    months.push({
      day: g.day,
      length,
      premium: t.premium - last.premium,
      claims: t.claims - last.claims,
      costs: t.costs - last.costs,
      policies: g.policies,
      staff: staff.map((n) => Math.round((10 * n) / length) / 10),
    });
    last = t;
    staff = [];
    length = 0;
  }
  return {
    // Call after every tick.
    day() {
      milestones();
      g.teams.forEach((t, i) => (staff[i] = (staff[i] ?? 0) + t.count));
      length++;
      // Twelve periods a year, the last one absorbing the spare five days.
      const day = g.day % 365;
      if (day === 0 || (day % 30 === 0 && day <= 330)) close();
    },
    done(): Timeline {
      if (length) close();
      const t = totals(g);
      const changes: TimelineEvent[] = g.measureLog.map(
        ({ day, line, id, on }) => ({
          day,
          type: "measure",
          label:
            world.lines[line] +
            (on ? " added " : " removed ") +
            (measureById.get(id)?.name ?? id),
        }),
      );
      for (const [id, day] of Object.entries(g.rd.done))
        changes.push({
          day,
          type: "ict",
          label: "Completed " + (projectById(id)?.name ?? id),
        });
      return {
        economy: economicTimeline(g.seed, g.day),
        teams: world.teams,
        months,
        events: events.concat(changes).sort((a, b) => a.day - b.day),
        total: {
          premium: t.premium,
          claims: t.claims,
          costs: t.costs,
          investments: t.investments,
          profit: t.profit,
          policies: g.policies,
          day: g.day,
          ending: g.ending,
        },
      };
    },
  };
}
