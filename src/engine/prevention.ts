import { expectedLoss, limitOf } from "./coverage";
import type { Game, Person } from "./model";
import {
  initiative,
  publicCampaign,
  items,
  prices,
  durations,
  budgets,
  type Initiative,
} from "./initiatives";
import { cellsOf, expectation } from "./analytics";
import { groupKey, unpackKey } from "./cohorts";
import { activeMeasures, objectRisk, segmentShares, PERILS } from "./risk";
import { bikeTheft, stolenValue } from "./bikes";
import { seasonOn } from "./seasonality";
import { alertDays, weatherForecast, type Watch } from "./weather";
import { bonus } from "./systemStatus";
import { world, clamp, random } from "./core";
import { marketFrequency, baseFrequency } from "./formulas";
import { costPressure } from "./economy";
import { news, reput, cost } from "./posting";

// Source matches the Data Room. -1 = any, 0 = direct, positive = partner + 1.
export type Plan = {
  key: string;
  line: number;
  area: number;
  source: number;
  segment: number;
  weeks: number;
  budget: number;
  start: number;
  cap: number;
  // Only for three-day alerts. A reservation survives forecast revisions.
  watch?: number;
};
export type Loss = {
  day: number;
  line: number;
  area: number;
  source: number;
  segment: number;
  peril: number;
  amount: number;
};
type Observation = { claims: number; gross: number };
type Audience = Pick<Plan, "key" | "line" | "area" | "source" | "segment">;
type Exposure = Audience & { factor: number };
export type Run = Plan & {
  id: number;
  end: number;
  stopped: boolean;
  launched: boolean;
  finished: boolean;
  count: number;
  policies?: number;
  peak: number;
  strength: number;
  half: number;
  responded: number;
  setup: number;
  daily: number;
  spent: number;
  grants: number;
  unit: number;
  applications: number;
  members: Record<number, number>;
  allocation: Record<number, number>;
  saved: number;
  annual: Record<number, number>;
  credit: number;
  // Frozen at launch, so further repeats never weaken benefits already earned.
  fatigue?: number;
  exposures?: Exposure[];
  observed: Observation[];
};
export const defaultPlan = (g: Game, key: string): Plan => {
  const x = initiative[key],
    lines = Object.keys(x.targets);
  return {
    key,
    line: lines.length === 1 ? Number(lines[0]) : -1,
    area: -1,
    source: -1,
    segment: x.segment ?? -1,
    weeks: 8,
    budget: 1,
    start: g.day + 1,
    cap: 0,
  };
};
export const capacity = (g: Game) =>
  2 +
  Number(g.policies >= 25000 && g.teams[3].count >= 2) +
  bonus(g, "campaignSlot");
export const currentRuns = (g: Game) =>
  g.prevention.filter((r) => r.launched && (!r.finished || r.strength > 0));
export const campaignDays = (p: Plan) =>
  initiative[p.key].weather ? alertDays : p.weeks * 7;
export const endDay = (p: Plan) => p.start + campaignDays(p) - 1;
export function weatherPlan(
  g: Game,
  watch: Watch,
  area: number,
  rapid = true,
  budget = 1,
): Plan {
  if (rapid || watch.kind === "heat")
    return {
      ...defaultPlan(g, watch.kind + "Alert"),
      weeks: 0,
      start: watch.from,
      area,
      budget,
      watch: watch.id,
    };
  return {
    ...defaultPlan(g, watch.kind === "cold" ? "thaw" : "weather"),
    weeks: 2,
    area,
    budget,
  };
}
// In-force cover by province, distinct from the public advertising audience.
export function weatherExposure(g: Game, kind: Watch["kind"]) {
  const { targets } = initiative[kind + "Alert"];
  const rows = world.cities.map(() => {
    const row: number[] = [];
    for (const l of Object.keys(targets)) row[+l] = 0;
    return row;
  });
  for (const id of g.book) {
    const a = g.agents[id],
      terms = g.contracts[id];
    if (terms.wait && g.day - a.joined < g.p.waiting) continue;
    if (targets[a.line]?.some((k) => limitOf(terms, a.line, k) > terms.excess))
      rows[a.area][a.line] += a.count;
  }
  return rows;
}
// Public messages cross portfolio boundaries. Changing the sponsor cannot
// reserve a second broadcast or sidestep fatigue in the same community.
export const overlaps = (a: Plan, b: Plan) =>
  (["line", "area", "source", "segment"] as const).every(
    (k) =>
      a[k] < 0 ||
      b[k] < 0 ||
      a[k] === b[k] ||
      (k === "source" &&
        (publicCampaign(initiative[a.key]) ||
          publicCampaign(initiative[b.key]))),
  );
type Resident = Pick<Person, "area" | "line" | "segment">;
export function matchesPlan(
  p: Audience,
  a: Resident,
  source: number,
  peril?: number,
) {
  const targets = initiative[p.key].targets[a.line];
  return (
    !!targets &&
    (peril === undefined || targets.includes(peril)) &&
    (p.line < 0 || p.line === a.line) &&
    (p.area < 0 || p.area === a.area) &&
    (p.source < 0 || p.source === source) &&
    (p.segment < 0 || p.segment === a.segment)
  );
}
const ramp = (progress: number) => 1 - (1 - clamp(progress)) ** 1.8;
const recoveryDays = 52 * 7;
const restDays = (p: Plan) => (initiative[p.key].weather ? 21 : recoveryDays);
// A repeat the day after a full run reaches 25% of the same audience.
// Each past run recovers independently. Count only the delivered part of a
// cancelled campaign, and project earlier reservations until they launch.
function exposure(r: Run, start: number): Exposure {
  const { key, line, area, source, segment } = r;
  const rest = clamp((start - r.end - 1) / restDays(r));
  const delivered = r.stopped
    ? ramp((r.end - r.start + 1) / campaignDays(r))
    : 1;
  return {
    key,
    line,
    area,
    source: publicCampaign(initiative[key]) ? -1 : source,
    segment,
    factor: 1 - 0.75 * delivered * (1 - rest),
  };
}
function audienceReach(exposures: Exposure[], a: Resident, source: number) {
  let reach = 1;
  for (const e of exposures) if (matchesPlan(e, a, source)) reach *= e.factor;
  return reach;
}
// Strength in the interface is an audience-weighted average. Apply each
// audience's actual response to its losses and customer decisions.
function relativeReach(r: Run, a: Resident, source: number) {
  return r.exposures?.length
    ? audienceReach(r.exposures, a, source) / (r.fatigue ?? 1)
    : 1;
}
// Public advertising follows the resident across insurers and renewals.
export function publicReach(r: Run, a: Resident, k: number) {
  return initiative[r.key].type === 0 && matchesPlan(r, a, r.source, k)
    ? relativeReach(r, a, r.source)
    : 0;
}
function protectionReach(r: Run, a: Person, source: number, k: number) {
  if (initiative[r.key].type === 0) return publicReach(r, a, k);
  return a.owner === 0 &&
    r.members[a.id] === source &&
    a.joined <= r.start &&
    matchesPlan(r, a, source, k)
    ? relativeReach(r, a, source)
    : 0;
}
// Apply the same marginal reductions and caps to a quote, a live loss and
// the corresponding population and competitor estimates.
export function reducedRisk(
  f: number,
  s: number,
  x: Initiative,
  reach: number,
) {
  return {
    freq: Math.max(0.6, f * (1 - x.freq * reach)),
    sev: Math.max(0.65, s * (1 - x.sev * reach)),
  };
}
export const projectedReach = (d: number, length: number, half: number) =>
  d <= length ? ramp(d / length) : 0.5 ** ((d - length) / (7 * half));
export function forecastStrength(r: Run, today: number, day: number) {
  if (initiative[r.key].weather)
    return !r.finished && day >= r.start && day <= r.end ? r.peak : 0;
  const power = r.finished
    ? r.strength * 0.5 ** ((day - today) / (7 * r.half))
    : r.peak * projectedReach(day - r.start + 1, r.weeks * 7, r.half);
  return day > r.end && power < r.peak / 128 ? 0 : power;
}
function problem(g: Game, p: Plan) {
  const x = initiative[p.key];
  if (
    !Object.hasOwn(initiative, p.key) ||
    (x.weather
      ? p.weeks !== 0 ||
        p.area < 0 ||
        p.source !== -1 ||
        p.segment !== -1 ||
        p.cap !== 0 ||
        p.line !== defaultPlan(g, p.key).line ||
        !Number.isSafeInteger(p.watch)
      : !durations.includes(p.weeks) || p.watch !== undefined) ||
    ![p.start, p.line, p.area, p.source, p.budget, p.segment, p.cap].every(
      Number.isSafeInteger,
    ) ||
    p.start < g.day ||
    endDay(p) > g.p.years * 365 ||
    p.area < -1 ||
    p.area >= world.cities.length ||
    p.budget < 0 ||
    p.budget >= budgets.length ||
    p.segment < -1 ||
    p.segment > 3 ||
    (x.interest && p.source !== -1) ||
    p.source < -1 ||
    p.source > world.partners.length ||
    p.cap < 0 ||
    (p.line === -1
      ? Object.keys(x.targets).length === 1 || p.segment >= 0
      : !x.targets[p.line]) ||
    (x.segment !== undefined && x.segment !== p.segment)
  )
    return "Choose an eligible audience and dates within the game.";
  if (x.weather) {
    if (
      !g.prevention.some((r) => r === p) &&
      !weatherForecast(g).some(
        (w) =>
          w.id === p.watch &&
          w.kind === x.weather &&
          w.areas.includes(p.area) &&
          w.from === p.start,
      )
    )
      return "Choose a current warning on the country map.";
    if (
      g.prevention.some(
        (r) =>
          r !== p &&
          r.watch === p.watch &&
          r.area === p.area &&
          (!r.stopped || r.launched),
      )
    )
      return "This province already has an alert for that warning.";
  }
  const pending = g.prevention.filter(
    (r) => r !== p && !r.finished && r.start <= endDay(p) && r.end >= p.start,
  );
  if (
    pending.some(
      (r) =>
        overlaps(r, p) &&
        (r.key === p.key ||
          (x.weather &&
            initiative[r.key].weather &&
            Object.entries(x.targets).some(([line, ks]) =>
              ks.some((k) => initiative[r.key].targets[+line]?.includes(k)),
            ))),
    )
  )
    return "This campaign already covers part of that audience on those dates.";
  for (const day of [p.start, ...pending.map((r) => r.start)])
    if (
      pending.filter((r) => r.start <= day && r.end >= day).length >=
      capacity(g)
    )
      return "No campaign slot available on these dates.";
  return "";
}
export function quotePlan(g: Game, p: Plan) {
  return calculateQuote(g, p, false);
}

// Catalogue cards use the planner's automatic grant limit, without projecting
// a year of claims or building a launch roster for every initiative.
export function catalogueEstimate(g: Game, p: Plan) {
  const { count, total, half, peak } = calculateQuote(
    g,
    initiative[p.key].weather ? p : { ...p, cap: Number.MAX_SAFE_INTEGER },
    true,
  );
  return { count, total, half, peak };
}

function calculateQuote(g: Game, p: Plan, costOnly: boolean) {
  const x = initiative[p.key],
    length = campaignDays(p),
    duration = durations.indexOf(p.weeks);
  const previous = g.prevention
    .filter((r) => !r.stopped || r.launched)
    .filter((r) => r.key === p.key && r.start < p.start && overlaps(p, r));
  const recent = previous.filter((r) => r.end + restDays(r) >= p.start);
  const exposures = recent.map((r) => exposure(r, p.start));
  let recovered = recent.reduce(
    (day, r) => Math.max(day, r.end + restDays(r) + 1),
    p.start,
  );
  // A later booking for the same audience can postpone the first fresh slot.
  if (recent.length) {
    const booked = g.prevention
      .filter(
        (r) =>
          r !== p &&
          !r.finished &&
          r.key === p.key &&
          r.start >= p.start &&
          overlaps(r, p),
      )
      .sort((a, b) => a.start - b.start);
    for (const r of booked) {
      if (r.start >= recovered + length) break;
      recovered = Math.max(recovered, r.end + restDays(r) + 1);
    }
  }
  const allocation: Record<number, number> = {},
    members: Record<number, number> = {};
  let count = 0,
    reached = 0,
    repeated = 0,
    annualLoss = 0;
  // Group by overlapping campaigns so a year of marginal savings can be
  // projected per combination rather than per household per day.
  const pools = new Map<
    string,
    {
      line: number;
      slot: number;
      loss: number;
      reach: number;
      prior: { run: Run; ratio: number }[];
    }
  >();
  const existing = currentRuns(g).filter((r) => r !== p && overlaps(r, p));
  const funded = previous.filter(
    (r) => r.grants > 0 && r.end + 7 * r.half * 7 >= p.start,
  );
  for (const id of costOnly && publicCampaign(x) ? [] : g.book) {
    const a = g.agents[id],
      terms = g.contracts[id],
      partner = terms.partner ?? -1;
    if (!matchesPlan(p, a, partner + 1)) continue;
    if (
      x.unit &&
      (funded.some(
        (r) => r.members[id] === partner + 1 && a.joined <= r.start,
      ) ||
        (x.equipment &&
          activeMeasures(terms, a.line, a.segment).some(
            (m) => m.id === x.equipment,
          )))
    )
      continue;
    if (!costOnly) {
      const key = groupKey(a.line, cellsOf(a, partner));
      allocation[key] = (allocation[key] ?? 0) + a.count;
      if (!publicCampaign(x)) members[id] = partner + 1;
    }
    count += a.count;
    const reach = audienceReach(exposures, a, partner + 1);
    reached += reach * a.count;
    if (reach < 1) repeated += a.count;
    if (costOnly || (!x.freq && !x.sev)) continue;
    const e = expectation(
        g.p,
        a,
        terms,
        marketFrequency(g.seed, a.line, g.period),
      ),
      base = objectRisk(terms, a),
      current = objectRisk(terms, a, g.trends, g.day);
    for (const k of x.targets[a.line]) {
      const trend = base.weights[k] * base.sev[k];
      const loss =
        a.count *
        e.cost[k] *
        (trend ? (current.weights[k] * current.sev[k]) / trend : 1) *
        (bikeTheft(a.line, k) ? 1 : 1 + costPressure(g, a.line) / 100);
      annualLoss += loss;
      const prior = existing
        .map((run) => ({ run, ratio: protectionReach(run, a, partner + 1, k) }))
        .filter(({ ratio }) => ratio > 0);
      const slot = a.segment * PERILS + k;
      const group =
        a.line +
        ":" +
        slot +
        ":" +
        reach +
        ":" +
        prior.map(({ run, ratio }) => run.id + "/" + ratio).join(",");
      const pool = pools.get(group) ?? {
        line: a.line,
        slot,
        loss: 0,
        reach,
        prior,
      };
      pool.loss += loss;
      pools.set(group, pool);
    }
  }
  const policies = count;
  if (publicCampaign(x)) {
    // The portfolio is an accounting and evaluation filter only. The same ad
    // costs the same before launch, after launch and across sponsor books.
    count = reached = repeated = 0;
    const lines = Object.keys(x.targets)
      .map(Number)
      .filter((l) => p.line < 0 || p.line === l);
    for (const line of lines)
      world.cities.forEach(({ share }, area) => {
        segmentShares[line].forEach((weight, segment) => {
          const resident = { line, area, segment };
          if (!matchesPlan(p, resident, p.source)) return;
          // Each household shops for one main line. Round the market only
          // after summing segments, retaining the older safety ad tariffs.
          const population = g.p.population * share * weight;
          const n = x.interest
            ? population / world.lines.length
            : Math.round(population / lines.length);
          const reach = audienceReach(exposures, resident, p.source);
          count += n;
          reached += n * reach;
          if (reach < 1) repeated += n;
        });
      });
    if (x.interest && count) {
      reached *= Math.round(count) / count;
      count = Math.round(count);
      repeated = Math.round(repeated);
    }
    // Allocate pre-launch spend across the potential direct customer mix.
    if (!costOnly && !policies && p.source <= 0 && count) {
      let samples = 0;
      for (const a of g.agents) {
        if (!matchesPlan(p, a, 0)) continue;
        const key = groupKey(a.line, cellsOf(a));
        allocation[key] = (allocation[key] ?? 0) + 1;
        samples++;
      }
      for (const key of Object.keys(allocation))
        allocation[+key] *= count / samples;
    }
  }
  const [fixed, rate] = x.weather
    ? [350, (0.15 * 7) / alertDays]
    : x.type === 4 && p.area < 0
      ? [5000, 250]
      : prices[x.type];
  const intensity = [0.5, 1, 1.75, 3][p.budget] * g.p.campaignCost;
  const setup = fixed * intensity,
    daily = ((rate * intensity * count) / 7000) * (1 - bonus(g, "outreach"));
  const unit = x.unit
    ? Math.max(
        1,
        Math.round(x.unit * (1 - bonus(g, "grant")) * g.p.campaignCost),
      )
    : 0;
  const fatigue = count ? reached / count : 1;
  const scale =
    (x.weather ? 1 : [0.45, 0.7, 1, 1.1, 1.15][duration]) *
    [0.65, 1, 1.3, 1.55][p.budget] *
    fatigue *
    g.p.campaignReach *
    (1 +
      (p.segment >= 0 || (p.source >= 0 && !publicCampaign(x)) || p.area >= 0
        ? bonus(g, "targeting")
        : 0));
  const half =
    x.half *
    (x.weather ? 1 : [0.6, 0.8, 1, 1.2, 1.4][duration]) *
    g.p.campaignLife *
    (1 + bonus(g, "memory"));
  const demand =
    unit && count ? Math.max(1, Math.round(count * 0.12 * scale)) : 0;
  const participants = unit ? Math.min(demand, Math.floor(p.cap / unit)) : 0;
  const peak = count ? scale * (unit ? participants / demand : 1) : 0;
  const total = setup + daily * length + participants * unit;
  let saved = 0;
  for (
    let d = 1;
    !costOnly &&
    d <= Math.min(x.weather ? length : 365, 1 + g.p.years * 365 - p.start);
    d++
  ) {
    const average = peak * (x.weather ? 1 : projectedReach(d, length, half));
    const rates = seasonOn(p.start + d - 1);
    for (const { line, slot, loss, reach, prior } of pools.values()) {
      const s = average * (reach / fatigue);
      let f = 1,
        v = 1;
      for (const { run: r, ratio } of prior) {
        const t = p.start + d - 1,
          prev = initiative[r.key];
        const power = forecastStrength(r, g.day, t);
        ({ freq: f, sev: v } = reducedRisk(f, v, prev, (power * ratio) / 100));
      }
      const after = reducedRisk(f, v, x, s / 100);
      saved +=
        (loss / 365) * rates[line][slot] * (f * v - after.freq * after.sev);
    }
  }
  const error =
    problem(g, p) ||
    (!count || (!policies && p.source > 0)
      ? "No eligible policies. Check the portfolio, equipment and previous grants."
      : unit && !participants
        ? "Increase the subsidy limit to fund at least one grant."
        : g.cash < setup
          ? "Insufficient cash for preparation."
          : "");
  return {
    count,
    policies,
    annualLoss,
    allocation,
    members,
    peak,
    half,
    setup,
    daily,
    unit,
    demand,
    participants,
    scale,
    total,
    saved,
    error,
    fatigue,
    repeated,
    recovered,
    exposures,
  };
}
export function schedule(g: Game, p: Plan): boolean {
  if (p.start <= g.day || problem(g, p)) return false;
  const q = quotePlan(g, p);
  if (q.error) return false;
  g.prevention.push(plannedRun(g, p, q));
  return true;
}

export function plannedRun(
  g: Game,
  p: Plan,
  q: ReturnType<typeof quotePlan>,
): Run {
  return {
    ...p,
    id: g.prevention.length + 1,
    end: endDay(p),
    launched: false,
    stopped: false,
    finished: false,
    count: q.count,
    policies: q.policies,
    fatigue: q.fatigue,
    peak: q.peak,
    strength: 0,
    half: q.half,
    responded: 0,
    setup: q.setup,
    daily: q.daily,
    unit: q.unit,
    applications: 0,
    grants: 0,
    spent: 0,
    saved: 0,
    annual: {},
    credit: 0,
    members: {},
    allocation: {},
    observed: Array.from({ length: 3 }, () => ({ claims: 0, gross: 0 })),
  };
}
function observe(r: Run, l: Loss, index: number) {
  if (!matchesPlan(r, l, l.source, l.peril)) return;
  r.observed[index].claims++;
  r.observed[index].gross += l.amount;
}
export function recordLoss(
  g: Game,
  a: Person,
  peril: number,
  amount: number,
  partner: number,
) {
  const l = {
    day: g.day,
    line: a.line,
    area: a.area,
    source: partner + 1,
    segment: a.segment,
    peril,
    amount,
  };
  g.recentLosses.push(l);
  for (const r of g.prevention)
    if (r.launched && g.day <= r.end + campaignDays(r))
      observe(r, l, r.finished ? 2 : 1);
}
function event(g: Game, r: Run, message: string) {
  const label = initiative[r.key].name + " · " + message;
  news(g, label);
  (g.journal ??= { entries: [], days: [] }).entries.push({ day: g.day, label });
}
function finish(g: Game, r: Run) {
  r.finished = true;
  if (initiative[r.key].weather) r.strength = 0;
  r.allocation = {};
  if (!r.strength) r.members = {};
  if (!r.stopped) {
    const x = initiative[r.key];
    event(
      g,
      r,
      !x.freq && !x.sev
        ? "Completed"
        : "Completed · €" +
            Math.round(r.saved).toLocaleString("en-GB") +
            " estimated claims avoided so far",
    );
    if (
      !x.interest &&
      (x.rep || r.grants) &&
      r.count >= 500 &&
      r.weeks >= 4 &&
      r.responded >= 1
    ) {
      const area = r.area < 0 ? "Valdoria" : world.cities[r.area].name;
      g.marketNews.headlines.unshift({
        day: g.day,
        title: x.name + " reaches " + area,
        moves: "",
        gain: 0,
        article:
          "The insurer has completed a " +
          r.weeks +
          "-week campaign covering " +
          r.count.toLocaleString("en-GB") +
          " policies. " +
          (r.grants ? r.grants + " grants were paid. " : "") +
          "The initiative focused on " +
          (r.line < 0
            ? "community prevention"
            : world.lines[r.line].toLowerCase() + " customers") +
          " in " +
          area +
          ".",
      });
      g.marketNews.headlines.length = Math.min(
        12,
        g.marketNews.headlines.length,
      );
      if (x.type === 4) {
        const before = g.rep;
        reput(g, 0.15 * (r.fatigue ?? 1));
        r.credit += g.rep - before;
      }
    }
  }
}
export function stop(g: Game, id: number): boolean {
  const r = g.prevention.find((r) => r.id === id);
  if (!r || r.finished) return false;
  r.stopped = true;
  r.end = g.day;
  finish(g, r);
  return true;
}
function spend(g: Game, r: Run, amount: number) {
  cost(g, amount, items[initiative[r.key].type]);
  r.spent += amount;
  g.impact.current.campaignSpend =
    (g.impact.current.campaignSpend ?? 0) + amount;
  const direct = (g.month.direct ??= {});
  for (const [key, n] of Object.entries(r.allocation)) {
    const k = +key,
      share = (amount * n) / (r.policies || r.count),
      line = g.lines[unpackKey(k).product];
    direct[k] = (direct[k] ?? 0) + share;
    line.prevention = (line.prevention ?? 0) + share;
  }
}
export function advancePrevention(g: Game) {
  liveIndex.delete(g);
  while (g.recentLosses.length && g.recentLosses[0].day < g.day - 112)
    g.recentLosses.shift();
  for (const r of g.prevention) {
    if (g.day < r.start || (r.finished && !r.strength)) continue;
    const x = initiative[r.key];
    if (!r.launched) {
      // Refresh the quote against the actual in-force book at the scheduled start.
      const q = quotePlan(g, r);
      if (q.error) {
        stop(g, r.id);
        event(g, r, "Cancelled · " + q.error);
        continue;
      }
      const rng = {
        rng:
          (g.seed ^
            Math.imul(g.day, 0x9e3779b1) ^
            Math.imul(initiativeIndex(r.key), 0x85ebca6b)) >>>
            0 || 1,
      };
      const response = 1 + (random(rng) - 0.5) * (0.4 - bonus(g, "forecast"));
      const applications = q.unit
        ? Math.max(1, Math.round(q.demand * response))
        : 0;
      Object.assign(r, {
        launched: true,
        fatigue: q.fatigue,
        exposures: q.exposures,
        members: q.members,
        count: q.count,
        policies: q.policies,
        half: q.half,
        setup: q.setup,
        daily: q.daily,
        unit: q.unit,
        allocation: q.allocation,
        applications,
        responded: response,
        peak:
          q.scale *
          (q.unit
            ? Math.min(applications, Math.floor(r.cap / q.unit)) / q.demand
            : response),
      });
      for (const l of g.recentLosses)
        if (l.day >= r.start - campaignDays(r)) observe(r, l, 0);
      event(g, r, "Started");
    }
    const old = r.strength;
    if (!r.finished) {
      const progress = x.weather
        ? 1
        : ramp((g.day - r.start + 1) / campaignDays(r));
      const grants = r.unit
        ? Math.min(
            Math.floor(r.cap / r.unit),
            Math.round(r.applications * progress),
          )
        : 0;
      spend(
        g,
        r,
        (g.day === r.start ? r.setup : 0) +
          r.daily +
          (grants - r.grants) * r.unit,
      );
      r.grants = grants;
      r.strength =
        r.peak *
        (r.unit
          ? grants / Math.min(Math.floor(r.cap / r.unit), r.applications)
          : progress);
    } else {
      r.strength *= 0.5 ** (1 / (7 * r.half));
      if (r.strength < r.peak / 128) {
        r.strength = 0;
        r.members = {};
      }
    }
    if (x.rep) {
      const before = g.rep;
      reput(
        g,
        r.strength > old
          ? x.rep * (r.strength - old) * Math.min(1, r.count / 1000)
          : old
            ? r.credit * (r.strength / old - 1)
            : 0,
      );
      r.credit = r.strength ? Math.max(0, r.credit + g.rep - before) : 0;
    }
  }
}
const initiativeIndex = (key: string) =>
  Object.keys(initiative).indexOf(key) + 1;
export function closePrevention(g: Game) {
  for (const r of g.prevention)
    if (!r.finished && r.end === g.day) finish(g, r);
}
// Cache only references, never persistent state. Rebuild on every day or reload.
const liveIndex = new WeakMap<Game, { day: number; lines: Run[][] }>();
function live(g: Game, line: number) {
  let index = liveIndex.get(g);
  if (!index || index.day !== g.day) {
    const runs = currentRuns(g);
    index = {
      day: g.day,
      lines: world.lines.map((_, l) =>
        runs.filter(
          (r) => (r.line < 0 || r.line === l) && initiative[r.key].targets[l],
        ),
      ),
    };
    liveIndex.set(g, index);
  }
  return index.lines[line];
}
export function customerEffect(
  g: Game,
  a: Person,
  partner: number,
  field: "complaints" | "retention" | "acquisition" | "interest",
) {
  let effect = 0;
  for (const r of live(g, a.line))
    if (r.strength && matchesPlan(r, a, partner + 1))
      effect +=
        ((initiative[r.key][field] ?? 0) *
          r.strength *
          relativeReach(r, a, partner + 1)) /
        100;
  return Math.min(
    effect,
    field === "interest" ? 1 : field === "complaints" ? 0.3 : 0.1,
  );
}

// The existing annual shopping draw happens before a direct offer. A rival
// can win the shopper even when we have no product or local office.
export function shoppingChance(g: Game, a: Person) {
  return a.owner < 0
    ? clamp(g.p.populationGrowth * (1 + customerEffect(g, a, -1, "interest")))
    : 1;
}
// Apply campaigns after contractual measures. Sequential marginal attribution
// prevents two campaigns taking credit for the same avoided loss.
export function protection(
  g: Game,
  a: Person,
  k: number,
  hazard: boolean,
  estimate?: {
    weight: number;
    severity: number;
    damage: number;
    fraud: number;
    exposure: number;
  },
) {
  const terms = g.contracts[a.id],
    source = (terms?.partner ?? -1) + 1;
  let freq = 1,
    sev = 1;
  for (const r of live(g, a.line)) {
    const ratio = protectionReach(r, a, source, k);
    if (!r.strength || !ratio) continue;
    const x = initiative[r.key];
    if (
      (!x.freq && !x.sev) ||
      (x.equipment &&
        activeMeasures(terms, a.line, a.segment).some(
          (m) => m.id === x.equipment,
        ))
    )
      continue;
    // A timely warning is designed for the event itself. General campaigns
    // retain only part of their usual effect in a catastrophe.
    const reach =
      (r.strength * ratio * (hazard && !x.weather ? 0.35 : 1)) / 100;
    const { freq: f, sev: s } = reducedRisk(freq, sev, x, reach);
    if (estimate && a.owner === 0 && matchesPlan(r, a, source, k)) {
      const p = g.p,
        l = a.line;
      const mean =
        p["sev" + l] *
        (1 + costPressure(g, l) / 100) *
        a.local.severity[k] *
        terms.cover *
        a.value *
        estimate.damage *
        estimate.severity;
      const fraud = Math.min(
        1,
        estimate.fraud *
          (terms.proof ? p.proofFraud : 1) *
          (terms.frame && l === 2 ? p.frameFraud : 1),
      );
      const paid = (v: number) =>
        bikeTheft(l, k)
          ? expectedLoss(
              terms,
              l,
              k,
              stolenValue(a, estimate.severity * v, terms.insuredValue) *
                terms.cover,
              p.sigma,
            )
          : (1 - fraud) * expectedLoss(terms, l, k, mean * v, p.sigma) +
            fraud *
              expectedLoss(terms, l, k, mean * v * p.severityFraud, p.sigma);
      const saved =
        estimate.exposure *
        baseFrequency(p, a, terms) *
        estimate.weight *
        (freq * paid(sev) - f * paid(s));
      r.saved += saved;
      r.annual[g.period] = (r.annual[g.period] ?? 0) + saved;
      const impact = g.impact.current;
      impact.campaignSaved = (impact.campaignSaved ?? 0) + saved;
    }
    freq = f;
    sev = s;
  }
  return { freq, sev };
}
