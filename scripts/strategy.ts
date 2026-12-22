import {
  type Game,
  standard,
  world,
  market,
  capital,
  required,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { stpActivity } from "../src/engine/stp";
import { research } from "./research";
import {
  ARCHITECTURE,
  available,
  efficiency,
  projectById,
  ictTeam,
  projects,
  systems,
} from "../src/engine/systems";

export interface Opening {
  city?: number;
  lines?: number[];
  developers?: number;
  skipRoadmap?: boolean;
  skipArchitecture?: boolean;
  skipStudies?: boolean;
  holdPrice?: boolean;
}

// Fraud first, then the projects that keep the company running; refactor when debt is high.
const order = [
  "rules",
  "mart",
  "mfa",
  "stp",
  "tickets",
  "databank",
  "workplace",
  "segments",
  "claimsapp",
  "archive",
  "soc",
  "apis",
  "network",
  "portal",
  "devops",
  "ai",
  "radar",
  "coverage",
  "sanctions",
  "instant",
  "cloud",
  "core",
  "realtime",
  "selfservice",
];
export function fillBacklog(g: Game, s: string, skipArchitecture = false) {
  if (g.rd.active || g.rd.backlog.length || !g.teams[ictTeam].count) return;
  const wanted = [
    ...systems
      .map((_, i) => i)
      .filter(
        (i) =>
          g.rd.systems[i].debt > 45 &&
          !(skipArchitecture && i === ARCHITECTURE),
      )
      .map((i) => "refactor" + i),
    ...order.filter((id) => {
      const x = projects.find((p) => p.id === id)!;
      if (skipArchitecture && x.system === ARCHITECTURE) return false;
      return available(g, x) && !(s === "unchecked" && x.system === 1);
    }),
  ];
  const plan = developmentBatch(
    g,
    wanted,
    (capital(g) - required(g) * 1.2) * 0.07,
  );
  if (plan.length) act(g, { kind: "backlog", projects: plan });
}

// Revisit priorities after each funded batch instead of reserving an entire quarter.
export function developmentBatch(g: Game, wanted: string[], budget: number) {
  const ids: string[] = [];
  let left = Math.min(g.cash, budget);
  for (const id of wanted) {
    const x = projectById(id)!;
    if (x.cost > left || !available(g, x)) continue;
    ids.push(id);
    left -= x.cost;
    if (ids.length === 3) break;
  }
  return ids;
}

const cheapDiscount = 0.17;

export function bot(g: Game, s: string, opening: Opening = {}) {
  const p = g.p,
    fair = s === "fair" || s === "unchecked",
    passive = s === "passive",
    greedy = s === "greedy",
    crime = s === "criminal";
  if (g.office < 0) {
    act(g, { kind: "office", city: opening.city ?? (passive ? 2 : 1) });
    if (passive) return;
    for (let i = 0; i < 8; i++) {
      if (opening.lines && !opening.lines.includes(i)) continue;
      const x = standard(p, i);
      x.base *= s === "cheap" ? 1 - cheapDiscount : greedy ? 1.23 : 1.13;
      act(g, { kind: "product", line: i, value: x });
    }
    if (greedy || crime)
      for (const [key] of greedy ? world.traits : world.illegal.slice(2, 3))
        act(g, { kind: "rule", key, value: 1 });
  }
  if (passive) return;
  for (const c of [...g.cards])
    act(g, {
      kind: "respond",
      id: c.id,
      choice: fair || s === "balanced" ? 0 : greedy ? 2 : 1,
    });
  if (g.day % 14 !== 0) return;
  const staff = [
    1,
    Math.max(
      1,
      Math.ceil(
        (g.exposure * (1 - stpActivity(g).share) * 1.85) /
          365 /
          p.capacity /
          Math.max(0.8, efficiency(g, 1)) +
          g.queue.length / 100,
      ),
    ),
    s === "unchecked" ? 0 : 1,
    1,
    fair ? 2 : 1,
    1,
    0,
    0,
  ];
  // Developers follow the size of the book and the capital to spare.
  const developers =
    opening.developers ??
    (fair || s === "balanced"
      ? Math.min(
          9,
          1 +
            Math.floor(g.policies / 20000) +
            Math.floor(Math.max(0, capital(g) - required(g) * 3) / 4e6),
        )
      : 1);
  staff[ictTeam] = developers;
  for (const [team, n] of staff.entries())
    if (g.teams[team].count !== n)
      act(g, { kind: "staff", team, delta: n - g.teams[team].count });
  if (!opening.skipRoadmap) fillBacklog(g, s, opening.skipArchitecture);
  if (fair || s === "balanced") {
    // Study analyst alerts, follow leads and adopt the first non-exclusion measure found.
    if (
      !opening.skipStudies &&
      g.teams[3].count &&
      (typeof process === "undefined" || !process.env.NO_MEASURES)
    )
      research(g);
    const spare = g.cash - required(g) * (p.buffer + 0.35);
    if (Math.abs(spare) > p.investUnit)
      act(g, { kind: "trade", sector: 0, amount: spare * 0.5 });
  }
  if (!opening.holdPrice && g.day === 1092 && (fair || s === "balanced")) {
    g.products.forEach((x, line) => {
      if (x)
        act(g, {
          kind: "product",
          line,
          value: { ...x, base: x.base * 0.849 },
        });
    });
  }
  if (crime && g.step >= 3 && g.rules.mislead)
    act(g, { kind: "rule", key: "mislead", value: 0 });
  if (crime && g.step >= 3 && g.day % 154 === 0)
    act(g, { kind: "rule", key: "mislead", value: 1 });
  if (
    s === "balanced" &&
    g.day >= 1820 &&
    g.day % 364 === 0 &&
    g.reports.length
  ) {
    const ratio = g.reports.at(-1)!.combined;
    if (ratio === null) return;
    g.products.forEach((x, line) => {
      if (x)
        act(g, {
          kind: "product",
          line,
          value: {
            ...x,
            base: Math.min(
              p["rate" + line] * 1.3,
              Math.max(
                market(g, line) * 0.94,
                x.base * (ratio > 98 ? 1.015 : ratio < 92 ? 0.98 : 1),
              ),
            ),
          },
        });
    });
  }
}
