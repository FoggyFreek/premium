import { recentComplaints } from "../../engine/audit";
import type { Game } from "../../engine/model";
import { capital, overdueClaims, ratio, totals } from "../../engine/state";
import { stpActivity } from "../../engine/stp";
import { bonus } from "../../engine/systemStatus";
import { decimal, money, pct } from "../format";
import { City, Team } from "./scenario";

// What a lesson's chart follows. `floor` marks the level that ends a company.
// Running totals count from the start of the lesson.
export type Metric = {
  label: string;
  unit: "money" | "percent" | "number";
  better?: "high" | "low";
  floor?: number;
  total?: boolean;
  format?: (v: number) => string;
  value: (g: Game) => number;
};
// Spending and decisions have no good/bad colour on their own.
const expense = (label: string, ...keys: string[]): Metric => ({
  label,
  unit: "money",
  total: true,
  value: (g) =>
    [...g.lineHistory, g.y].reduce(
      (sum, year) => keys.reduce((n, key) => n + (year.items?.[key] ?? 0), sum),
      0,
    ),
});
export const metrics = {
  rent: expense("Rent paid", "rent"),
  legal: expense("Jurist pay and fees", "salary9", "legal"),
  responses: expense("Response costs", "responses"),
  investigations: expense("Investigation costs", "investigations"),
  fraud: {
    label: "Fraud stopped",
    unit: "money",
    total: true,
    better: "high",
    value: (g) =>
      g.impact.history.reduce(
        (sum, r) => sum + r.fraud,
        g.impact.current.fraud,
      ),
  },
  earned: {
    label: "Earned premium",
    unit: "money",
    total: true,
    better: "high",
    value: (g) => totals(g).premium,
  },
  accepted: {
    label: "Applications accepted",
    unit: "number",
    total: true,
    value: (g) => g.desk.accepted,
  },
  declined: {
    label: "Applications declined",
    unit: "number",
    total: true,
    value: (g) => g.desk.declined,
  },
  paid: {
    label: "Claim paid",
    unit: "money",
    total: true,
    format: money,
    value: (g) => g.interviews?.[0]?.claim.paid ?? 0,
  },
  fine: {
    label: "Fine",
    unit: "money",
    better: "low",
    total: true,
    format: money,
    value: (g) => g.interviews?.[0]?.result?.fine ?? 0,
  },
  caseReputation: {
    label: "Reputation change",
    unit: "number",
    better: "high",
    total: true,
    format: (v) => (v > 0 ? "+" : "") + decimal(v, 2),
    value: (g) => g.interviews?.[0]?.result?.reputation ?? 0,
  },
  spent: {
    label: "Campaign cost",
    unit: "money",
    total: true,
    format: money,
    value: (g) => g.prevention.reduce((sum, r) => sum + r.spent, 0),
  },
  saved: {
    label: "Est. claim savings",
    unit: "money",
    total: true,
    better: "high",
    format: money,
    value: (g) => g.prevention.reduce((sum, r) => sum + r.saved, 0),
  },
  xlPaid: {
    label: "Event XL recovered",
    unit: "money",
    total: true,
    value: (g) =>
      Object.values(g.reinsurance.years).reduce(
        (sum, year) => sum + year.paid.xl,
        0,
      ),
  },
  overdue: {
    label: "Overdue claims",
    unit: "number",
    better: "low",
    value: overdueClaims,
  },
  brennick: {
    label: "Policies in Brennick",
    unit: "number",
    better: "high",
    value: (g) =>
      g.book.reduce(
        (sum, id) =>
          sum + (g.agents[id].area === City.Brennick ? g.agents[id].count : 0),
        0,
      ),
  },
  correspondence: {
    label: "Correspondence savings",
    unit: "percent",
    better: "high",
    value: (g) => 100 * bonus(g, "correspondence"),
  },
  automated: {
    label: "Instant payouts (90 days)",
    unit: "number",
    value: (g) => stpActivity(g).automated,
  },
  combined: {
    label: "Last year’s combined ratio",
    format: pct,
    unit: "percent",
    better: "low",
    value: (g) => g.reports.at(-1)?.combined ?? 0,
  },
  annualResult: {
    label: "Last year’s underwriting profit",
    format: money,
    unit: "money",
    better: "high",
    value: (g) => {
      const year = g.reports.at(-1);
      return year ? year.profit - year.investments : 0;
    },
  },
  solvency: {
    label: "Solvency",
    unit: "percent",
    better: "high",
    floor: 100,
    value: ratio,
  },
  reputation: {
    label: "Reputation",
    unit: "number",
    better: "high",
    value: (g) => g.rep,
  },
  capital: { label: "Capital", unit: "money", better: "high", value: capital },
  profit: {
    label: "Underwriting profit",
    unit: "money",
    better: "high",
    total: true,
    value: (g) => totals(g).underwriting,
  },
  investments: {
    label: "Investment result",
    unit: "money",
    better: "high",
    total: true,
    value: (g) => totals(g).investments,
  },
  claims: {
    label: "Claims cost",
    unit: "money",
    better: "low",
    total: true,
    value: (g) => totals(g).claims,
  },
  policies: {
    label: "Policies",
    unit: "number",
    better: "high",
    value: (g) => g.policies,
  },
  queue: {
    label: "Open claims",
    unit: "number",
    better: "low",
    value: (g) => g.queue.length,
  },
  lost: {
    label: "Applications lost",
    unit: "number",
    better: "low",
    total: true,
    value: (g) => g.desk.expired,
  },
  complaints: {
    label: "Complaints",
    unit: "number",
    better: "low",
    value: recentComplaints,
  },
  skill: {
    label: "Average skill",
    unit: "number",
    better: "high",
    value: (g) => {
      const teams = g.teams.filter((t) => t.count);
      return teams.reduce((n, t) => n + t.skill, 0) / (teams.length || 1);
    },
  },
  debt: {
    label: "Technical debt",
    unit: "number",
    better: "low",
    value: (g) =>
      g.rd.systems.reduce((n, s) => n + s.debt, 0) / g.rd.systems.length,
  },
  outage: {
    label: "Days offline left",
    unit: "number",
    better: "low",
    value: (g) =>
      Math.max(0, ...g.rd.systems.map((s) => (s.outage?.end ?? 0) - g.day)),
  },
  workload: {
    label: "Claims workload",
    unit: "percent",
    better: "low",
    format: pct,
    value: (g) => 100 * g.teams[Team.Claims].load,
  },
} satisfies Record<string, Metric>;
export type MetricId = keyof typeof metrics;
export const metric = (id: MetricId): Metric => metrics[id];
