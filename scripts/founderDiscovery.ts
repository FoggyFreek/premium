// node --import tsx scripts/founderDiscovery.ts
import { readFileSync } from "node:fs";
import { act } from "../src/engine/actions";
import { blank, monthOf, timeline } from "../src/engine/analytics";
import { rankedSeed, startCompany } from "../src/engine/campaign";
import {
  balance,
  capital,
  create,
  required,
  type Game,
} from "../src/engine/model";
import { lineResults } from "../src/engine/performance";
import { tick } from "../src/engine/tick";
import {
  projectAdvice,
  regionalAdvice,
  studyLeads,
} from "../src/engine/analystAdvice";
import { measures } from "../src/engine/risk";
import { ictTeam, projects } from "../src/engine/systems";
import { bot, developmentBatch } from "./strategy";
import { researchRegions } from "./research";

// Match the earlier active trial. Give a six-month e-bike theft study
// priority every 90 days from day 365, subject to normal access and capacity.
function investigate(g: Game) {
  if (g.day < 365 || (g.day - 365) % 90 || g.unlocked.includes("bike-lock"))
    return;
  const to = monthOf(g.day);
  act(g, {
    kind: "study",
    focus: { ...blank(2), segment: 1, peril: 0 },
    metric: "loss",
    from: to - 5,
    to,
  });
}

function protect(g: Game) {
  const bike = g.products[2];
  if (!bike || !g.unlocked.includes("bike-lock")) return;
  const measures = bike.measures ?? [];
  const add = ["bike-frame", "bike-lock"].filter(
    (id) => g.unlocked.includes(id) && !measures.includes(id),
  );
  if (add.length)
    act(g, {
      kind: "product",
      line: 2,
      value: { ...bike, measures: [...measures, ...add] },
    });
}

// Separate optional sensitivity check. Keep the standard balanced bot intact.
// Every quarter review the desk's regional price targets. In the full trial,
// also investigate one fresh lead and prioritise an affordable specialist
// project before filling the usual development backlog.
function reviewAdvice(g: Game, full: boolean) {
  if (g.day > 0 && g.day % 90 === 0) {
    if (researchRegions(g))
      for (const { line, area, target } of regionalAdvice(g))
        act(g, { kind: "region", line, area, value: target });
    if (full) {
      const lead = studyLeads(g, timeline(g).slice(-12), -1).find(
        ({ focus }) =>
          !g.studies.some(
            (s) =>
              g.day - s.day < 180 &&
              s.focus.line === focus.line &&
              s.focus.peril === focus.peril,
          ),
      );
      if (lead)
        act(g, {
          kind: "study",
          focus: lead.focus,
          metric: lead.metric,
          from: Math.max(0, g.month.m - 11),
          to: g.month.m,
        });
    }
  }
  if (!full || g.day % 14 || !g.teams[ictTeam].count) return;
  if (!g.rd.active && !g.rd.backlog.length) {
    const wanted = projectAdvice(g)
      .filter((a) => a.project.insights)
      .map((a) => a.project.id);
    const projects = developmentBatch(
      g,
      wanted,
      (capital(g) - required(g) * 1.2) * 0.07,
    );
    if (projects.length) act(g, { kind: "backlog", projects });
  }
  for (const m of measures) {
    const product = g.products[m.line];
    if (
      m.project &&
      product &&
      g.unlocked.includes(m.id) &&
      !product.measures?.includes(m.id)
    )
      act(g, {
        kind: "product",
        line: m.line,
        value: { ...product, measures: [...(product.measures ?? []), m.id] },
      });
  }
}

if (process.env.NO_MEASURES)
  throw Error("Unset NO_MEASURES for this comparison.");
const reference = process.argv.indexOf("--reference");
const seeds: number[] =
  reference < 0
    ? [rankedSeed(3)]
    : JSON.parse(readFileSync(process.argv[reference + 1], "utf8")).map(
        (r: { seed: number }) => r.seed,
      );
const guided = process.argv.includes("--advice");
for (const seed of seeds)
  for (const name of guided
    ? ["Regional advice", "Full advice"]
    : ["No research", "Balanced", "Active discovery"]) {
    const g =
      reference >= 0
        ? create(seed)
        : startCompany({ mode: "ranked", years: 3, name }, seed, name);
    const active = name === "Active discovery";
    const studies = new Set<number>();
    while (!g.ending && g.day < 1825) {
      if (active) investigate(g);
      if (guided) reviewAdvice(g, name === "Full advice");
      bot(g, "balanced", { skipStudies: name === "No research" });
      if (active) protect(g);
      for (const study of g.studies) studies.add(study.id);
      tick(g);
    }
    const total = (key: "premium" | "claims" | "costs") =>
      g.reports.reduce((n, r) => n + r[key], 0);
    const premium = total("premium"),
      claims = total("claims"),
      expenses = total("costs");
    const percent = (n: number) => +((100 * n) / premium).toFixed(2);
    console.log(
      JSON.stringify({
        version: balance.version,
        seed,
        name,
        days: g.day,
        ending: g.ending,
        profitY5: g.reports[4]?.profit,
        studies: studies.size,
        ...(guided && {
          regions: g.products.map((x) => x?.regions),
          specialists: projects
            .filter((p) => p.insights && g.rd.done[p.id] !== undefined)
            .map((p) => p.id),
        }),
        fees: g.lineHistory.reduce((n, y) => n + (y.items?.studies ?? 0), 0),
        discoveries: g.insights,
        unlocked: g.unlocked.length,
        adopted: g.measureLog.map((m) => [m.day, m.id]),
        earned: Math.round(premium),
        incurred: Math.round(claims),
        expenses: Math.round(expenses),
        bikeClaims: Math.round(
          g.lineHistory.reduce((n, y) => n + lineResults(g, y)[2].incurred, 0),
        ),
        lossRatio: percent(claims),
        combined: percent(claims + expenses),
        yearFive: g.reports[4]?.combined?.toFixed(2),
        underwriting: Math.round(premium - claims - expenses),
      }),
    );
  }
