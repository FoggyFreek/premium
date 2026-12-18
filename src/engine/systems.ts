import config from "../config/systems.json";
import { onboardingOutput } from "./hr";
import world from "../config/world.json";
import { type Game, clamp, random, skill } from "./model";
import { studyLength, type Dim, type Focus } from "./analytics";
import { complain, cost, news, reput } from "./actions";

// Research and development: four ICT systems, their technical debt and the
// development backlog that improves them. Projects live in config/systems.json.
export const systems = config.systems;
export const POLICY = 0,
  FRAUD = 1,
  ARCHITECTURE = 2,
  WAREHOUSE = 3;
export const ictTeam = world.teams.indexOf("Product & ICT");
const QUARTER = 365 / 4,
  BASE_QUALITY = 20,
  BASE_MOOD = 70;

export type Project = {
  id: string;
  system: number;
  name: string;
  info: string;
  requires: string[];
  weeks: number;
  cost: number;
  difficulty: number;
  quality: number;
  debt?: number;
  effects: Record<string, number>;
  unlocks?: string;
  col: number;
  row: number;
};
export const projects = config.projects as unknown as Project[];
// A refactoring sprint can be repeated. It pays off debt instead of adding a capability.
const sprints: Project[] = systems.map((s, i) => ({
  ...config.refactor,
  id: "refactor" + i,
  system: i,
  name: s.name + " maintenance sprint",
  info: "Developers clean up old code and upgrade outdated parts. It adds no new features.",
  requires: [],
  effects: {},
  col: -1,
  row: -1,
}));
const catalogue = new Map([...projects, ...sprints].map((x) => [x.id, x]));
export const projectById = (id: string) => catalogue.get(id);
export const isSprint = (id: string) => id.startsWith("refactor");

export type Outage = {
  kind: "intake" | "claims" | "policy" | "fraud" | "breach" | "ransomware" | "workplace" | "data";
  start: number;
  end: number;
  helped: boolean;
};
export type Delivery = { id: string; ok: boolean; chance: number };
export function createSystems(seed: number) {
  // A separate random stream keeps markets, claims and customers unchanged by a roadmap.
  const rng = { rng: (seed ^ 0x5bd1e995) >>> 0 || 1 };
  for (let i = 0; i < 4; i++) random(rng);
  const list = systems.map((s) => ({
    quality: s.quality,
    debt: 8 + 10 * random(rng),
    outage: null as Outage | null,
  }));
  return {
    rng: rng.rng,
    quarter: 0,
    systems: list,
    sprintCapacity: 100,
    backlog: [] as string[],
    active: null as { id: string; effort: number; work: number; delay: number } | null,
    history: [] as { id: string; day: number; delay: number; effects: string[]; unlocked: string[] }[],
    blocked: "",
    // A prepaid plan from an older save finishes under its original rules.
    plan: null as { projects: string[]; effort: number; day: number } | null,
    // Developer-weeks worked this quarter.
    worked: 0,
    // Policy-years held in the archives; old records expire after ten years.
    records: 0,
    done: {} as Record<string, number>,
    fails: {} as Record<string, number>,
    last: null as { quarter: number; results: Delivery[]; paid: number } | null,
    disruptions: [] as { day: number; system: number; kind: Outage["kind"] }[],
  };
}

export const quarterOf = (day: number) =>
  day < 1
    ? 0
    : Math.floor((day - 1) / 365) * 4 + Math.floor((((day - 1) % 365) * 4) / 365);
export const quarterLabel = (q: number) => "Q" + ((q % 4) + 1) + " " + (2025 + Math.floor(q / 4));
// Last day on which the quarter's roadmap is worked on.
const quarterEnd = (q: number) =>
  Math.floor(q / 4) * 365 + Math.ceil((((q % 4) + 1) * 365) / 4);
export const daysLeft = (g: Game) => Math.max(0, quarterEnd(g.rd.quarter) - g.day);

// ---- Effects of delivered projects ---------------------------------------
export function bonus(g: Game, key: string) {
  let n = 0;
  for (const id in g.rd.done) n += catalogue.get(id)?.effects[key] ?? 0;
  return n;
}
export type Feature = "mart" | "segments" | "archive" | "radar";
export const hasFeature = (g: Game, f: Feature) =>
  projects.some((x) => x.unlocks === f && g.rd.done[x.id] !== undefined);
export const featureProject = (f: Feature) => projects.find((x) => x.unlocks === f)!;
// Data room splits that need a project first; product and province are always there.
export const dimFeature: Partial<Record<Dim, Feature>> = {
  object: "mart",
  peril: "mart",
  channel: "segments",
  age: "segments",
  partner: "segments",
};
export const dimReady = (g: Game, d: Dim) => !dimFeature[d] || hasFeature(g, dimFeature[d]);
export const focusReady = (g: Game, f: Focus) =>
  ((f.segment < 0 && f.peril < 0) || hasFeature(g, "mart")) &&
  ((!f.multi?.channel && !f.multi?.age && !f.multi?.partner && f.channel < 0 && f.age < 0 && (f.partner ?? -1) < 0) || hasFeature(g, "segments"));
export const studyDays = (g: Game) =>
  Math.ceil(studyLength(g.p, skill(g, 3)) * (1 - bonus(g, "study")) * (g.office === 3 && g.day >= g.growthStart ? 0.65 : 1));
export const partnerWork = (g: Game) => g.offers.filter(o => o.analysis > 0).length;
export const studySlots = (g: Game) =>
  Math.max(0, g.teams[3].count * (1 + bonus(g, "slots")) - partnerWork(g));
const points = (n: number) => Math.round(100 * n) + "%";
const effectText: Record<string, (n: number, g: Game) => string> = {
  outreach: (n) => "−" + points(n) + " campaign distribution costs",
  grant: (n) => "−" + points(n) + " cost per prevention grant",
  campaignSlot: (n) => "+" + n + " concurrent campaign slot",
  targeting: (n) => "+" + points(n) + " reach for targeted campaigns",
  forecast: (n) => "Campaign participation uncertainty falls to ±" + points((0.4 - n) / 2),
  memory: (n) => "+" + points(n) + " campaign half-life",
  predict: (n) => "Prevention recommendations up to " + n + " days before a trend starts",
  leads: (n) => "+" + points(n) + " chance to win or keep a customer",
  instant: (_, g) => "Claims under €" + g.p.instant + " paid the same day",
  detect: (n, g) => "+" + (100 * n * g.p.system).toFixed(0) + " pts fraud detection",
  flags: (n) => "−" + points(n) + " mistaken fraud flags",
  ring: (n) => "−" + points(n) + " extra fraud from organised rings",
  deter: (n) => "−" + points(n) + " fraud attempts",
  secure: (n) => "−" + points(n) + " risk of a cyber or workplace disruption",
  contain: (n) => "−" + points(n) + " damage from a data breach",
  mood: (n) => "+" + n + " staff satisfaction",
  effort: (n) => "−" + points(n) + " work on later projects",
  success: (n) => "+" + points(n) + " chance of success on later projects",
  stability: (n) => "−" + points(n) + " debt growth in all systems",
  scale: (n) => "+" + points(n) + " data capacity in all systems",
  resilience: (n) => "−" + points(n) + " disruption length",
  study: (n) => "Studies finish " + points(n) + " sooner",
  slots: (n) => "+" + n + " study at a time per analyst",
};
const featureText: Record<Feature, string> = {
  mart: "Data room: splits by object type and peril, claims matrix",
  segments: "Data room: splits by channel, age and source book, partner portfolios",
  archive: "Data room: periods beyond 12 months",
  radar: "Data room: trend radar",
};
// What a project brings, for display. Derived from the same values the engine uses.
export function gains(g: Game, x: Project, quality = x.quality, debt = x.debt ?? 10) {
  const list = Object.entries(x.effects).map(([k, n]) =>
    k.startsWith("team")
      ? "+" + points(n) + " " + world.teams[+k.slice(4)].toLowerCase() + " efficiency"
      : effectText[k](n, g),
  );
  if (x.unlocks) list.unshift(featureText[x.unlocks as Feature]);
  return [...list, "+" + quality + " quality", "−" + debt + " debt"];
}

// ---- Load and performance ------------------------------------------------
// Data volume: policies in force plus part of the archive.
export const volume = (g: Game) => g.policies + g.p.rdArchive * g.rd.records;
export const capacityOf = (g: Game, i: number) =>
  g.p.rdVolume * 2 ** ((g.rd.systems[i].quality - BASE_QUALITY) / 20) * (1 + bonus(g, "scale"));
export const loadOf = (g: Game, i: number) => volume(g) / capacityOf(g, i);
// A system keeps its speed up to full capacity and slows down beyond it.
export const performanceOf = (g: Game, i: number) => clamp(loadOf(g, i) ** -0.5, 0.4, 1);
export const outageOf = (g: Game, i: number) => g.rd.systems[i].outage;
const down = (g: Game, i: number, ...kinds: Outage["kind"][]) =>
  kinds.includes(outageOf(g, i)?.kind as Outage["kind"]);
// An incident already in progress when an old save is loaded keeps its original effects.
function architectureIncident(g: Game) {
  const o = outageOf(g, ARCHITECTURE);
  return o && o.start >= g.cyberStart && g.day < o.end ? o : null;
}
export const networkDown = (g: Game) => architectureIncident(g)?.kind === "workplace";
export function cyberOutage(g: Game) {
  const o = architectureIncident(g);
  return o?.kind === "breach" || o?.kind === "ransomware" ? o : null;
}
// Derive the first recovery milestone from the live deadline, including hotfixes.
export function operationsResume(g: Game) {
  const o = cyberOutage(g);
  if (!o) return 0;
  return o.kind === "breach" ? Math.ceil((o.start + o.end) / 2) : o.end;
}
export const operationsPaused = (g: Game) => g.day < operationsResume(g);
export const intakeDown = (g: Game) => operationsPaused(g) || down(g, POLICY, "intake", "policy");
export const fraudDown = (g: Game) => !!cyberOutage(g) || !!outageOf(g, FRAUD);
export function dataOutage(g: Game) {
  const local = outageOf(g, WAREHOUSE), cyber = cyberOutage(g);
  return local && local.end > (cyber?.end ?? 0) ? local : cyber;
}
export const dataDown = (g: Game) => !!dataOutage(g);
export const analysisPaused = (g: Game) => dataDown(g) || (networkDown(g) && g.day % 2 === 0);

// 70 is neutral: above it fewer people resign and work goes faster.
export function satisfaction(g: Game) {
  const list = g.rd.systems,
    office = list[ARCHITECTURE],
    others = (list[POLICY].debt + list[FRAUD].debt + list[WAREHOUSE].debt) / 3;
  return clamp(
    BASE_MOOD +
      bonus(g, "mood") -
      0.5 * Math.max(0, office.debt - 25) -
      0.25 * Math.max(0, others - 35) -
      30 * (1 - performanceOf(g, ARCHITECTURE)) -
      10 * list.filter((s) => s.outage).length,
    5,
    100,
  );
}
export const attrition = (g: Game) => 2 ** ((BASE_MOOD - satisfaction(g)) / 30);
// Output per employee relative to the basic systems every company starts with.
export function efficiency(g: Game, team: number) {
  let n = (1 + bonus(g, "team" + team)) * (1 + (satisfaction(g) - BASE_MOOD) / 400);
  if (team === 0 || team === 1 || team === 4) n *= performanceOf(g, POLICY);
  if (team === 2) n *= performanceOf(g, FRAUD);
  if (team === 3) n *= performanceOf(g, WAREHOUSE);
  if (team === 1 && down(g, POLICY, "claims", "policy")) n *= 0.3;
  if (down(g, ARCHITECTURE, "workplace")) n *= team === 1 && networkDown(g) ? 0.5 : 0.55;
  if (down(g, ARCHITECTURE, "breach", "ransomware")) n *= 0.85;
  return n * onboardingOutput(g, team);
}
// Fraud detection in scoring levels; an overloaded system skips part of its checks.
export const fraudLevel = (g: Game) =>
  fraudDown(g) ? 0 : (g.p.rdChecks + bonus(g, "detect")) * performanceOf(g, FRAUD) * (networkDown(g) ? 0.5 : 1);
export const fraudFactors = (g: Game) => ({
  deter: 1 - bonus(g, "deter"),
  ring: 1 - bonus(g, "ring"),
  flags: 1 - bonus(g, "flags"),
});
export const upkeep = (g: Game) =>
  Object.keys(g.rd.done).reduce((s, id) => s + (catalogue.get(id)?.cost ?? 0), 0) *
  g.p.maintenance;

// ---- Team output and legacy quarterly planning ----------------------------
export function employeeCapacity(g: Game, team: number) {
  const t = g.teams[team];
  return (
    Math.max(0.2, 1 + g.p.productivity * (t.skill - 3)) *
    (1 - t.sick) *
    efficiency(g, team)
  );
}

export const sprintLimits = { min: 10, max: 150 } as const;
const fullSprintDemand = 0.85;
const sprintShare = (g: Game) => g.rd.plan ? 1 : g.rd.sprintCapacity / 100;
export const sprintWorkload = (g: Game) =>
  (fullSprintDemand * sprintShare(g)) / employeeCapacity(g, ictTeam);

// Recommend whole percentage points without ever moving the player's slider.
export const sprintTarget = (g: Game) => Math.min(0.85, g.p.load);
export function safeSprintCapacity(g: Game) {
  if (!g.teams[ictTeam].count) return null;
  const capacity = employeeCapacity(g, ictTeam);
  const safe = Math.floor(100 * capacity * (sprintTarget(g) / fullSprintDemand));
  return safe < sprintLimits.min ? null : Math.min(sprintLimits.max, safe);
}

// Developer-weeks the ICT team delivers in one day at its current size, skill and health.
function fullWeeksPerDay(g: Game) {
  const t = g.teams[ictTeam];
  return (
    (t.count *
      g.p.rdWeeks *
      (g.day >= g.growthStart && g.office === 2 ? 1.2 : 1) *
      Math.max(0.2, 1 + g.p.productivity * (t.skill - 3)) *
      (1 - t.sick) *
      efficiency(g, ictTeam)) /
    QUARTER
  );
}
export const weeksPerDay = (g: Game) => fullWeeksPerDay(g) * sprintShare(g);
// Work already done this quarter plus what the team can still do.
export function quarterWeeks(g: Game) {
  const o = cyberOutage(g);
  const lost = o ? o.end - g.day - 1 : 0;
  return g.rd.worked + weeksPerDay(g) * Math.max(0, daysLeft(g) - lost);
}
export const weeksOf = (g: Game, x: Project) =>
  x.weeks * (1 - bonus(g, "effort")) *
  (g.day < g.backlogStart || g.rd.plan ? Math.max(0.5, 0.75 ** (g.rd.fails[x.id] ?? 0)) : 1);
export const missing = (g: Game, x: Project) =>
  x.requires.filter((id) => g.rd.done[id] === undefined);
export const available = (g: Game, x: Project) =>
  g.rd.done[x.id] === undefined && !missing(g, x).length;
export const MAX_BOOKING = 1.3;
export function successChance(g: Game, x: Project, booking: number) {
  const t = g.teams[ictTeam];
  if (!t.count) return 0;
  const expert = g.teams[systems[x.system].expert];
  const n =
    g.p.rdSuccess -
    x.difficulty +
    0.07 * (t.skill * (1 - t.sick) - 3) +
    (expert.count ? Math.min(0.1, 0.02 * expert.skill) : -0.08) -
    (0.25 * g.rd.systems[x.system].debt) / 100 +
    bonus(g, "success") +
    (g.day < g.backlogStart || g.rd.plan ? 0.08 * Math.min(2, g.rd.fails[x.id] ?? 0) : 0) +
    (booking <= 1 ? 0.08 * (1 - booking) : -0.9 * (booking - 1));
  return clamp(n, 0.05, 0.97);
}
// Figures for a draft roadmap, also used to check a committed one.
export function forecast(g: Game, ids: string[]) {
  const list = ids.map((id) => catalogue.get(id)).filter((x) => !!x),
    weeks = quarterWeeks(g),
    effort = list.reduce((s, x) => s + weeksOf(g, x), 0),
    price = list.reduce((s, x) => s + x.cost, 0),
    booking = effort ? (weeks ? effort / weeks : Infinity) : 0;
  return {
    weeks,
    effort,
    price,
    booking,
    spare: Math.max(0, weeks - effort),
    valid:
      list.length === ids.length &&
      new Set(ids).size === ids.length &&
      list.every((x) => available(g, x)) &&
      booking <= MAX_BOOKING &&
      (!price || price <= g.cash),
  };
}
export function commit(g: Game, ids: string[]) {
  if (g.rd.plan || g.day >= g.backlogStart) return;
  const f = forecast(g, ids);
  if (!f.valid) return;
  if (f.price) cost(g, f.price, "projects");
  g.rd.plan = { projects: [...ids], effort: f.effort, day: g.day };
  news(
    g,
    "Roadmap " +
      quarterLabel(g.rd.quarter) +
      " · " +
      (ids.length
        ? ids.map((id) => catalogue.get(id)!.name).join(", ")
        : "Maintenance only"),
  );
}
// ---- Continuous development ----------------------------------------------
export const setbackWeeks = (x: Project) =>
  x.weeks <= 10 ? 1 : x.weeks <= 24 ? 2 : 3;

export function validBacklog(g: Game, ids: string[]) {
  if (g.rd.plan || !Array.isArray(ids) || ids.length > catalogue.size)
    return false;
  const ready = new Set(Object.keys(g.rd.done));
  if (g.rd.active) ready.add(g.rd.active.id);
  for (const id of ids) {
    const x = catalogue.get(id);
    if (!x || ready.has(id) || x.requires.some((key) => !ready.has(key)))
      return false;
    ready.add(id);
  }
  return true;
}

export function setBacklog(g: Game, ids: string[]) {
  if (g.day + 1 < g.backlogStart || !validBacklog(g, ids)) return;
  // Never mutate arrays referenced by journal entries or telemetry.
  g.rd.backlog = [...ids];
}

// Include shared and cross-system prerequisites exactly once.
export function chain(g: Game, id: string) {
  const seen = new Set([...Object.keys(g.rd.done), ...g.rd.backlog]);
  if (g.rd.active) seen.add(g.rd.active.id);
  const added: string[] = [];
  function visit(key: string) {
    const x = catalogue.get(key);
    if (!x || seen.has(key)) return;
    seen.add(key);
    x.requires.forEach(visit);
    added.push(key);
  }
  visit(id);
  return added;
}

export function developmentBlock(g: Game) {
  const { active, backlog } = g.rd;
  if (!active && !backlog.length) return "";
  if (cyberOutage(g)) return "outage";
  if (!g.teams[ictTeam].count) return "staff";
  if (!active && g.cash < catalogue.get(backlog[0])!.cost) return "cash";
  return "";
}

// Forecast at today's output. Known rework and outages shift all later dates.
// Only completed or earlier scheduled projects can reduce the required effort.
export function developmentSchedule(g: Game, backlog = g.rd.backlog) {
  const active = g.rd.active;
  const rate = cyberOutage(g)
    ? weeksPerDay({
        ...g,
        rd: {
          ...g.rd,
          systems: g.rd.systems.map((s, i) =>
            i === ARCHITECTURE ? { ...s, outage: null } : s,
          ),
        },
      })
    : weeksPerDay(g);
  let days = Math.max(0, (cyberOutage(g)?.end ?? 0) - g.day - 1);
  let effort = bonus(g, "effort");
  return (active ? [active.id, ...backlog] : backlog).map((id) => {
    const x = catalogue.get(id)!;
    const work =
      active?.id === id ? active.effort - active.work : x.weeks * (1 - effort);
    const duration = !rate
      ? Infinity
      : active?.id === id && active.delay
        ? active.delay
        : Math.ceil(work / rate);
    days += duration;
    effort += x.effects.effort ?? 0;
    return { id, duration, days };
  });
}

function recordDevelopment(
  g: Game,
  id: string,
  delay: number,
  effects: string[] = [],
  unlocked: string[] = [],
) {
  g.rd.history.unshift({ id, day: g.day, delay, effects, unlocked });
  g.rd.history.length = Math.min(g.rd.history.length, 12);
}

function advanceBacklog(g: Game, work: number) {
  const rd = g.rd;
  const block = developmentBlock(g);
  if (block !== rd.blocked) {
    if (block === "cash")
      news(
        g,
        "R&D · Waiting for funds to start " +
          catalogue.get(rd.backlog[0])!.name,
      );
    if (block === "staff") news(g, "R&D · Hire developers to continue work");
    rd.blocked = block;
  }
  if (cyberOutage(g) || !work) return;
  rd.worked += work;
  if (!rd.active) {
    if (!rd.backlog.length || block) {
      maintain(g, work);
      return;
    }
    const [id, ...rest] = rd.backlog;
    const x = catalogue.get(id)!;
    rd.backlog = rest;
    cost(g, x.cost, "projects");
    rd.active = {
      id,
      effort: x.weeks * (1 - bonus(g, "effort")),
      work: 0,
      delay: 0,
    };
    news(g, "R&D · " + x.name + " started");
  }
  const task = rd.active;
  const x = catalogue.get(task.id)!;
  if (task.delay) {
    if (--task.delay) return;
  } else {
    task.work = Math.min(task.effort, task.work + work);
    if (task.work < task.effort) return;
    if (random(rd) >= successChance(g, x, 1)) {
      const weeks = setbackWeeks(x);
      task.delay = 7 * weeks;
      recordDevelopment(g, x.id, weeks);
      news(
        g,
        "R&D · " + x.name + " failed testing · +" + weeks + " wk of rework",
      );
      return;
    }
  }
  deliver(g, x);
  rd.active = null;
}

function deliver(g: Game, x: Project) {
  const s = g.rd.systems[x.system];
  const { quality, debt } = s;
  s.quality = Math.min(100, s.quality + x.quality);
  s.debt = Math.max(0, s.debt - (x.debt ?? 10));
  delete g.rd.fails[x.id];
  if (!isSprint(x.id)) g.rd.done[x.id] = g.day;
  if (g.day < g.backlogStart) {
    news(g, "R&D · " + x.name + " delivered");
    return;
  }
  const effects = gains(
    g,
    x,
    s.quality - quality,
    Math.round((debt - s.debt) * 10) / 10,
  );
  const unlocked = projects
    .filter((p) => p.requires.includes(x.id) && available(g, p))
    .map((p) => p.name);
  recordDevelopment(g, x.id, 0, effects, unlocked);
  news(
    g,
    "R&D · " +
      x.name +
      " delivered · " +
      effects.join(" · ") +
      (unlocked.length ? " · Unlocked " + unlocked.join(", ") : ""),
  );
}

// Pending items never contribute to overtime.
export const ictWork = (g: Game) =>
  g.rd.plan
    ? (0.85 * g.rd.plan.effort) / Math.max(0.01, g.p.rdWeeks)
    : g.rd.active && !cyberOutage(g)
      ? fullSprintDemand * sprintShare(g) * g.teams[ictTeam].count
      : 0;

// ---- Daily turn ----------------------------------------------------------
export const PAYDOWN = 3;
function closeQuarter(g: Game, next: number) {
  const rd = g.rd,
    plan = rd.plan,
    results: Delivery[] = [];
  if (plan?.projects.length) {
    const booking = rd.worked > 0 ? plan.effort / rd.worked : Infinity;
    for (const id of plan.projects) {
      const x = catalogue.get(id)!,
        s = rd.systems[x.system],
        chance = successChance(g, x, booking),
        ok = random(rd) < chance;
      results.push({ id, ok, chance });
      if (ok) {
        deliver(g, x);
      } else {
        s.debt = Math.min(100, s.debt + 5);
        rd.fails[id] = (rd.fails[id] ?? 0) + 1;
      }
      if (!ok) news(g, "R&D · " + x.name + " failed");
    }
  }
  // Weeks left over go to maintenance, worst system first.
  const paid = maintain(g, rd.worked - (plan?.effort ?? 0));
  rd.last = { quarter: rd.quarter, results, paid };
  rd.quarter = next;
  rd.plan = null;
  rd.worked = 0;
}

function maintain(g: Game, spare: number) {
  const rd = g.rd;
  let paid = 0;
  while (spare > 0) {
    const s = rd.systems.reduce((a, b) => (b.debt > a.debt ? b : a)),
      cut = Math.min(s.debt, PAYDOWN * Math.min(1, spare));
    s.debt -= cut;
    paid += cut;
    spare--;
  }
  return paid;
}

// Chance of a disruption in a full quarter at the current debt and load.
export function disruptionRisk(g: Game, i: number) {
  // No system is ever completely safe; high debt and overload make trouble likely.
  const n =
    0.015 +
    g.p.rdIncident * (g.rd.systems[i].debt / 100) ** 2.2 +
    0.06 * Math.max(0, loadOf(g, i) - 1.5);
  return clamp(n * (i === ARCHITECTURE ? 1 - bonus(g, "secure") : 1), 0, 0.95);
}
const outageNews: Record<Outage["kind"], string> = {
  intake: "Policy system down · No new quotes",
  claims: "Claims system disrupted · Handling slows down",
  policy: "Policy administration down · No new quotes and slow claims",
  fraud: "Fraud system down · Claims are paid unchecked",
  breach: "Data breach · Customer records stolen",
  ransomware: "Ransomware · Systems locked",
  workplace: "Network failure · Fewer sales, slower claims and reduced fraud checks",
  data: "Data warehouse down · The data room is offline",
};
export const outageTitle = (kind: Outage["kind"]) => outageNews[kind];
function incidentKind(g: Game, i: number, roll: number): Outage["kind"] {
  if (i === POLICY) {
    if (roll >= 0.5) return "claims";
    return g.rd.systems[i].debt > 70 ? "policy" : "intake";
  }
  if (i === FRAUD) return "fraud";
  if (i !== ARCHITECTURE) return "data";
  if (roll >= 0.5) return "workplace";
  return roll < 0.25 || g.day < g.cyberStart ? "breach" : "ransomware";
}

export function disrupt(g: Game, i: number, forced?: Outage["kind"]) {
  const rd = g.rd,
    s = rd.systems[i],
    u = random(rd);
  const kind = forced ?? incidentKind(g, i, u);
  const crew = g.teams[ictTeam].count;
  const roll = random(rd);
  const recovery = (1 - bonus(g, "resilience")) *
    (crew ? 1 / Math.min(1.5, 0.9 + 0.1 * crew) : 1.4);
  let duration = Math.max(2, Math.round((6 + 0.3 * s.debt) * (0.7 + 0.6 * roll) * recovery));
  if (i === ARCHITECTURE && g.day >= g.cyberStart) {
    const [min, max] = kind === "workplace" ? [3, 10] : kind === "breach" ? [7, 21] : [14, 35];
    const severity = (0.6 * s.debt / 100 + 0.4 * roll) * recovery;
    duration = min + Math.round((max - min) * clamp(severity));
  }
  s.outage = { kind, start: g.day, end: g.day + duration, helped: false };
  rd.disruptions.push({ day: g.day, system: i, kind });
  if (rd.disruptions.length > 40) rd.disruptions.shift();
  news(g, outageNews[kind] + (i === ARCHITECTURE && operationsPaused(g)
    ? " · Direct sales and in-house claim payments paused" : ""));
  if (kind === "workplace" && g.day >= g.cyberStart) reput(g, -1);
  if (kind === "breach" || kind === "ransomware") breach(g, kind);
}
// Stolen records cost money and trust at once; affected customers are less likely to renew.
function breach(g: Game, kind: "breach" | "ransomware") {
  const rd = g.rd,
    share =
      (0.1 + 0.3 * random(rd) + rd.systems[ARCHITECTURE].debt / 400) * (1 - bonus(g, "contain"));
  let hit = 0;
  for (const id of g.book) {
    if (random(rd) >= share) continue;
    const a = g.agents[id];
    a.service = Math.min(a.service, g.p.breachTrust);
    hit += a.count;
  }
  cost(g, (kind === "ransomware" ? 75000 : 25000) + hit * g.p.breachCost, "breaches");
  reput(g, -3 - 20 * share);
  for (let i = 0; i < Math.min(8, 2 + hit / 4000); i++) complain(g);
  news(g, "Regulator informed · " + hit.toLocaleString("en-GB") + " customers affected by " +
    (kind === "breach" ? "the data breach" : "ransomware"));
}
export const helpCost = (g: Game) => g.p.rdHelp;
export function hotfix(g: Game, i: number) {
  const o = g.rd.systems[i]?.outage;
  if (!o || o.helped || g.cash < helpCost(g)) return;
  cost(g, helpCost(g), "specialists");
  o.helped = true;
  o.end = g.day + Math.ceil((o.end - g.day) / 2);
  news(g, systems[i].name + " · Outside specialists called in");
}
// Debt a system gains in a quarter without work on it. Bigger systems need more care.
export const debtGrowth = (g: Game, i: number) =>
  g.p.rdDebt *
  (1 + (g.rd.systems[i].quality - BASE_QUALITY) / 60) *
  (1 + 0.5 * clamp(loadOf(g, i) - 1));
export function develop(g: Game) {
  const rd = g.rd,
    q = quarterOf(g.day);
  // Pay out accumulated spare work once when migrating an uncommitted quarter.
  if (q !== rd.quarter || (g.day === g.backlogStart && !rd.plan)) {
    if (rd.plan || g.day <= g.backlogStart) closeQuarter(g, q);
    else {
      rd.quarter = q;
      rd.worked = 0;
      rd.last = null;
    }
  }
  const work = fullWeeksPerDay(g);
  rd.records += g.policies / 365 - rd.records / 3650;
  const legacy = !!rd.plan || g.day < g.backlogStart;
  const current = !developmentBlock(g)
    ? (rd.active?.id ?? rd.backlog[0])
    : undefined;
  const busy = new Set(
      (rd.plan?.projects ?? (current ? [current] : [])).map(
        (id) => catalogue.get(id)!.system,
      ),
    ),
    calm = 1 - bonus(g, "stability");
  rd.systems.forEach((s, i) => {
    if (s.outage && s.outage.end <= g.day) {
      s.outage = null;
      news(g, systems[i].name + " · Back to normal");
    }
    // Systems nobody works on go stale; overload speeds it up.
    if (!busy.has(i))
      s.debt = Math.min(100, s.debt + (debtGrowth(g, i) * calm) / QUARTER);
    if (!g.policies || s.outage) return;
    if (random(rd) < 1 - (1 - disruptionRisk(g, i)) ** (1 / QUARTER))
      disrupt(g, i);
  });
  // Idle maintenance has no sprint workload and keeps its normal rate.
  if (!legacy) advanceBacklog(g, current ? work * sprintShare(g) : work);
  else if (!cyberOutage(g)) rd.worked += work;
}
