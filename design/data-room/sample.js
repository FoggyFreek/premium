import {
  ALL,
  M,
  newMonth,
  filteredMonth,
  period,
  total,
  vectors,
  buckets,
  settledKey,
  blank,
  lineTotal,
  needsGroups,
} from "../../src/engine/analytics";
import { groupKey, matches, unpackKey } from "../../src/engine/cohorts";
import { featureProject } from "../../src/engine/systems";
import { create, standard, world } from "../../src/engine/model";
import { lineMeasures, PERILS, SEGMENTS } from "../../src/engine/risk";
import { moduleSnapshot } from "../../src/engine/moduleBook";

// Synthetic history in a private company. Nothing here accesses a saved game.
export const company = create(211);
for (const feature of ["segments", "archive", "radar", "mart"])
  company.rd.done[featureProject(feature).id] = 0;
company.teams[3].count = 2;
company.day = 6 * 365 - 1;
company.products = world.lines.map((_, line) => {
  const found = lineMeasures(line)
    .slice(0, 5)
    .map((m) => m.id);
  company.unlocked.push(...found);
  return { ...standard(company.p, line), measures: [found[0]] };
});
company.measureLog = [{ day: 5 * 365 + 132, id: "proof-0", line: 0, on: true }];
company.impact.history = [{ byMeasure: { "proof-0": 18740 } }];
company.studies = [
  {
    id: 1,
    day: company.day - 13,
    due: company.day + 9,
    focus: blank(5),
    metric: "frequency",
    from: 60,
    to: 71,
    done: false,
  },
  {
    id: 2,
    day: company.day - 62,
    due: company.day - 40,
    focus: { ...blank(0), peril: 2 },
    metric: "frequency",
    from: 54,
    to: 65,
    done: true,
    result: {
      kind: "cause",
      ratio: 1.52,
      measures: ["car-tracker"],
      text: "Theft is concentrated in a small group of vehicles. Review the available measures.",
    },
  },
];

const rates = [670, 260, 145, 130, 410, 395, 180, 95];
const values = [21000, 5400, 1700, 2600, 24000, 295000, 49000, 0];
const volume = [32, 13, 36, 27, 8, 24, 35, 41];
const wave = (m) => Math.sin((m * Math.PI) / 6);

function sampleMonth(m) {
  const month = newMonth(m);
  world.lines.forEach((_, line) => {
    const sources = [
      0,
      ...world.partners.flatMap((p, i) => (p.line === line ? [i + 1] : [])),
    ];
    for (const book of sources) {
      const partner = world.partners[book - 1];
      const channels = partner && !partner.migration ? [2] : [0, 1];
      for (const channel of channels)
        for (let area = 0; area < 4; area++)
          for (let age = 0; age < 4; age++) {
            const cells = [area, 4 + channel, 7 + age, 11, 15 + book];
            const key = groupKey(line, cells);
            const scale =
              volume[line] *
              [1.32, 1.1, 0.86, 0.72][area] *
              [0.56, 1.3, 1.4, 0.74][age] *
              [1.4, 0.81, 0.94][channel] *
              (book ? 0.49 : 1);
            const activeAt = (t) =>
              Math.round(
                scale *
                  (1 + t * 0.025) *
                  (1 +
                    0.065 * wave(t - 3 + line) +
                    0.036 * Math.sin(t * 1.6 + line) +
                    (line === 3 ? 0.24 * wave(t - 3) : 0)),
              );
            const active = activeAt(m),
              previous = activeAt(m - 1);
            const lapsed = Math.max(
              previous - active,
              Math.round(previous * (0.038 + 0.018 * wave(m + line + area))),
            );
            const exposure = (previous + active) / 24;
            const premium =
              rates[line] * (1 + 0.003 * m + 0.023 * area - 0.018 * age);
            const risk =
              0.15 +
              0.07 * (age === 0) +
              0.04 * wave(m + line) +
              (area === 3 && line === 0 && m >= 56 ? 0.16 : 0);
            const claims = Math.floor(
              exposure * risk + 0.5 + 0.499 * Math.sin(13 * key + 73 * m),
            );
            const severity =
              (premium *
                (0.55 +
                  0.045 * area +
                  0.06 * (line % 4) +
                  0.16 * wave(m + area + line) +
                  0.18 * Math.cos(m * 2 + line) +
                  (area === 3 && m === 68 ? 0.95 : 0))) /
              0.18;
            const insured =
              values[line] *
              (1 + 0.004 * m + 0.03 * area + 0.02 * wave(m + line));
            const row = Array(Object.keys(M).length).fill(0);
            row[M.active] = active;
            row[M.added] = active - previous + lapsed;
            row[M.lapsed] = lapsed;
            row[M.exposure] = exposure;
            row[M.earned] = exposure * premium;
            row[M.valued] = insured ? active : 0;
            row[M.insured] = insured * active;
            row[M.claims] = claims;
            row[M.claimed] = claims * severity;
            row[M.expClaims] = exposure * (line === 0 ? 0.135 : 0.17);
            row[M.expCost] = row[M.earned] * 0.64;
            if (book) month.f[book - 1] += row[M.earned] * 0.08;
            month.c += row[M.earned] * (book ? 0.275 : 0.195);
            month.groups[key] = row;
            for (let i = 0; i < row.length; i++)
              for (const c of cells)
                if (c !== 11) month.l[line][i][c] += row[i];
          }
    }
  });
  return month;
}

// Synthetic cohorts also retain their object and peril detail. Rebuild only
// those dimensions and settlement lags after applying the shared selectors.
const history = Array.from({ length: 72 }, (_, i) => sampleMonth(i));
function enrich(all, filters) {
  for (const month of all) {
    const m = month.m;
    for (const [key, v] of Object.entries(history[m].groups)) {
      const slots = unpackKey(+key);
      if (!matches(filters, slots)) continue;
      const { product: line, province, age, partner, channel } = slots;
      const s = (age + province + partner + channel) % SEGMENTS;
      v.forEach((n, i) => (month.l[line][i][11 + s] += n));
      const k = month.k[line];
      for (let p = 0; p < PERILS; p++) {
        k[2][s * PERILS + p] += v[M.expClaims] / PERILS;
        k[3][s * PERILS + p] += v[M.expCost] / PERILS;
      }
      for (let i = 0; i < v[M.claims]; i++) {
        const p = s === 1 && i === 0 && m >= 58 ? 2 : (+key + m + i) % PERILS;
        const reserve = v[M.claimed] / v[M.claims];
        k[0][s * PERILS + p]++;
        k[1][s * PERILS + p] += reserve;
        const delay = (+key * 19 + m * 3 + i * 7) % 29;
        const lag =
          delay < 11 ? 0 : delay < 18 ? 1 : delay < 23 ? 2 : delay - 20;
        if (!all[m + lag]) continue;
        const payment = (all[m + lag].settled[settledKey(line, p, lag)] ??= [
          0, 0,
        ]);
        payment[0] += reserve * (0.89 + 0.19 * Math.sin(m + p + i));
        payment[1] += reserve;
      }
    }
  }
  return all;
}
enrich(history, {});
company.months = history.slice(0, -1);
company.month = history.at(-1);
for (const field of ["active", "insured", "valued"])
  company.cube[field] = company.month.l.map((rows) => rows[M[field]]);
company.policies = total(company.month, ALL)[M.active];
company.book = [];
const people = company.agents;
company.agents = [];
company.contracts = {};
world.lines.forEach((_, line) => {
  vectors(company.month, line, "object").forEach((v, segment) => {
    const covered = Math.round(v[M.active] * 0.62);
    for (const [count, measures] of [
      [covered, company.products[line].measures],
      [v[M.active] - covered, []],
    ]) {
      const id = company.agents.length;
      company.agents.push({
        ...people.find((a) => a.line === line && a.segment === segment),
        line,
        segment,
        count,
        id,
      });
      company.book.push(id);
      company.contracts[id] = { ...company.products[line], measures };
    }
  });
});

export function project(filters) {
  if (!Object.values(filters).some((v) => v.length)) return history;
  const all = history.map((m) => filteredMonth(m, filters));
  // A product-only projection already shares fully populated rows.
  if (!needsGroups(filters)) {
    all.forEach((m, i) => {
      m.settled = history[i].settled;
    });
    return all;
  }
  return enrich(all, filters);
}
export function selection(all, range, dim, line = ALL) {
  const scope = dim === "object" || dim === "peril" ? line : ALL;
  const from = range ? all.length - range : 0;
  const rows = all.map((m) => ({
    m: m.m,
    sum: total(m, scope),
    parts: vectors(m, scope, dim),
  }));
  const months = rows.slice(from);
  const summary = period(months, (m) => m.sum);
  const previous =
    range && from >= range
      ? period(rows.slice(from - range, from), (m) => m.sum)
      : null;
  const series = buckets(scope, dim)
    .map((b, i) => ({ ...b, v: period(months, (m) => m.parts[i]) }))
    .filter((b) => b.v[M.exposure] > 0);
  // Match Room's rolling ratio window, including months before the visible range.
  const rolling = months.map((m, i) => {
    const window = rows.slice(Math.max(0, from + i - 2), from + i + 1);
    return {
      m: m.m,
      sum: period(window, (r) => r.sum),
      parts: m.parts.map((_, j) => period(window, (r) => r.parts[j])),
    };
  });
  return { months, summary, previous, series, rolling, from, all };
}

// Coverage results use only the selected company's own book. Retain cumulative
// snapshots so modulePeriod can compare like-sized periods.
export function moduleCompany(filters, line) {
  if (filters.partner?.length && !filters.partner.includes(0)) return null;
  const all = project({ ...filters, product: [line], partner: [0] });
  const g = { months: [], moduleRows: {}, coverageTotals: {}, interviews: [] };
  const totals = (g.coverageTotals[line] = {
    reports: 0,
    zero: 0,
    reported: 0,
    eligible: 0,
    due: 0,
    paid: 0,
    share: 0,
    capped: 0,
    excess: 0,
  });
  for (const m of all) {
    const k = m.k[line];
    vectors(m, line, "object").forEach((v, segment) => {
      for (let p = 0; p < PERILS; p++) {
        const r = (g.moduleRows[segment + "/" + p] ??= {
          line,
          segment,
          id: "p" + p,
          days: 0,
          reports: 0,
          earned: 0,
          expected: 0,
          paid: 0,
          limited: 0,
        });
        const index = segment * PERILS + p;
        r.active = v[M.active];
        r.days += v[M.exposure] * 365;
        r.earned += v[M.earned] / PERILS;
        r.expected += k[3][index];
        r.reports += k[0][index];
        r.limited = Math.floor(r.reports / 11);
        const paid = k[1][index] * (0.85 + 0.08 * Math.sin(m.m + p));
        r.paid += paid;
        totals.paid += paid;
        totals.reports += k[0][index];
      }
    });
    totals.zero = Math.floor(totals.reports / 15);
    totals.due = totals.paid;
    totals.reported = totals.paid * 1.35;
    totals.eligible = totals.paid * 1.2;
    totals.share = totals.paid * 0.1;
    totals.capped = totals.paid * 0.04;
    totals.excess = totals.paid * 0.06;
    if (lineTotal(m, line)[M.claims] > 2 && m.m % 3 === 0)
      g.interviews.push({
        claim: { line },
        result: { day: Math.floor((m.m * 365) / 12) + 12 },
        assessment: { penalty: m.m % 2 === 0, saved: 230 + m.m * 5 },
        appeal: m.m % 4 === 0,
      });
    if (m !== all.at(-1)) g.months.push({ modules: moduleSnapshot(g) });
  }
  return totals.reports ? g : null;
}

export function trend(data, metric) {
  return metric.stack || metric.valuation ? data.months : data.rolling;
}
