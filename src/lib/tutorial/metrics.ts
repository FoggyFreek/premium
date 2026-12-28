import { recentComplaints } from "../../engine/audit";
import type { Game } from "../../engine/model";
import { capital, ratio, totals } from "../../engine/state";
import { claimsWork } from "../../engine/stp";
import { money, pct } from "../format";

// What a lesson's chart follows. `floor` marks the level that ends a company.
// Running totals count from the start of the lesson.
export type Metric = {
  label: string;
  unit: "money" | "percent" | "number";
  better: "high" | "low";
  floor?: number;
  total?: boolean;
  format?: (v: number) => string;
  value: (g: Game) => number;
};
export const metrics = {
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
    value: (g) => (100 * claimsWork(g).load) / Math.max(1, g.teams[1].count),
  },
} satisfies Record<string, Metric>;
export type MetricId = keyof typeof metrics;
export const metric = (id: MetricId): Metric => metrics[id];
