// node --import tsx scripts/soloFounder.ts [--managed | --direct]
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  challenges,
  startCompany,
  result,
  rankedSeed,
} from "../src/engine/campaign";
import { act, partnerAnalysisBlock } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import {
  type Game,
  type Action,
  type Product,
  world,
  clamp,
  snapRegion,
  overdueClaims,
} from "../src/engine/model";
import { replay, type Playtest } from "../src/engine/replay";
import { schedule } from "../src/engine/coverage";
import { opportunity, readyRequests } from "../src/engine/underwriting";
import { productResearch } from "../src/engine/productResearch";
import {
  blank,
  focusVec,
  period,
  studyMetrics,
  test,
  timeline,
  runningStudies,
  monthOf,
  type Focus,
  type StudyMetric,
} from "../src/engine/analytics";
import {
  available,
  dataDown,
  efficiency,
  employeeCapacity,
  focusReady,
  ictTeam,
  projectById,
  studySlots,
  hasFeature,
} from "../src/engine/systems";
import { introLine } from "../src/engine/growth";
import {
  measureById,
  lineMeasures,
  segments,
  perils,
  covers,
} from "../src/engine/risk";
import { defaultPlan, quotePlan } from "../src/engine/prevention";
import { initiatives } from "../src/engine/initiatives";

import { active, canAdjust, resolve } from "../src/engine/partners";
import { renewalOptions } from "../src/engine/partnerDeals";
import {
  administration,
  legalDemand,
  annualUnits,
  legalFee,
  legalModes,
  type LegalMode,
} from "../src/engine/legal";
import { annualSalary } from "../src/engine/markets";
import { juristTeam } from "../src/engine/systems";
import { claimsWork } from "../src/engine/stp";
import { supportCapacity } from "../src/engine/hr";

type Send = (a: Action) => void;

// Use the launch screen's published series before the first sale. Blend in
// reported losses only once the portfolio has enough experience.
export function review(g: Game, line: number) {
  const research = productResearch(g),
    r = research.lines[line],
    standard = schedule(g.p, line);
  const prior = g.products[line] ?? standard;
  const regions = r.provinces.map((p) => {
    const risk =
      p.rates.reduce(
        (n, v, i) =>
          n +
          (v.recent / Math.max(0.0001, r.national[i].recent) - 1) +
          (v.change ?? 0) / 200,
        0,
      ) / p.rates.length;
    const experience =
      p.claims >= 12 && p.loss !== null ? p.loss - (r.book.loss ?? 0.65) : 0;
    return snapRegion(1 + clamp(risk * 0.35 + experience * 0.3, -0.2, 0.3));
  });
  const loss = r.book.loss ?? 0.65;
  const trend =
    r.national.reduce((n, v) => n + (v.change ?? 0), 0) / r.national.length;
  const target =
    r.market * clamp(1 + trend / 500 + (loss - 0.65) * 0.25, 0.9, 1.2);
  const choices = [];
  for (const cover of [0.8, 0.9, 1]) {
    const modules = standard.modules!.map((m, i) => {
      const p = r.perils[i],
        high =
          hasFeature(g, "mart") && p.claims >= 8 && p.cost > r.book.cost * 0.45;
      const scale =
        (high ? 0.8 : 1) * (cover === 0.8 ? 0.8 : cover === 0.9 ? 0.95 : 1);
      return {
        ...m,
        limit: Math.max(
          standard.excess + 1,
          Math.round((m.limit * scale) / 10) * 10,
        ),
      };
    });
    const excess = Math.round(
      standard.excess * (cover === 1 ? 0.75 : cover === 0.9 ? 1 : 1.25),
    );
    for (const factor of [0.9, 1, 1.1, 1.2]) {
      const value: Product = {
        ...prior,
        base: Math.round(target * factor),
        cover,
        regions,
        modules,
        excess,
      };
      const q = opportunity(g, line, value);
      choices.push({
        value,
        contribution: q.contribution,
        expected: q.expectedPolicies,
      });
    }
  }
  const best = choices.sort((a, b) => b.contribution - a.contribution)[0];
  return {
    day: g.day,
    through: research.through,
    market: r.market,
    loss: r.book.loss,
    trend,
    regions,
    choices,
    value: best.value,
  };
}

function investigate(g: Game, line: number, send: Send) {
  if (dataDown(g) || runningStudies(g).length >= studySlots(g)) return;
  const to = monthOf(g.day);
  if (introLine(g) === line) {
    send({
      kind: "study",
      intro: true,
      focus: blank(line),
      metric: "frequency",
      from: Math.max(0, to - 5),
      to,
    });
    return;
  }
  const outstanding = lineMeasures(line).filter(
    (m) => !m.project && !g.unlocked.includes(m.id),
  );
  if (!outstanding.length) return;
  const months = timeline(g).slice(-12);
  const leads: {
    focus: Focus;
    metric: StudyMetric;
    from: number;
    score: number;
  }[] = [];
  const root = blank(line);
  const focuses = [
    root,
    ...perils[line].map((_, peril) => ({ ...root, peril })),
  ];
  if (hasFeature(g, "mart"))
    segments[line].forEach((_, segment) => {
      focuses.push(
        { ...root, segment },
        ...perils[line].map((_, peril) => ({ ...root, segment, peril })),
      );
    });
  for (const focus of focuses) {
    const relevant = outstanding.filter(
      (m) =>
        (focus.segment < 0 || covers(m, line, focus.segment)) &&
        (focus.peril < 0 || m.peril === perils[line][focus.peril] || m.exclude),
    );
    if (!relevant.length) continue;
    for (const length of [3, 6, 12]) {
      const window = months.slice(-length);
      const v = period(window, (m) => focusVec(m, focus));
      for (const { id: metric } of studyMetrics) {
        const signal = test(v, metric);
        if (!signal?.significant) continue;
        const specific = relevant.some((m) =>
          m.exclude
            ? focus.segment >= 0
            : m.peril
              ? focus.peril >= 0
              : focus.segment < 0 && focus.peril < 0,
        );
        leads.push({
          focus,
          metric,
          from: window[0].m,
          score: signal.z + (specific ? 5 : 0),
        });
      }
    }
  }
  for (const s of g.studies) {
    const focus = s.result?.next;
    if (focus && s.to >= to - 1 && focusReady(g, focus))
      leads.push({
        focus,
        metric: s.metric,
        from: Math.max(s.from, to - 11),
        score: 20,
      });
  }
  for (const { focus, metric, from } of leads.sort(
    (a, b) => b.score - a.score,
  )) {
    if (
      g.studies.some(
        (s) =>
          s.metric === metric &&
          s.to === to &&
          s.from === from &&
          JSON.stringify(focus) === JSON.stringify(s.focus),
      )
    )
      continue;
    send({ kind: "study", focus, metric, from, to });
    return;
  }
}

function campaign(g: Game, line: number, send: Send) {
  const plans = initiatives
    .filter(
      (x) => x.targets[line] && !x.weather && !x.unit && (x.freq || x.sev),
    )
    .map((x) => {
      const plan = { ...defaultPlan(g, x.id), line, budget: 0, weeks: 8 };
      const q = quotePlan(g, plan);
      return { plan, q, score: q.saved - q.total };
    })
    .filter((p) => !p.q.error)
    .sort((a, b) => b.score - a.score);
  if (plans.length) send({ kind: "prevent", plan: plans[0].plan });
}

export function managePartner(g: Game, line: number, send: Send) {
  g.offers.forEach((o, id) => {
    if (o.line !== line || g.day < o.arrives) return;
    if (
      o.state === "pending" &&
      (o.estimate || g.day >= o.arrives + g.p.offerValid - 2)
    ) {
      send({
        kind: "accept",
        id,
        services: resolve(world.partners[id], { accept: true, claims: true }),
      });
      return;
    }
    if (active(g, id)) {
      if (o.deal.renewal)
        send({
          kind: "renewPartner",
          id,
          measures: renewalOptions(g, id).map((m) => m.id),
        });
      if (canAdjust(g, id)) {
        const ratio = o.reviews.at(-1)!.combined;
        send({
          kind: "adjustPartner",
          id,
          plan: ratio > 95 ? "repair" : ratio < 75 ? "expand" : "standard",
        });
        return;
      }
    }
    if (!partnerAnalysisBlock(g, id))
      send({ kind: o.state === "pending" ? "analyse" : "reviewPartner", id });
  });
}

function serviceTeam(
  g: Game,
  line: number,
  send: Send,
  staff: (team: number, count: number) => void,
) {
  const overdue = g.queue.some((q) => !q.legal && g.day - q.day > g.p.late);
  const short = g.rep < g.p.reputation || overdue;
  const admin = administration(g);
  if (g.rules.legal) {
    const demand = legalDemand(g);
    const team = g.teams[juristTeam];
    const capacity =
      annualUnits * Math.max(0.2, 1 + g.p.productivity * (team.skill - 3));
    const waiting = g.queue.reduce((sum, q) => sum + (q.legal?.units ?? 0), 0);
    // Size for actual availability and clear outstanding work within a month.
    const needed =
      g.rules.legal === 2
        ? Math.max(
            1,
            Math.ceil(
              (demand + (waiting * 365) / 30) /
                (capacity * 0.8 * (1 - team.sick)),
            ),
          )
        : Math.max(
            0,
            Math.ceil(
              (demand - annualSalary(g, juristTeam) / legalFee) / capacity,
            ),
          );
    staff(juristTeam, g.day % 28 === 0 ? needed : Math.max(needed, team.count));
  }
  const work = claimsWork(g);
  const handlers = Math.ceil(
    work.load / (Math.max(0.65, employeeCapacity(g, 1)) * (short ? 0.6 : 0.75)),
  );
  // Leave a margin for shocks. Reduce only at monthly reviews to avoid weekly turnover.
  const headcount = Math.max(1, handlers, overdue ? g.teams[1].count + 1 : 0);
  staff(
    1,
    g.day % 28 === 0 ? headcount : Math.max(headcount, g.teams[1].count),
  );
  staff(
    4,
    Math.max(
      1,
      Math.ceil(admin.service / (supportCapacity * (short ? 0.65 : 0.8))),
    ),
  );
  staff(
    0,
    Math.max(1, Math.ceil(admin.underwriting / (supportCapacity * 0.85))),
  );
  staff(2, 1);
  staff(3, Math.max(1, Math.ceil((g.policies / g.p.claimCapacity) * 0.45)));
  const plan = [
    "mart",
    "tickets",
    "stp",
    "batch",
    "mfa",
    "rules",
    "claimsapp",
    "databank",
    "duplicate",
    "coverage",
    "sanctions",
    "instant",
    "workplace",
  ];
  if (lineMeasures(line).some((m) => m.project))
    plan.splice(4, 0, "segments", "providers");
  const next = plan.find((id) => available(g, projectById(id)!));
  staff(ictTeam, next || g.rd.active || g.rd.backlog.length ? 2 : 0);
  if (next && !g.rd.active && !g.rd.backlog.length)
    send({ kind: "backlog", projects: [next] });
}
export type Strategy = "solo" | "managed" | "direct";
export function founder(
  line: number,
  strategy: Strategy = "solo",
  seed: number = rankedSeed(3),
  legal: LegalMode = "Outsourced",
  verify = true,
) {
  const managed = strategy !== "solo";
  const g = startCompany(
    { mode: "ranked", years: 3, name: world.lines[line] },
    seed,
    strategy + "-" + line,
  );
  const studies: Game["studies"] = [];
  const logs: Playtest["logs"] = [];
  const send: Send = (action) => {
    logs.push({
      day: g.day,
      kind: "decision",
      action: structuredClone(action),
    });
    const count = g.studies.length;
    act(g, action);
    if (g.studies.length > count) studies.push(g.studies.at(-1)!);
  };
  const staff = (team: number, count: number) => {
    const delta = count - g.teams[team].count;
    if (delta) send({ kind: "staff", team, delta });
  };
  const reviews: ReturnType<typeof review>[] = [];
  const catalogue = lineMeasures(line);
  let peak = 0,
    days = 0;
  send({ kind: "office", city: 3 });
  if (legal !== "Outsourced")
    send({ kind: "rule", key: "legal", value: legalModes.indexOf(legal) });
  let minRep = g.rep,
    below = 0,
    overdueDays = 0;
  const annualRep: number[] = [];
  while (!g.ending) {
    for (const c of [...g.cards])
      send({ kind: "respond", id: c.id, choice: 0 });
    if (g.day % 7 === 0) {
      if (managed) serviceTeam(g, line, send, staff);
      else {
        staff(3, 1);
        const projects = [
          "mart",
          ...(catalogue.some((m) => m.project)
            ? ["segments", "providers"]
            : []),
        ];
        const next = projects.find((id) => available(g, projectById(id)!));
        staff(ictTeam, next || g.rd.active || g.rd.backlog.length ? 1 : 0);
        if (next && !g.rd.active && !g.rd.backlog.length)
          send({ kind: "backlog", projects: [next] });
        const capacity = g.p.capacity * Math.max(0.8, efficiency(g, 1));
        staff(
          1,
          Math.max(
            1,
            Math.ceil(
              (g.exposure * 1.3) / (365 * capacity) +
                Math.max(0, g.queue.length - 2 * capacity) / 100,
            ),
          ),
        );
      }
    }
    if (strategy === "managed") managePartner(g, line, send);
    const measures = catalogue
      .filter((m) => g.unlocked.includes(m.id))
      .map((m) => m.id);
    const x = g.products[line];
    if (x && measures.some((id) => !x.measures?.includes(id)))
      send({ kind: "product", line, value: { ...x, measures } });
    if (!x || (g.day % 91 === 0 && g.day < 1800 && !dataDown(g))) {
      const decision = review(g, line);
      reviews.push(decision);
      send({ kind: "product", line, value: decision.value });
      assert.deepEqual(g.products[line]?.modules, decision.value.modules);
    }
    for (const id of measures)
      assert.ok(g.products[line]?.measures?.includes(id));
    for (const q of readyRequests(g))
      send({ kind: "decide", id: q.id, accept: true, condition: true });
    if (g.day % 7 === 0 || introLine(g) === line) investigate(g, line, send);
    if (g.day % 182 === 0 && g.day + 56 <= g.p.years * 365)
      campaign(g, line, send);
    const headcount = g.teams.reduce((s, t) => s + t.count, 0);
    peak = Math.max(peak, headcount);
    days += headcount;
    tick(g);
    minRep = Math.min(minRep, g.rep);
    if (g.rep < g.p.reputation) below++;
    if (overdueClaims(g)) overdueDays++;
    if (g.day % 365 === 0) annualRep.push(g.rep);
  }
  const playtest: Playtest = {
    seed: g.seed,
    campaign: g.campaign,
    initial: g.initial,
    logs,
    day: g.day,
  };
  const final = result(g);
  if (verify) assert.deepEqual(result(replay(playtest)), final);
  return {
    line,
    final,
    peak,
    legal: g.legal,
    pendingLegal: g.queue.filter((q) => q.legal).length,
    annual: g.reports,
    charges: [...g.lineHistory.map((y) => y.items), g.y.items].reduce<
      Record<string, number>
    >((acc, items) => {
      for (const [k, v] of Object.entries(items ?? {}))
        acc[k] = (acc[k] ?? 0) + v;
      return acc;
    }, {}),
    average: days / g.day,
    strategy,
    minRep,
    below,
    annualRep,
    overdueDays,
    partners: world.partners.flatMap((p, id) =>
      p.line === line
        ? [
            {
              name: p.name,
              migration: p.migration,
              signed: g.offers[id].signed,
              reviews: g.offers[id].reviews.length,
              state: g.offers[id].state,
            },
          ]
        : [],
    ),
    reviews,
    studies,
    projects: g.rd.done,
    campaigns: g.prevention.map(({ key, start, spent, launched }) => ({
      key,
      start,
      spent,
      launched,
    })),
    applied: g.measureLog,
    locked: catalogue
      .filter((m) => !g.products[line]?.measures?.includes(m.id))
      .map((m) => m.id),
    playtest,
  };
}

type Run = ReturnType<typeof founder>;
export function writeResults(dir: string, runs: Run[]) {
  const board = challenges.find((c) => c.years === 3)!;
  const strategy = runs[0].strategy;
  const team =
    strategy === "solo"
      ? "Each company starts with an analyst, a claims handler and a developer. The developer leaves when there is no available research project."
      : "Weekly staffing covers underwriting, claims, fraud, analysis and customer service. Two developers work on the data mart and efficiency projects. Claims and service targets tighten below opening reputation or with overdue claims. " +
        (strategy === "managed"
          ? "Only matching partner offers are accepted."
          : "The control runs accept no partners.");
  const md = [
    "# The Founder · Single-product trials",
    "",
    "Seed " +
      board.seed +
      " · v" +
      runs[0].final.version +
      " · Saltmere · three years · no trades. " +
      team +
      " Claims staffing follows workload. The bot compares 12 offers before launch and at quarterly reviews when the data room is available. It schedules an eight-week campaign every 182 days and adopts all unlocked measures, including exclusions.",
    "",
    "A hit requires premiums every year, positive underwriting profit and at least " +
      board.minPolicies.toLocaleString("en-US") +
      " active policies at finish, or at least 501 with underwriting profit above €750,000. All runs were replayed locally.",
    "",
    "|Product|Net €|Hit|Policies|Mean staff|Peak|Reputation|Reviews|Studies completed|Campaigns launched|Measures|",
    "|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|",
  ];
  const csv = [
    "product,day,market,base,cover_pct,excess,limit_1,limit_2,limit_3,Aurel,Brennick,Highfold,Saltmere,measures",
  ];
  for (const r of runs) {
    const f = r.final;
    assert.equal(f.investments, 0);
    assert.equal(f.seed, board.seed);
    assert.ok(
      r.playtest.logs.every(
        ({ action: a }) =>
          a?.kind !== "trade" &&
          a?.kind !== "short" &&
          (a?.kind !== "product" || a.line === r.line) &&
          (a?.kind !== "prevent" || a.plan.line === r.line),
      ),
    );
    md.push(
      "|" +
        [
          f.name,
          f.profit.toFixed(2),
          f.eligible ? "Yes" : f.reason,
          f.policies,
          r.average.toFixed(2),
          r.peak,
          f.rep.toFixed(1),
          r.reviews.length,
          r.studies.filter((s) => s.done).length,
          r.campaigns.filter((c) => c.launched).length,
          r.applied.length + "/" + lineMeasures(r.line).length,
        ].join("|") +
        "|",
    );
    for (const d of r.reviews) {
      const x = d.value;
      csv.push(
        [
          f.name,
          d.day,
          d.market.toFixed(2),
          x.base,
          Math.round(x.cover * 100),
          x.excess,
          ...x.modules!.map((m) => m.limit),
          ...d.regions,
          x.measures?.join(" "),
        ].join(","),
      );
    }
  }
  for (const r of runs) {
    const name = (id: string) => measureById.get(id)!.name;
    md.push(
      "",
      "## " + r.final.name,
      "",
      "Year-end reputation — " +
        r.annualRep.map((v) => v.toFixed(1)).join(", ") +
        ". Minimum " +
        r.minRep.toFixed(1) +
        ". Days below opening reputation " +
        r.below +
        ". Days with overdue claims " +
        r.overdueDays +
        ".",
      "",
      "Delivered projects — " +
        (Object.keys(r.projects)
          .map((id) => projectById(id)?.name ?? id)
          .join(", ") || "None") +
        ".",
      "",
      ...(strategy === "managed"
        ? [
            r.partners
              .map(
                (p) =>
                  p.name +
                  " · " +
                  (p.migration ? "portfolio transfer" : "renewable agreement") +
                  " · acceptance days " +
                  r.playtest.logs
                    .filter((l) => l.action?.kind === "accept")
                    .map((l) => l.day)
                    .join(", ") +
                  " · " +
                  p.reviews +
                  " reviews",
              )
              .join(", ") || "No matching partner.",
            "",
          ]
        : []),
      "Applied by day — " +
        r.applied.map((m) => m.day + " " + name(m.id)).join(", ") +
        ".",
      "",
      "Still locked — " + (r.locked.map(name).join(", ") || "None") + ".",
      "",
      "Campaigns — " +
        [
          ...new Set(
            r.campaigns
              .filter((c) => c.launched)
              .map((c) => initiatives.find((x) => x.id === c.key)!.name),
          ),
        ].join(", ") +
        ". Total spend €" +
        Math.round(r.campaigns.reduce((n, c) => n + c.spent, 0)) +
        ".",
      "",
      "[Decisions, financial results and replay log](" + r.line + ".json)",
    );
  }
  writeFileSync(dir + "/report.md", md.join("\n") + "\n");
  writeFileSync(dir + "/reviews.csv", csv.join("\n") + "\n");
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const strategy = process.argv.includes("--managed")
    ? "managed"
    : process.argv.includes("--direct")
      ? "direct"
      : "solo";
  const dir = "reports/" + strategy + "-founder";
  mkdirSync(dir, { recursive: true });
  const runs: Run[] = [];
  for (const line of world.lines.keys()) {
    const r = founder(line, strategy);
    runs.push(r);
    writeFileSync(dir + "/" + line + ".json", JSON.stringify(r));
    console.log(
      r.final.name,
      r.final.day,
      r.final.profit,
      r.final.eligible,
      r.studies.length,
      r.applied.length,
      r.campaigns.length,
      r.average,
    );
  }
  writeResults(dir, runs);
}
