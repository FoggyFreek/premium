import {
  M,
  lineTotal,
  period,
  studyMetrics,
  test,
  unpackSettled,
  vectors,
  type Month,
  type Test,
} from "./analytics";
import { lineMeasures, perils } from "./risk";

// Claims development for one product. Rows hold the claims reported in a period and
// columns the periods since then. Paid and incurred amounts are cumulative.
export type Cell = {
  dev: number;
  paid: number;
  incurred: number;
  // Payments booked during this development period only, in total and per peril.
  moved: number;
  perils: number[];
};
export type Report = {
  // Index of the report period in units of the triangle's size.
  period: number;
  from: number;
  to: number;
  live: boolean;
  claims: number;
  reported: number;
  earned: number;
  // Cost priced in for this period, seasons included.
  expected: number;
  cells: Cell[];
};
export type Triangle = {
  // Months per report and development period.
  size: number;
  rows: Report[];
  // First month whose claims can be followed to settlement.
  start: number;
  // Earlier report months requested but left out.
  clipped: boolean;
};

export const triangleSize = (months: number) =>
  months <= 12 ? 1 : months <= 36 ? 3 : 12;

// Follow the claims reported in the last `count` months. A longer window widens the
// periods but includes only the selected months of the first quarter or year.
export function triangle(
  all: Month[],
  line: number,
  count: number,
): Triangle | null {
  const start = all.find((m) => m.settled)?.m;
  if (start === undefined || count < 1) return null;
  const size = triangleSize(count),
    last = all.at(-1)!.m,
    at = (m: number) => Math.floor(m / size);
  const wanted = Math.max(0, last - count + 1),
    begin = Math.max(all[0].m, wanted, start);
  const first = at(begin);
  const rows = Array.from({ length: at(last) - first + 1 }, (_, i): Report => {
    const p = first + i,
      from = Math.max(begin, p * size),
      to = Math.min(last, (p + 1) * size - 1);
    const v = period(
      all.filter((m) => m.m >= from && m.m <= to),
      (m) => lineTotal(m, line),
    );
    return {
      period: p,
      from,
      to,
      live: p === at(last),
      claims: v[M.claims],
      reported: v[M.claimed],
      earned: v[M.earned],
      expected: v[M.expCost],
      cells: Array.from({ length: at(last) - p + 1 }, (_, dev) => ({
        dev,
        paid: 0,
        incurred: 0,
        moved: 0,
        perils: perils[line].map(() => 0),
      })),
    };
  });
  const released = rows.map((r) => r.cells.map(() => 0));
  for (const month of all) {
    if (month.m < begin || !month.settled) continue;
    for (const [key, [paid, reserve]] of Object.entries(month.settled)) {
      const slot = unpackSettled(+key),
        report = month.m - slot.lag;
      if (slot.line !== line || report < begin) continue;
      const row = at(report) - first,
        dev = at(month.m) - at(report),
        cell = rows[row].cells[dev];
      cell.moved += paid;
      cell.perils[slot.peril] += paid;
      released[row][dev] += reserve;
    }
  }
  rows.forEach((r, i) => {
    let paid = 0,
      closed = 0;
    r.cells.forEach((c, dev) => {
      paid += c.moved;
      closed += released[i][dev];
      c.paid = paid;
      c.incurred = r.reported - closed + paid;
    });
  });
  return { size, rows, start, clipped: wanted < begin };
}

// Fields are selected by report period and development, so a selection stays on
// the same claims when a new month opens.
export type Field = { period: number; dev: number };
export const fieldKey = ({ period, dev }: Field) => period + ":" + dev;

export type Lead = {
  peril: number;
  paid: number;
  // Part of all payments in the selected fields.
  share: number;
  claims: number;
  test: Test | null;
  // Discovered measures against this peril, split by whether the product uses them.
  ready: string[];
  used: string[];
};
export type Analysis = {
  from: number;
  to: number;
  fields: number;
  paid: number;
  leads: Lead[];
};

// Selected payments show which perils the money went to. The claims reported over the
// same span are then tested against the pricing basis, exactly as a study would.
export function analyseFields(
  all: Month[],
  line: number,
  rows: Report[],
  selected: ReadonlySet<string>,
  unlocked: string[],
  terms: string[] = [],
): Analysis | null {
  const picked = rows.flatMap((r) =>
    r.cells
      .filter((c) => selected.has(fieldKey({ period: r.period, dev: c.dev })))
      .map((cell) => ({ report: r, cell })),
  );
  if (!picked.length) return null;
  const from = Math.min(...picked.map((p) => p.report.from)),
    to = Math.max(...picked.map((p) => p.report.to)),
    span = all.filter((m) => m.m >= from && m.m <= to),
    paid = picked.reduce((n, p) => n + p.cell.moved, 0);
  const leads = perils[line].map((name, peril): Lead => {
    const v = period(span, (m) => vectors(m, line, "peril")[peril]),
      amount = picked.reduce((n, p) => n + p.cell.perils[peril], 0);
    const tests = studyMetrics
      .map((s) => test(v, s.id))
      .filter((t): t is Test => !!t)
      .sort((a, b) => +b.significant - +a.significant || b.z - a.z);
    const found = lineMeasures(line)
      .filter((m) => m.peril === name && unlocked.includes(m.id))
      .map((m) => m.id);
    return {
      peril,
      paid: amount,
      share: paid > 0 ? amount / paid : 0,
      claims: v[M.claims],
      test: tests[0] ?? null,
      ready: found.filter((id) => !terms.includes(id)),
      used: found.filter((id) => terms.includes(id)),
    };
  });
  leads.sort(
    (a, b) =>
      Number(!!b.test?.significant) - Number(!!a.test?.significant) ||
      b.paid - a.paid ||
      (b.test?.z ?? 0) - (a.test?.z ?? 0),
  );
  return { from, to, fields: picked.length, paid, leads };
}
