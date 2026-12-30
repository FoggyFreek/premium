import type { Game, Report } from "./model";
import {
  lineResults,
  splitCosts,
  underwritingRatio,
  type LineYear,
} from "./performance";
import { partnerResults } from "./partners";
import world from "../config/world.json";
import { incurred } from "./state";

// Cost categories recorded by cost() in engine/actions.ts, grouped for the statement.
const costGroups: { label: string; items: [string, string][] }[] = [
  {
    label: "Campaigns",
    items: [
      ["awareness", "Awareness"],
      ["education", "Education"],
      ["subsidies", "Prevention subsidies"],
      ["limitation", "Damage limitation"],
      ["community", "Community & reputation"],
      ["marketAwareness", "Market awareness"],
    ],
  },
  {
    label: "Staff changes",
    items: [
      ["recruitment", "Recruitment"],
      ["severance", "Severance"],
    ],
  },
  {
    label: "Staff",
    items: world.teams.map((t, i) => ["salary" + i, t + " salaries"]),
  },
  {
    label: "Premises & overhead",
    items: [
      ["rent", "Office rent"],
      ["construction", "Regional office construction"],
      ["overhead", "General overhead"],
      ["policyAdmin", "Policy administration"],
      ["correspondence", "Customer correspondence"],
      ["payments", "Payment processing"],
    ],
  },
  {
    label: "Distribution",
    items: [
      ["brokers", "Broker & agent commission"],
      ["partners", "Partner commission"],
      ["acquisition", "Portfolio purchases"],
    ],
  },
  {
    label: "Claims & risk control",
    items: [
      ["devices", "Risk devices (locks, trackers)"],
      ["legal", "External legal assessments"],
      ["investigations", "Claim investigations"],
      ["followUp", "Overdue claim follow-up"],
      ["arrears", "Arrears collection"],
      ["unpaid", "Unpaid premiums"],
      ["checks", "Application checks"],
      ["documents", "Document verification"],
      ["claimIntake", "Claim processing"],
    ],
  },
  {
    label: "Research & development",
    items: [
      ["projects", "ICT projects"],
      ["upkeep", "System upkeep"],
      ["specialists", "Outside specialists"],
      ["breaches", "Cyber incident costs"],
    ],
  },
  {
    label: "Other",
    items: [
      ["analysis", "Portfolio due diligence"],
      ["studies", "Data room studies"],
      ["responses", "Event responses"],
      ["fines", "Regulatory fines"],
    ],
  },
];

const reinsuranceItems: [string, string][] = [
  ["xlPremium", "Event XL premium"],
  ["stopPremium", "Stop-loss premium"],
  ["xlRecovery", "Event XL recoveries"],
  ["stopRecovery", "Stop-loss recoveries"],
];
const investingItems: [string, string][] = [
  ["trading", "Trading fees"],
  ["shortBorrow", "Short borrowing fees"],
];

export type Row = {
  key: string;
  label: string;
  value: number;
  note?: string;
  children?: Row[];
};
// Sub-euro differences are float noise, not missing detail.
const material = (n: number) => Math.abs(n) >= 0.5;
const count = (n: number, one: string, many = one + "s") =>
  Math.round(n).toLocaleString("en-GB") +
  " " +
  (Math.round(n) === 1 ? one : many);

// Income statement for the open year, or a closed year from lineHistory.
export function statement(g: Game, year?: LineYear) {
  const lines = lineResults(g, year),
    partners = partnerResults(g, year?.year);
  const report = year && g.reports.find((r) => r.year === year.year);
  const items = (year ? year.items : g.y.items) ?? {};
  const totals = {
    premium: year ? year.premium : g.y.premium,
    incurred: year
      ? (report?.claims ?? lines.reduce((s, l) => s + l.incurred, 0))
      : incurred(g.y),
    costs: splitCosts(year ? year.costs : g.y.costs, items).operating,
  };

  const shown = lines
    .map((l, i) => ({ ...l, i }))
    .filter((l) => l.earned || l.incurred || l.active || l.paid);
  // Partner portfolios inside a line: their earned premium and your own book.
  const sources = (line: number, earned: number) => {
    const books = partners.filter(
      (p) => world.partners[p.i].line === line && material(p.earned),
    );
    if (!books.length) return undefined;
    const rows: Row[] = books.map((p) => ({
      key: "premium.partner" + p.i,
      label: world.partners[p.i].name,
      value: p.earned,
      note: year ? undefined : count(p.active, "policy", "policies"),
    }));
    const own = earned - books.reduce((s, p) => s + p.earned, 0);
    // A line sold only through partners has no own book; float noise stays out.
    if (!material(own)) {
      rows[0].value += own;
      return rows;
    }
    return [
      { key: "premium.own" + line, label: "Own book", value: own },
      ...rows,
    ];
  };
  const premium: Row[] = shown.map((l) => ({
    key: "premium.line" + l.i,
    label: world.lines[l.i],
    value: l.earned,
    note: year ? undefined : count(l.active, "policy", "policies"),
    children: sources(l.i, l.earned),
  }));

  const claims: Row[] = shown.map((l) => ({
    key: "incurred.line" + l.i,
    label: world.lines[l.i],
    value: l.incurred,
    note: l.claims !== undefined ? count(l.claims, "claim") : undefined,
    children: [
      { key: "incurred.paid" + l.i, label: "Claims paid", value: l.paid },
      {
        key: "incurred.reserve" + l.i,
        label: "Change in outstanding claims",
        value: l.reserveChange ?? 0,
      },
    ],
  }));

  const costs: Row[] = costGroups
    .map((group) => {
      const children = group.items
        .filter(([k]) => material(items[k] ?? 0))
        .map(([k, label]) => ({
          key: "costs." + k,
          label,
          value: items[k],
          // Commission per partner agreement.
          children:
            k === "partners"
              ? partners
                  .filter((p) => material(p.commission))
                  .map((p) => ({
                    key: "costs.partner" + p.i,
                    label: world.partners[p.i].name,
                    value: p.commission,
                  }))
              : undefined,
        }));
      return {
        key: "costs." + group.label,
        label: group.label,
        value: children.reduce((s, c) => s + c.value, 0),
        children,
      };
    })
    .filter((group) => group.children.length);

  const rest = (rows: Row[], total: number, key: string, label: string) => {
    const gap = total - rows.reduce((s, r) => s + r.value, 0);
    if (material(gap)) rows.push({ key, label, value: gap });
    return rows;
  };
  const itemised = (rows: [string, string][]): Row[] =>
    rows
      .filter(([k]) => material(items[k] ?? 0))
      .map(([k, label]) => ({ key: "costs." + k, label, value: items[k] }));
  return {
    premium: rest(
      premium,
      totals.premium,
      "premium.rest",
      "Not allocated to a product",
    ),
    incurred: rest(
      claims,
      totals.incurred,
      "incurred.rest",
      "Not allocated to a product",
    ),
    costs: rest(costs, totals.costs, "costs.rest", "Unallocated costs"),
    reinsurance: itemised(reinsuranceItems),
    investing: itemised(investingItems),
    totals,
  };
}

// Technical account for one annual report, from written premium to net result.
export function technicalAccount(g: Game, reports: Report[], index: number) {
  const r = reports[index];
  const items =
    g.lineHistory.find((x) => x.year === r.year)?.items ??
    (r.year === g.period + 1 ? g.y.items : undefined) ??
    {};
  const {
    operating: costs,
    reinsurance,
    investing,
  } = splitCosts(r.costs, items);
  const investments = r.investments - investing;
  const opening = index ? reports[index - 1].unearned : 0;
  const unearnedChange =
    r.unearned === undefined || opening === undefined
      ? undefined
      : r.unearned - opening;
  // Every reserve movement goes through incurred claims.
  const claimReserve = reports
    .slice(0, index + 1)
    .reduce((s, x) => s + x.claims - x.paid, 0);
  // Assets back the provisions first. The rest of the return is the company's own.
  const provisions =
    r.unearned === undefined ? undefined : r.unearned + claimReserve;
  const interest =
    provisions === undefined
      ? undefined
      : investments *
        (r.capital > provisions ? Math.max(0, provisions) / r.capital : 1);
  const beforeInterest = r.premium - r.claims - costs;
  const afterInterest = beforeInterest + (interest ?? 0);
  return {
    written:
      unearnedChange === undefined ? undefined : r.premium + unearnedChange,
    unearnedChange,
    earned: r.premium,
    paid: r.paid,
    reserveChange: r.claims - r.paid,
    incurred: r.claims,
    costs,
    beforeInterest,
    interest,
    afterInterest,
    reinsurance,
    afterReinsurance: afterInterest - reinsurance,
    otherInvestments: investments - (interest ?? 0),
    combined: underwritingRatio(r.premium, r.claims, costs),
    profit: r.profit,
  };
}
