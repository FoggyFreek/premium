import { measures } from "./risk";
import world from "../config/world.json";
import type { Game } from "./model";
import { studyLength, type Dim, type Focus } from "./analytics";
import { random, clamp } from "./core";
import {
  systems,
  type Outage,
  bonus,
  projects,
  type Project,
  catalogue,
  employeeCapacity,
  ictTeam,
  efficiency,
  QUARTER,
  cyberOutage,
  ARCHITECTURE,
  isSprint,
  loadOf,
  POLICY,
  FRAUD,
  operationsPaused,
  BASE_QUALITY,
} from "./systemStatus";
import { required, skill } from "./state";
import { news, cost, reput, complain } from "./posting";
export * from "./systemStatus";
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
    sprintCapacity: 75,
    pendingSafeSprint: true,
    backlog: [] as string[],
    active: null as { id: string; effort: number; work: number; delay: number } | null,
    history: [] as { id: string; day: number; delay: number; effects: string[]; unlocked: string[] }[],
    blocked: "",
    // Developer-weeks worked this quarter.
    worked: 0,
    // Policy-years held in the archives; old records expire after ten years.
    records: 0,
    done: {} as Record<string, number>,
    disruptions: [] as { day: number; system: number; kind: Outage["kind"] }[],
    stpHistory: undefined as import("./stp").StpDay[] | undefined,
    // The system on routine maintenance and the days worked on it.
    maintenance: undefined as { system: number; days: number } | undefined,
  };
}

export const quarterOf = (day: number) =>
  day < 1
    ? 0
    : Math.floor((day - 1) / 365) * 4 + Math.floor((((day - 1) % 365) * 4) / 365);
export const quarterLabel = (q: number) => "Q" + ((q % 4) + 1) + " " + (2025 + Math.floor(q / 4));
const quarterEnd = (q: number) =>
  Math.floor(q / 4) * 365 + Math.ceil((((q % 4) + 1) * 365) / 4);
const daysLeft = (g: Game) => Math.max(0, quarterEnd(g.rd.quarter) - g.day);
// Claims handling is a company rule, independent of the customer's issued terms.
export const stpKeys = world.lines.map((_, line) => "stp" + line);
export const stpReady = (g: Game) => bonus(g, "instant") > 0;
export const stpCeiling = (g: Game) => Math.floor(g.p.instant * 4);
export function stpLimit(g: Game, line: number) {
  if (!stpReady(g)) return 0;
  return Math.min(g.rules[stpKeys[line]] ?? g.p.instant, stpCeiling(g));
}
export type Feature = "mart" | "segments" | "archive" | "radar";
export const hasFeature = (g: Game, f: Feature) =>
  projects.some((x) => x.unlocks === f && g.rd.done[x.id] !== undefined);
export const featureProject = (f: Feature) => projects.find((x) => x.unlocks === f)!;
// Data room splits that need a project first; product and province are always there.
export const dimFeature: Partial<Record<Dim, Feature>> = {
  object: "mart",
  channel: "segments",
  age: "segments",
  partner: "segments",
};
export const dimReady = (g: Game, d: Dim) => !dimFeature[d] || hasFeature(g, dimFeature[d]);
export const focusReady = (g: Game, f: Focus) =>
  (f.segment < 0 || hasFeature(g, "mart")) &&
  ((!f.multi?.channel && !f.multi?.age && !f.multi?.partner && f.channel < 0 && f.age < 0 && (f.partner ?? -1) < 0) || hasFeature(g, "segments"));
export const studyDays = (g: Game) =>
  Math.ceil(studyLength(g.p, skill(g, 3)) * (1 - bonus(g, "study")) * (g.office === 3 ? 0.65 : 1));
export const partnerWork = (g: Game) => g.offers.filter(o => o.analysis > 0).length;
export const studySlots = (g: Game) =>
  Math.max(0, g.teams[3].count * (1 + bonus(g, "slots")) - partnerWork(g));
const points = (n: number) => Math.round(100 * n) + "%";
const effectText: Record<string, (n: number, g: Game) => string> = {
  admin: (n) => "−" + points(n) + " general overhead",
  policyAdmin: (n) => "−" + points(n) + " policy administration costs",
  documents: (n) => "−" + points(n) + " document verification costs",
  correspondence: (n) => "−" + points(n) + " correspondence costs",
  payments: (n) => "−" + points(n) + " payment processing costs",
  claimIntake: (n) => "−" + points(n) + " claim processing costs",
  providers: () =>
    "New service options for car, travel and home buildings insurance",
  outreach: (n) => "−" + points(n) + " campaign distribution costs",
  grant: (n) => "−" + points(n) + " cost per prevention grant",
  campaignSlot: (n) => "+" + n + " concurrent campaign slot",
  targeting: (n) => "+" + points(n) + " reach for targeted campaigns",
  forecast: (n) =>
    "Campaign participation uncertainty falls to ±" + points((0.4 - n) / 2),
  memory: (n) => "+" + points(n) + " campaign half-life",
  predict: (n) =>
    "Prevention recommendations up to " + n + " days before a trend starts",
  leads: (n) => "+" + points(n) + " chance to win or keep a customer",
  legalAdvice: (n) =>
    "Up to +" +
    points(n) +
    " new direct liability policies with spare jurist capacity",
  instant: (_, g) =>
    "Low-risk claims up to €" + g.p.instant + " paid the same day by default",
  detect: (n, g) =>
    "+" + (100 * n * g.p.system).toFixed(0) + " pts fraud detection",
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
  mart: "Data room: cross-reference object type and peril in the claims matrix",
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
export const upkeep = (g: Game) =>
  Object.keys(g.rd.done).reduce((s, id) => s + (catalogue.get(id)?.cost ?? 0), 0) *
  g.p.maintenance;

export const sprintLimits = { min: 10, max: 150 } as const;
const fullSprintDemand = 0.85;
const sprintShare = (g: Game) => g.rd.sprintCapacity / 100;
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
      (g.office === 2 ? 1.35 : 1) *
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
  x.weeks * (1 - bonus(g, "effort"));
const missing = (g: Game, x: Project) =>
  x.requires.filter((id) => g.rd.done[id] === undefined);
export const discoveriesNeeded = (g: Game, x: Project) =>
  Math.max(0, (x.insights ?? 0) - g.insights);
export const available = (g: Game, x: Project) =>
  g.rd.done[x.id] === undefined && !discoveriesNeeded(g, x) && !missing(g, x).length;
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
    (booking <= 1 ? 0.08 * (1 - booking) : -0.9 * (booking - 1));
  return clamp(n, 0.05, 0.97);
}
// ---- Continuous development ----------------------------------------------
export const setbackWeeks = (x: Project) =>
  x.weeks <= 10 ? 1 : x.weeks <= 24 ? 2 : 3;

export function validBacklog(g: Game, ids: string[]) {
  if (!Array.isArray(ids) || ids.length > catalogue.size)
    return false;
  const ready = new Set(Object.keys(g.rd.done));
  if (g.rd.active) ready.add(g.rd.active.id);
  for (const id of ids) {
    const x = catalogue.get(id);
    if (!x || discoveriesNeeded(g, x) || ready.has(id) || x.requires.some((key) => !ready.has(key)))
      return false;
    ready.add(id);
  }
  return true;
}

export function setBacklog(g: Game, ids: string[]): boolean {
  if (!validBacklog(g, ids)) return false;
  // Never mutate arrays referenced by journal entries or telemetry.
  g.rd.backlog = [...ids];
  return true;
}

// Include shared and cross-system prerequisites exactly once.
export function chain(g: Game, id: string) {
  const scheduled = [...Object.keys(g.rd.done), ...g.rd.backlog];
  if (g.rd.active) scheduled.push(g.rd.active.id);
  return projectChain(id, scheduled);
}

export function projectChain(id: string, scheduled: string[] = []) {
  const seen = new Set(scheduled);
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
    rd.maintenance = undefined;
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
  if (!isSprint(x.id)) g.rd.done[x.id] = g.day;
  if (x.effects.providers)
    for (const m of measures)
      if (m.project === x.id && !g.unlocked.includes(m.id)) g.unlocked.push(m.id);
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
  g.rd.active && !cyberOutage(g)
    ? fullSprintDemand * sprintShare(g) * g.teams[ictTeam].count
    : 0;

// ---- Daily turn ----------------------------------------------------------
const PAYDOWN = 3;
// Routine maintenance stays on one system this long, unless its debt is gone sooner.
const MAINTENANCE_DAYS = 14;
const highestDebt = (g: Game) =>
  g.rd.systems.reduce(
    (best, s, i, list) => (s.debt > list[best].debt ? i : best),
    0,
  );
function maintain(g: Game, spare: number) {
  const rd = g.rd;
  while (spare > 0) {
    const focus = (rd.maintenance ??= { system: highestDebt(g), days: 0 });
    const s = rd.systems[focus.system];
    s.debt -= Math.min(s.debt, PAYDOWN * Math.min(1, spare));
    // Choose again once this system is clean, even halfway through a day.
    if (!s.debt) rd.maintenance = undefined;
    spare--;
  }
  if (rd.maintenance && ++rd.maintenance.days < MAINTENANCE_DAYS) return;
  // Name the next system today so the screen already shows it.
  rd.maintenance = { system: highestDebt(g), days: 0 };
}

// True while the team has no other work it can do.
export function onMaintenance(g: Game) {
  const { active, backlog } = g.rd;
  if (active || !g.teams[ictTeam].count || cyberOutage(g)) return false;
  return !backlog.length || !!developmentBlock(g);
}
// The one system being maintained, through a running sprint or routine work. -1 if there is none.
export function maintainedSystem(g: Game) {
  const { active, systems: list } = g.rd;
  if (active)
    return isSprint(active.id) && !developmentBlock(g)
      ? catalogue.get(active.id)!.system
      : -1;
  if (!onMaintenance(g)) return -1;
  const top = highestDebt(g);
  // Below half a point every debt shows as zero.
  return list[top].debt >= 0.5 ? (g.rd.maintenance?.system ?? top) : -1;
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
  return roll < 0.25 ? "breach" : "ransomware";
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
  if (i === ARCHITECTURE) {
    const [min, max] = kind === "workplace" ? [3, 10] : kind === "breach" ? [7, 21] : [14, 35];
    const severity = (0.6 * s.debt / 100 + 0.4 * roll) * recovery;
    duration = min + Math.round((max - min) * clamp(severity));
  }
  s.outage = { kind, start: g.day, end: g.day + duration, helped: false };
  rd.disruptions.push({ day: g.day, system: i, kind });
  if (rd.disruptions.length > 40) rd.disruptions.shift();
  news(g, outageNews[kind] + (i === ARCHITECTURE && operationsPaused(g)
    ? " · Direct sales and in-house claim payments paused" : ""));
  if (kind === "workplace") reput(g, -1);
  if (kind === "breach" || kind === "ransomware")
    s.outage.impact = breach(g, kind);
  // Standing instructions apply once, at discovery. Never retry a skipped
  // purchase later or silently consume cash earmarked for reserves.
  if (
    g.rules.outageHelp === 2 ||
    (g.rules.outageHelp === 1 && (kind === "breach" || kind === "ransomware"))
  ) {
    if (g.cash - helpCost(g) >= required(g)) hotfix(g, i);
    else news(g, "Outside specialists skipped to protect required cash.");
  }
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
  const expense = (kind === "ransomware" ? 75000 : 25000) + hit * g.p.breachCost;
  cost(g, expense, "breaches");
  // Include complaints and the reputation floor, but no other events later today.
  const before = g.rep;
  reput(g, -3 - 20 * share);
  for (let i = 0; i < Math.min(8, 2 + hit / 4000); i++) complain(g, "cyber");
  news(g, "Regulator informed · " + hit.toLocaleString("en-GB") + " customers affected by " +
    (kind === "breach" ? "the data breach" : "ransomware"));
  return { customers: hit, cost: expense, reputation: g.rep - before };
}
export const helpCost = (g: Game) => g.p.rdHelp;
export function hotfix(g: Game, i: number): boolean {
  const o = g.rd.systems[i]?.outage;
  if (!o || o.helped || g.cash < helpCost(g)) return false;
  cost(g, helpCost(g), "specialists");
  o.helped = true;
  o.end = g.day + Math.ceil((o.end - g.day) / 2);
  news(g, systems[i].name + " · Outside specialists called in");
  return true;
}
// Debt a system gains in a quarter without work on it. Bigger systems need more care.
export const debtGrowth = (g: Game, i: number) =>
  g.p.rdDebt *
  (1 + (g.rd.systems[i].quality - BASE_QUALITY) / 60) *
  (1 + 0.5 * clamp(loadOf(g, i) - 1));
export function develop(g: Game) {
  const rd = g.rd,
    q = quarterOf(g.day);
  if (q !== rd.quarter) {
    rd.quarter = q;
    rd.worked = 0;
  }
  const work = fullWeeksPerDay(g);
  rd.records += g.policies / 365 - rd.records / 3650;
  const current = !developmentBlock(g)
    ? (rd.active?.id ?? rd.backlog[0])
    : undefined;
  const busy = current ? catalogue.get(current)!.system : undefined,
    calm = 1 - bonus(g, "stability");
  rd.systems.forEach((s, i) => {
    if (s.outage && s.outage.end <= g.day) {
      s.outage = null;
      news(g, systems[i].name + " · Back to normal");
    }
    // Systems nobody works on go stale; overload speeds it up.
    if (busy !== i)
      s.debt = Math.min(100, s.debt + (debtGrowth(g, i) * calm) / QUARTER);
    if (!g.policies || s.outage) return;
    if (random(rd) < 1 - (1 - disruptionRisk(g, i)) ** (1 / QUARTER))
      disrupt(g, i);
  });
  // Idle maintenance has no sprint workload and keeps its normal rate.
  advanceBacklog(g, current ? work * sprintShare(g) : work);
}
