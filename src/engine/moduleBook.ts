import type { Game, Person, Product, Claim } from "./model";
import { catalogue, settleLoss, moduleEstimate, limitOf } from "./coverage";
import { extraPrice } from "./formulas";
import { trackClaimSize } from "./claimSizes";

export type ModuleRow = {
  line: number;
  segment: number;
  id: string;
  active: number;
  annual: number;
  expected: number;
  rate: number;
  days: number;
  earned: number;
  reports: number;
  limited: number;
  paid: number;
};
const key = (a: Person, id: string) => a.line + "/" + a.segment + "/" + id;
export function moduleBook(g: Game, a: Person, x: Product, n: number) {
  if (!x.modules) return;
  // Split the bundled tariff by standard module weights. Optional
  // surcharges retain their own share of the actual household quote.
  const specs = catalogue[a.line];
  const included = x.modules.filter((m) => m.mode === "included");
  const weight = (id: string) => specs.find((s) => s.id === id)!.price;
  const total = included.reduce((sum, m) => sum + weight(m.id), 0);
  for (const m of x.modules) {
    const row = ((g.moduleRows ??= {})[key(a, m.id)] ??= {
      line: a.line,
      segment: a.segment,
      id: m.id,
      active: 0,
      annual: 0,
      rate: 0,
      expected: 0,
      days: 0,
      earned: 0,
      reports: 0,
      limited: 0,
      paid: 0,
    });
    row.active += n;
    row.rate = row.active ? row.rate + n * moduleEstimate(g.p, x, a, m) : 0;
    const share =
      m.mode === "optional" ? m.price : (x.base * weight(m.id)) / total;
    row.annual = row.active
      ? row.annual + (n * a.premium * share) / (x.base + extraPrice(x))
      : 0;
  }
}
export function valueModules(a: Person, x: Product, q: Claim, item?: string) {
  if (!x.modules || q.peril === undefined) return;
  const k = q.peril,
    id = "p" + k;
  const excluded =
    q.coverageReason === "Excluded" || q.coverageReason === "Outside cover";
  q.valuation = {
    eligible: excluded || q.fraud ? 0 : q.filed!,
    share: x.cover,
    limit: limitOf(x, a.line, k, item),
    excess: x.excess,
    due: q.fraud ? 0 : q.amount,
  };
  if (!x.modules.some((m) => m.id === id)) return;
  const main = key(a, id);
  const ext = x.modules.find((m) =>
    catalogue[a.line].some(
      (s) => s.id === m.id && s.kind !== "main" && s.peril === k,
    ),
  );
  const base = ext
    ? settleLoss(
        { ...x, modules: x.modules.filter((m) => m !== ext) },
        a.line,
        k,
        q.filed!,
        item,
      )
    : q.amount;
  q.allocation = {
    main,
    base,
    extra:
      ext &&
      !excluded &&
      (ext.id === item ||
        (ext.id === "electronics" && item === "phone") ||
        q.amount > base)
        ? key(a, ext.id)
        : undefined,
  };
}

export function moduleReport(g: Game, q: Claim) {
  if (!q.allocation) return;
  for (const target of [q.allocation.main, q.allocation.extra]) {
    const row = target && g.moduleRows?.[target];
    if (!row) continue;
    row.reports++;
    if (q.coverageReason === "Limit reached") row.limited++;
  }
}
export function modulePayment(g: Game, q: Claim) {
  trackClaimSize(g.month, q);
  const v = q.valuation;
  if (v) {
    const row = ((g.coverageTotals ??= {})[q.line] ??= {
      reports: 0,
      reported: 0,
      eligible: 0,
      share: 0,
      capped: 0,
      excess: 0,
      due: 0,
      paid: 0,
      zero: 0,
    });
    row.reports++;
    row.reported += q.filed!;
    row.eligible += v.eligible;
    const insured = Math.max(v.due, Math.round(v.eligible * v.share));
    row.share += v.eligible - insured;
    const afterCap = Math.min(insured, Math.round(v.limit));
    row.capped += Math.max(0, insured - afterCap);
    row.excess += Math.max(0, afterCap - v.due);
    row.due += v.due;
    row.paid += q.paid ?? 0;
    if (!v.due) row.zero++;
  }
  const split = q.allocation;
  if (!split || !g.moduleRows) return;
  const paid = q.paid ?? 0;
  const extra = split.extra && g.moduleRows[split.extra];
  const portion = extra ? Math.max(0, paid - split.base) : 0;
  if (extra) extra.paid += portion;
  g.moduleRows[split.main].paid += paid - portion;
}
export type CoverageTotal = {
  reports: number;
  reported: number;
  eligible: number;
  share: number;
  capped: number;
  excess: number;
  due: number;
  paid: number;
  zero: number;
};

export function moduleSnapshot(g: Game) {
  const rows: Record<string, [number, number, number, number, number, number]> =
    {};
  for (const [key, r] of Object.entries(g.moduleRows))
    rows[key] = [r.days, r.earned, r.expected, r.reports, r.limited, r.paid];
  const totals: Record<number, CoverageTotal> = {};
  for (const [line, t] of Object.entries(g.coverageTotals))
    totals[+line] = { ...t };
  return { rows, totals };
}

export function modulePeriod(g: Game, line: number, from: number) {
  const before = g.months[from - 1]?.modules;
  if (from && !before) return null;
  // The selected period includes the live month.
  const priorStart = from - (g.months.length + 1 - from);
  const baseline = g.months[priorStart - 1]?.modules;
  const comparable = priorStart === 0 || !!baseline;
  const rows = [];
  for (const [key, r] of Object.entries(g.moduleRows)) {
    if (r.line !== line) continue;
    const [days, earned, expected, reports, limited, paid] = before?.rows[
      key
    ] ?? [0, 0, 0, 0, 0, 0];
    if (
      !r.active &&
      r.days === days &&
      r.reports === reports &&
      r.paid === paid
    )
      continue;
    const start = baseline?.rows[key];
    const previousMargin =
      earned - (start?.[1] ?? 0) - (paid - (start?.[5] ?? 0));
    const margin = r.earned - earned - (r.paid - paid);
    // A smaller loss is an improvement even when both margins are negative.
    const trend =
      comparable && previousMargin
        ? (100 * (margin - previousMargin)) / Math.abs(previousMargin)
        : null;
    rows.push({
      ...r,
      trend,
      days: r.days - days,
      earned: r.earned - earned,
      expected: r.expected - expected,
      reports: r.reports - reports,
      limited: r.limited - limited,
      paid: r.paid - paid,
    });
  }
  const totals = g.coverageTotals[line] && { ...g.coverageTotals[line] };
  const prior = before?.totals[line];
  if (prior)
    for (const key of Object.keys(prior) as (keyof CoverageTotal)[])
      totals[key] -= prior[key];
  return { rows, totals: totals?.reports ? totals : undefined };
}
