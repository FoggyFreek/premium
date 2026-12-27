import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {
  create,
  defaults,
  standard,
  clamp,
  capital,
  ratio,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { researchRegions } from "./research";
import { tick } from "../src/engine/tick";
import { totals } from "../src/engine/campaign";
import { productResearch, type Research } from "../src/engine/productResearch";
import { schedule, catalogue, moduleOf } from "../src/engine/coverage";

const strategies = [
  "Unlimited",
  "Included",
  "Regional",
  "History",
  "Experience",
  "Modules",
  "Broad history",
  "Diversified",
  "Riders",
  "Tailored",
] as const;
type Style = (typeof strategies)[number];
const years = Number(process.argv[3] ?? 5);
const n = Number(process.argv[2] ?? 20);
const seeds = Array.from(
  { length: n },
  (_, i) =>
    [3698163126, 537, 42, 2025][i] ?? Math.imul(i + 1, 0x9e3779b9) >>> 0,
);
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const trend = (r: Research["lines"][number]) =>
  mean(
    r.national.slice(0, 2).map((h) => clamp((h.change ?? 0) / 100, -0.5, 0.5)),
  );
// Product policy is a pure function of the published dashboard and previous
// selection. No Game, seed, projections, hidden risk weights or outcome data.
function decide(research: Research, style: Style, previous: number[]) {
  const regional = style !== "Unlimited" && style !== "Included";
  const adaptive =
    style === "Experience" ||
    style === "Modules" ||
    style === "Diversified" ||
    style === "Riders" ||
    style === "Tailored";
  const lines = previous.length
    ? previous
    : regional && style !== "Regional"
      ? [...research.lines]
          .sort((a, b) => trend(a) - trend(b))
          .slice(
            0,
            style === "Broad history" ||
              style === "Diversified" ||
              style === "Tailored" ||
              style === "Riders"
              ? 7
              : 4,
          )
          .map((r) => r.line)
      : [0, 2, 3, 5];
  return lines.map((line) => {
    const r = research.lines[line],
      x = schedule(defaults, line);
    const credible = r.book.claims >= 40;
    const adjust =
      adaptive && credible
        ? clamp(((r.book.loss ?? 0) - 0.66) * 0.4, -0.1, 0.22)
        : 0;
    x.base = Math.round(
      x.base *
        (1.13 +
          adjust +
          (regional && style !== "Regional" ? trend(r) * 0.16 : 0)),
    );
    if (regional)
      x.regions = r.provinces.map((p) => {
        const local = mean(
          p.rates
            .slice(0, 2)
            .map(
              (v, i) => v.recent / Math.max(0.001, r.national[i].recent) - 1,
            ),
        );
        const experience =
          adaptive && p.claims >= 25
            ? ((p.loss ?? 0) - (r.book.loss ?? 0)) * 0.25
            : 0;
        return (
          1 +
          Math.round(20 * clamp(0.35 * local + experience, -0.15, 0.25)) / 20
        );
      });
    if (style === "Modules") {
      const secondary = r.perils
        .map((v, k) => ({ k, cost: v.cost }))
        .sort((a, b) => b.cost - a.cost);
      const index = credible && research.detail ? secondary[1].k : 1;
      const m = x.modules[index];
      m.mode = "optional";
      const observed = r.perils[index];
      if (observed.claims >= 25 && observed.exposure > 0)
        m.price = Math.max(
          1,
          Math.round(
            clamp(
              (1.45 * observed.cost) / observed.exposure,
              m.price * 0.7,
              m.price * 2,
            ),
          ),
        );
      x.base = Math.max(1, Math.round(x.base - 0.65 * m.price));
      const ext = catalogue[line][3];
      if (ext && ext.peril !== index) x.modules.push(moduleOf(ext, "optional"));
    }
    if (style === "Tailored" || style === "Riders") {
      // Use only observable object/peril totals after the warehouse upgrade.
      // Offer a higher limit at a surcharge, retaining all three main perils.
      const extra = catalogue[line][3];
      const history = r.perils[extra.peril];
      if (
        extra &&
        (!research.detail ||
          history.claims < 20 ||
          history.average! < x.modules[extra.peril].limit)
      ) {
        x.modules.push(moduleOf(extra, "optional"));
      }
      if (style === "Tailored" && research.detail)
        for (const [k, h] of r.perils.entries()) {
          const m = x.modules[k];
          if (
            h.claims >= 30 &&
            h.cost > 0.38 * r.book.earned &&
            extra.peril !== k
          )
            m.limit = Math.max(x.excess + 1, Math.round(m.limit * 0.8));
        }
    }
    return {
      line,
      value:
        style === "Unlimited"
          ? { ...standard(defaults, line), base: x.base }
          : x,
    };
  });
}
function run(seed: number, style: Style) {
  const g = create(seed, { ...defaults, years });
  act(g, { kind: "office", city: 3 });
  let lines: number[] = [],
    handlers = 2,
    revision = 0;
  const plan = [];
  while (!g.ending && g.day < 365 * years) {
    if (g.day % 30 === 0 || g.day % 365 === 0) {
      for (const [team, target] of [
        1,
        handlers,
        1,
        1,
        1,
        1,
        0,
        0,
        1,
      ].entries()) {
        const delta = target - g.teams[team].count;
        if (delta) act(g, { kind: "staff", team, delta });
      }
    }
    if (g.day === 0)
      act(g, { kind: "backlog", projects: ["mart", "rules", "mfa"] });
    const unlocked =
      style !== "Unlimited" && style !== "Included" && researchRegions(g);
    if (g.day % 365 === 0) {
      const data = productResearch(g);
      const choices = decide(data, style, lines);
      if (!unlocked) for (const { value } of choices) delete value.regions;
      lines = choices.map((v) => v.line);
      handlers = Math.max(
        2,
        Math.ceil(data.lines.reduce((a, l) => a + l.book.claims, 0) / 900),
      );
      plan.push(
        choices.map(({ line, value }) => ({
          line,
          through: data.through,
          detail: data.detail,
          months: data.months,
          base: value.base,
          regions: value.regions,
          modules: value.modules?.map((m) => [m.id, m.mode, m.price, m.limit]),
        })),
      );
      for (const { line, value } of choices) {
        const was = g.products[line];
        act(g, { kind: "product", line, value });
        if (!g.products[line] || g.products[line] === was)
          throw Error("Invalid trial product " + line);
        if (was && JSON.stringify(was) !== JSON.stringify(g.products[line]))
          revision++;
      }
    }
    // Identical operating protocol. Unattended interviews use the handler's
    // provisional assessment. No decisions based on the concealed answer.
    for (const c of [...g.cards])
      act(g, { kind: "respond", id: c.id, choice: 0 });
    tick(g);
  }
  const t = totals(g);
  // Outcome-only diagnostics, collected once the campaign is over.
  const books = [...g.lineHistory.flatMap((y) => y.lines), ...g.lines];
  const ledger = Object.values(g.coverageTotals ?? {});
  const files = g.interviews ?? [],
    cases = files.filter((c) => c.assessment);
  const audit = {
    solvency: ratio(g),
    eligible: books.reduce((n, r) => n + r.eligible, 0),
    renewals: books.reduce((n, r) => n + r.renewals, 0),
    reports: books.reduce((n, r) => n + r.claims, 0),
    payouts: books.reduce((n, r) => n + r.paid, 0),
    closed: ledger.reduce((n, r) => n + r.reports, 0),
    zero: ledger.reduce((n, r) => n + r.zero, 0),
    capped: ledger.reduce((n, r) => n + r.capped, 0),
    interviews: files.length,
    disputes: cases.length,
    reversals: cases.filter((c) => c.result?.fine).length,
    fines: cases.reduce((n, c) => n + (c.result?.fine ?? 0), 0),
    interviewLines: files.map((c) => c.claim.line),
  };
  for (const r of ledger)
    if (r.eligible - r.share - r.capped - r.excess !== r.due)
      throw Error("Settlement breakdown failed");
  const annual = Object.values(g.moduleRows ?? {}).reduce(
    (n, r) => n + r.annual,
    0,
  );
  if (style !== "Unlimited" && Math.abs(g.annual - annual) > 0.01)
    throw Error("Module premium allocation failed");

  return {
    style,
    seed,
    days: g.day,
    ending: g.ending,
    lines,
    revision,
    policies: g.policies,
    optional: g.book.reduce(
      (n, id) =>
        n +
        (g.contracts[id]?.modules?.some((m) => m.mode === "optional")
          ? g.agents[id].count
          : 0),
      0,
    ),
    premium: t.premium,
    claims: t.claims,
    costs: t.costs,
    combined: t.premium ? ((t.claims + t.costs) / t.premium) * 100 : null,
    profit: t.profit,
    capital: capital(g),
    reputation: g.rep,
    audit,
    plan,
  };
}
const rows: ReturnType<typeof run>[] = [];
const folder = "reports/coverage-trials-" + n + "x" + years;
mkdirSync(folder, { recursive: true });
if (process.argv[4] === "--summarize") {
  rows.push(...JSON.parse(readFileSync(folder + "/runs.json", "utf8")));
  if (
    rows.length !== n * strategies.length ||
    rows.some(
      (r, i) =>
        r.style !== strategies[i % strategies.length] ||
        r.seed !== seeds[Math.floor(i / strategies.length)],
    )
  )
    throw Error("Incomplete or unmatched trial output");
} else
  for (const seed of seeds) {
    for (const strategy of strategies) rows.push(run(seed, strategy));
    writeFileSync(folder + "/runs.json", JSON.stringify(rows));
    console.log(seed, rows.length);
  }
const summary = strategies.map((style) => {
  const a = rows.filter((v) => v.style === style),
    survivors = a.filter(
      (v) =>
        v.days === 365 * years &&
        [
          "The trusted giant",
          "The quiet survivor",
          "The ruthless empire",
        ].includes(v.ending),
    );
  const profits = a.map((v) => v.profit).sort((a, b) => a - b);
  const baseline = rows.filter((v) => v.style === "Included");
  const b = a.map((r, i) => r.profit - baseline[i].profit);
  return {
    style,
    completed: survivors.length,
    runs: n,
    profitable: survivors.filter((v) => v.profit > 0).length,
    meanProfit: Math.round(mean(profits)),
    medianProfit: Math.round(
      (profits[Math.floor(n / 2)] + profits[Math.floor((n - 1) / 2)]) / 2,
    ),
    wins: b.filter((v) => v > 0).length,
    combined: +(
      (100 * mean(a.map((v) => v.costs + v.claims))) /
      mean(a.map((v) => v.premium))
    ).toFixed(2),
    policies: Math.round(mean(a.map((v) => v.policies))),
    withOptions: Math.round(mean(a.map((v) => v.optional))),
    retention: +(
      (100 * mean(a.map((r) => r.audit.renewals))) /
      mean(a.map((r) => r.audit.eligible))
    ).toFixed(1),
    reports: Math.round(mean(a.map((r) => r.audit.reports))),
    interviewsPerYear: +(
      (365 * mean(a.map((r) => r.audit.interviews))) /
      mean(a.map((r) => r.days))
    ).toFixed(2),
    reversals: a.reduce((n, r) => n + r.audit.reversals, 0),
    edits: a.reduce((s, r) => s + r.revision, 0),
  };
});
console.table(summary);
writeFileSync(
  folder + "/summary.json",
  JSON.stringify({ years, seeds, summary }, null, 2),
);
writeFileSync(
  folder + "/runs.csv",
  [
    "style,seed,days,ending,lines,revision,policies,optional,premium,claims,costs,combined,profit,capital,reputation," +
      Object.keys(rows[0].audit).join(","),
    ...rows.map(({ plan, lines, audit, ...v }) =>
      [
        v.style,
        v.seed,
        v.days,
        v.ending,
        lines.join("/"),
        ...Object.values(v).slice(4),
        ...Object.values(audit).map((x) =>
          Array.isArray(x) ? x.join("/") : x,
        ),
      ].join(","),
    ),
  ].join("\n"),
);
