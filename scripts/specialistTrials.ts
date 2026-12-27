import { mkdirSync, writeFileSync } from "node:fs";
import {
  create,
  defaults,
  world,
  clamp,
  overdueClaims,
} from "../src/engine/model";
import { schedule } from "../src/engine/coverage";
import { productResearch, type Research } from "../src/engine/productResearch";
import { act } from "../src/engine/actions";
import { researchRegions } from "./research";
import { tick } from "../src/engine/tick";
import { maintenanceSetting, trainingRate } from "../src/engine/hr";
import { totals } from "../src/engine/campaign";
const n = Number(process.argv[2] ?? 24),
  years = Number(process.argv[3] ?? 5);
const sweep = process.argv[4] === "sweep";
const preset = process.argv[4] === "preset";
const validation = process.argv[4] === "validation";
// The matching preset comparison joins the two 24-seed samples,
// skipping the eight seeds between the development and validation sets.
const offset = validation ? 32 : 0;
if (
  !Number.isInteger(years) ||
  years < 1 ||
  years > 25 ||
  !Number.isInteger(n) ||
  n < 1
)
  throw Error("Expected positive seed count and 1–25 years");
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const seeds = Array.from(
  { length: n },
  (_, i) =>
    [3698163126, 537, 42, 2025][i + offset] ??
    Math.imul(i + offset + (preset && i >= 24 ? 8 : 0) + 1, 0x9e3779b9) >>> 0,
);
type Line = Research["lines"][number];
const trend = (l: Line) =>
  avg(l.national.map((h) => clamp((h.change ?? 0) / 100, -0.5, 0.5)));
// The tariff rule has no access to the game, households or future hazards.
function tariff(l: Line, research: boolean, limits: boolean) {
  const x = schedule(defaults, l.line);
  if (preset) return x;
  if (!research) {
    x.base = Math.round(x.base * 1.13);
    return x;
  }
  // Only use peril figures available after the data mart comes online.
  if (limits)
    for (const [k, h] of l.perils.entries()) {
      const m = x.modules[k];
      if (
        h.claims >= 25 &&
        h.average !== null &&
        h.cost > l.book.earned * 0.25
      ) {
        m.limit = Math.max(
          x.excess + 1,
          Math.round(clamp(2 * h.average, m.limit * 0.4, m.limit)),
        );
      }
    }
  const history = trend(l);
  const observed =
    l.book.claims >= 40
      ? clamp(((l.book.loss ?? 0.62) - 0.62) * 0.2, -0.04, 0.08)
      : 0;
  x.base = Math.round(l.market * (1.07 + history * 0.12 + observed));
  x.regions = l.provinces.map((p) => {
    const local = avg(
      p.rates.map((h, k) =>
        clamp(h.recent / Math.max(0.01, l.national[k].recent) - 1, -0.5, 0.5),
      ),
    );
    const book =
      p.claims >= 25
        ? clamp(((p.loss ?? 0) - (l.book.loss ?? 0)) * 0.15, -0.05, 0.1)
        : 0;
    return 1 + Math.round(20 * clamp(0.3 * local + book, -0.1, 0.2)) / 20;
  });
  return x;
}
function shortlist(data: Research, size: number) {
  // Prefer a high market price relative to the preset and easing risks.
  const score = (r: Line) =>
    r.market / defaults["rate" + r.line] - trend(r) * 0.5;
  return [...data.lines]
    .sort((a, b) => score(b) - score(a))
    .slice(0, size)
    .map((l) => l.line);
}
function play(
  seed: number,
  selection: number[] | number,
  research: boolean,
  focus: number,
  limits: boolean,
) {
  const g = create(seed, { ...defaults, years, specialistReach: focus });
  act(g, { kind: "office", city: 3 });
  let lines = typeof selection === "number" ? [] : selection;
  const budget = maintenanceSetting(g);
  act(g, { kind: "rule", key: "training", value: budget });
  const teams = [1, 3, 8] as const;
  const minSkill = [5, 5, 5];
  let training = 0,
    handlers = 1,
    claimTarget = 1;
  const rates = [];
  while (!g.ending && g.day < years * 365) {
    if (g.day % 30 === 0 || g.day % 365 === 0) {
      // Staffing can use the overdue count on the claims desk. It never
      // enters the research projection or the underwriting choices.
      claimTarget = handlers + Math.min(4, Math.ceil(overdueClaims(g) / 30));
    }
    // Hire replacements on the next day after a departure. No staff
    // outside Claims, Actuarial / data analyst and Product & ICT.
    for (const [index, team] of teams.entries()) {
      const target = team === 1 ? claimTarget : 1;
      const delta = target - g.teams[team].count;
      if (delta) act(g, { kind: "staff", team, delta });
      minSkill[index] = Math.min(minSkill[index], g.teams[team].skill);
      training += (trainingRate(g, team) * g.teams[team].count) / 365;
    }
    if (g.day === 0)
      act(g, { kind: "backlog", projects: ["mart", "rules", "mfa"] });
    const unlocked = research && !preset && researchRegions(g);
    if (g.day % 365 === 0) {
      const data = productResearch(g);
      if (typeof selection === "number" && g.day === 0)
        lines = shortlist(data, selection);
      handlers = Math.max(
        1,
        Math.ceil(data.lines.reduce((a, l) => a + l.book.claims, 0) / 450),
      );
      rates.push(
        lines.map((line) => {
          const x = tariff(data.lines[line], research, limits);
          if (!unlocked) delete x.regions;
          act(g, { kind: "product", line, value: x });
          if (g.products[line]?.base !== x.base) throw Error("Invalid price");
          return [line, x.base, x.regions, x.modules.map((m) => m.limit)];
        }),
      );
    }
    for (const c of [...g.cards])
      act(g, { kind: "respond", id: c.id, choice: 0 });
    tick(g);
  }
  if (g.teams.some((team, i) => team.count > 0 && !teams.some((k) => k === i)))
    throw Error("Unexpected department");
  if (minSkill.some((skill, i) => skill < (i === 1 ? 4.99 : 2.99)))
    throw Error("Training below maintenance");
  const t = totals(g);
  const spending = [...g.lineHistory.map((y) => y.items), g.y.items];
  const sum = (re: RegExp) =>
    Math.round(
      spending
        .flatMap((s) => Object.entries(s ?? {}))
        .reduce((acc, [k, v]) => acc + (re.test(k) ? v : 0), 0),
    );
  const finished =
    g.period === years &&
    ["The quiet survivor", "The trusted giant", "The ruthless empire"].includes(
      g.ending,
    );
  return {
    seed,
    selection,
    lines,
    focus,
    budget,
    training: Math.round(training),
    minSkill,
    research,
    limits,
    finished,
    days: g.day,
    ending: g.ending,
    ...t,
    policies: g.policies,
    payroll: sum(/^salary/),
    premises: sum(/^(rent|overhead)$/),
    followUp: sum(/^followUp$/),
    brokers: sum(/^brokers$/),
    breaches: sum(/^breaches$/),
    last: g.reports.at(-1)?.profit ?? 0,
    rates,
  };
}
const rows: ReturnType<typeof play>[] = [];
const folder =
  "reports/trained-specialists-" +
  n +
  "x" +
  years +
  (validation ? "-validation" : sweep ? "-sweep" : preset ? "-preset" : "");
mkdirSync(folder, { recursive: true });
const summary = [];
const strategies = preset
  ? [{ research: false, focus: 1, limits: false }]
  : sweep
    ? [{ research: true, focus: 1, limits: true }]
    : [
        { research: true, focus: 0, limits: true },
        { research: true, focus: 1, limits: true },
        { research: false, focus: 1, limits: false },
        ...(validation ? [] : [{ research: true, focus: 1, limits: false }]),
      ];
for (const selection of sweep
  ? [...world.lines.map((_, i) => [i]), [2, 3], [5, 6], [6, 7], [0, 2, 3, 5]]
  : [1, 2]) {
  for (const { research, focus, limits } of strategies) {
    // The preset arm rotates openings independently of the simulated
    // market. Only the common hiring policy responds to claim counts.
    const data = seeds.map((seed, i) => {
      const lineup =
        preset && typeof selection === "number"
          ? Array.from(
              { length: selection },
              (_, j) =>
                (i +
                  j *
                    (1 +
                      (Math.floor(i / world.lines.length) %
                        (world.lines.length - 1)))) %
                world.lines.length,
            )
          : selection;
      return play(seed, lineup, research, focus, limits);
    });
    rows.push(...data);
    const mean = (get: (r: (typeof data)[number]) => number) =>
      Math.round(avg(data.map(get)) / 1000);
    const result = {
      line:
        typeof selection === "number"
          ? "pick " + selection
          : selection.join("+"),
      research,
      focus,
      limits,
      ok: data.filter((d) => d.finished && d.profit > 0).length,
      alive: data.filter((d) => d.finished).length,
      year: data.filter((d) => d.finished && d.last > 0).length,
      profit: mean((d) => d.profit),
      gross: mean((d) => d.premium - d.claims),
      premium: mean((d) => d.premium),
      payroll: mean((d) => d.payroll),
      training: mean((d) => d.training),
      premises: mean((d) => d.premises),
      costs: mean((d) => d.costs),
      late: mean((d) => d.followUp),
      policies: Math.round(avg(data.map((d) => d.policies))),
    };
    summary.push(result);
    console.log(Object.values(result).join(" "));
    writeFileSync(folder + "/summary.json", JSON.stringify(summary, null, 2));
    writeFileSync(folder + "/runs.json", JSON.stringify(rows));
  }
}
