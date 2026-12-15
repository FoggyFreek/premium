import { mkdirSync, writeFileSync } from "node:fs";
import {
  create,
  defaults,
  standard,
  longWaitDays,
  overdueClaims,
  dailyReputationLoss,
  events,
  world,
  type Game,
} from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { research } from "./research";
import {
  efficiency,
  ictTeam,
  available,
  forecast,
  projects,
} from "../src/engine/systems";

// Keep operations identical. Exclude partners and investment returns so profit
// reflects pricing, underwriting, staffing and the costs of running the office.
function operate(g: Game, strategy: string) {
  for (const c of [...g.cards])
    act(g, {
      kind: "respond",
      id: c.id,
      choice: events.cards[c.type].emergency || g.rep < 85 ? 0 : 1,
    });
  if (g.day % 14 === 0) {
    const staff = [
      1,
      Math.max(
        1,
        Math.ceil(
          (g.exposure * 1.85) /
            365 /
            g.p.capacity /
            Math.max(0.8, efficiency(g, 1)) +
            g.queue.length / 100,
        ),
      ),
      1,
      1,
      1,
      1,
      0,
      0,
    ];
    staff[ictTeam] = strategy === "lean" ? 1 : 2;
    if (strategy === "backlog") staff[1] = 1;
    if (strategy === "noFraud") staff[2] = 0;
    if (strategy === "overstaffed") staff[1] += 5;
    staff.forEach((n, team) => {
      const delta = n - g.teams[team].count;
      if (delta) act(g, { kind: "staff", team, delta });
    });
    if (strategy !== "plain") research(g);
  }
  if (!g.rd.plan) {
    const plan: string[] = [];
    for (const id of [
      "rules",
      "mart",
      "mfa",
      "stp",
      "tickets",
      "databank",
      "workplace",
      "segments",
    ]) {
      if (strategy === "noFraud" && ["rules", "databank"].includes(id))
        continue;
      if (
        !available(
          g,
          projects.find((x) => x.id === id)!,
        )
      )
        continue;
      const f = forecast(g, [...plan, id]);
      if (f.valid && f.booking <= 1 && f.price < 120000) plan.push(id);
    }
    act(g, { kind: "roadmap", projects: plan });
  }
}

function run(seed: number, markup: number, mode: string, strategy: string) {
  // The controlled comparison keeps rivals fixed and supplies enough capital
  // for loss-making strategies to reach year five without survivorship bias.
  const g = create(
    seed,
    mode === "live" ? defaults : { ...defaults, reprice: 99999, cash: 30e6 },
  );
  if (mode === "legacy") g.pricingStart = 1826;
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) => {
    const value = standard(g.p, line);
    value.base *= 1 + markup / 100;
    act(g, { kind: "product", line, value });
  });
  let reputationPenalty = 0;
  while (g.day < 1825 && !g.ending) {
    operate(g, strategy);
    tick(g);
    if (g.day >= g.pricingStart)
      reputationPenalty += dailyReputationLoss(overdueClaims(g, longWaitDays));
  }
  const last = g.reports.at(-1)!;
  const lines = g.lineHistory.at(-1)?.lines ?? [];
  const eligible = lines.reduce((n, x) => n + x.eligible, 0);
  return {
    seed,
    strategy,
    markup,
    day: g.day,
    policies: g.policies,
    renewal: eligible
      ? (100 * lines.reduce((n, x) => n + x.renewals, 0)) / eligible
      : 0,
    premium: last.premium,
    profit: last.profit,
    claims: last.claims,
    costs: last.costs,
    complaints: g.complaints,
    reputation: g.rep,
    reputationPenalty,
    queue: g.queue.length,
    measures: g.measureLog.length,
    followUp: g.lineHistory.at(-1)?.items?.followUp ?? 0,
    net:
      last.capital -
      g.initial.cash -
      g.queue.reduce((sum, c) => sum + c.amount, 0),
    ending: g.ending,
  };
}
const mode = process.argv[2] ?? "fixed";
if (!["legacy", "fixed", "live"].includes(mode))
  throw Error("Choose legacy, fixed or live");
const count = Number(process.argv[3] ?? 16);
const rates = process.argv[4]?.split(",").map(Number) ?? [
  0, 5, 10, 13, 15, 18, 20, 23, 25, 30, 35, 40, 45, 50,
];
const strategy = process.argv[5] ?? "plain";
if (
  !["plain", "managed", "lean", "backlog", "noFraud", "overstaffed"].includes(
    strategy,
  )
)
  throw Error("Unknown strategy");
const rows: ReturnType<typeof run>[] = [];
mkdirSync("reports/price-response", { recursive: true });
for (let i = 0; i < count; i++) {
  const seed = (1590106 + Math.imul(i, 2654435761)) >>> 0;
  for (const rate of rates) rows.push(run(seed, rate, mode, strategy));
  writeFileSync(
    "reports/price-response/" +
      mode +
      "-" +
      strategy +
      (process.argv.includes("--refine") ? "-refined" : "") +
      ".csv",
    [
      Object.keys(rows[0]).join(","),
      ...rows.map((r) => Object.values(r).join(",")),
    ].join("\n") + "\n",
  );
}
console.table(
  rates.map((markup) => {
    const a = rows.filter(
      (r) => r.markup === markup && r.day === 1825 && !r.ending,
    );
    const mean = (
      key: "policies" | "premium" | "profit" | "net" | "renewal",
    ) =>
      a.length
        ? Math.round(a.reduce((n, r) => n + r[key], 0) / a.length)
        : null;
    return {
      markup,
      finished: a.length,
      policies: mean("policies"),
      renewal: mean("renewal"),
      premium: mean("premium"),
      profit: mean("profit"),
      net: mean("net"),
    };
  }),
);
