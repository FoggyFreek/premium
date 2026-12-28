// What the ICT systems deliver today: project bonuses, load, outages and team
// output. Development itself lives in systems.ts.
import config from "../config/systems.json";
import world from "../config/world.json";
import { clamp } from "./core";
import { onboardingOutput } from "./hr";
import type { Game } from "./model";

// Research and development: four ICT systems, their technical debt and the
// development backlog that improves them. Projects live in config/systems.json.
export const systems = config.systems;
export const POLICY = 0,
  FRAUD = 1,
  ARCHITECTURE = 2,
  WAREHOUSE = 3;
export const juristTeam = world.teams.indexOf("Jurists");
export const ictTeam = world.teams.indexOf("Product & ICT");
export const QUARTER = 365 / 4,
  BASE_QUALITY = 20;
const BASE_MOOD = 70;

export type Project = {
  id: string;
  system: number;
  name: string;
  info: string;
  requires: string[];
  insights?: number;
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
export const catalogue = new Map(
  [...projects, ...sprints].map((x) => [x.id, x]),
);
export const projectById = (id: string) => catalogue.get(id);
export const isSprint = (id: string) => id.startsWith("refactor");

export type Outage = {
  kind:
    | "intake"
    | "claims"
    | "policy"
    | "fraud"
    | "breach"
    | "ransomware"
    | "workplace"
    | "data";
  start: number;
  end: number;
  helped: boolean;
  impact?: {
    customers: number;
    cost: number;
    reputation: number;
  };
};

// ---- Effects of delivered projects ---------------------------------------
export function bonus(g: Game, key: string) {
  let n = 0;
  for (const id in g.rd.done) n += catalogue.get(id)?.effects[key] ?? 0;
  return n;
}

// ---- Load and performance ------------------------------------------------
// Data volume: policies in force plus part of the archive.
export const volume = (g: Game) => g.policies + g.p.rdArchive * g.rd.records;
const capacityOf = (g: Game, i: number) =>
  g.p.rdVolume *
  2 ** ((g.rd.systems[i].quality - BASE_QUALITY) / 20) *
  (1 + bonus(g, "scale"));
export const loadOf = (g: Game, i: number) => volume(g) / capacityOf(g, i);
// A system keeps its speed up to full capacity and slows down beyond it.
export const performanceOf = (g: Game, i: number) =>
  clamp(loadOf(g, i) ** -0.5, 0.4, 1);
const outageOf = (g: Game, i: number) => g.rd.systems[i].outage;
const down = (g: Game, i: number, ...kinds: Outage["kind"][]) =>
  kinds.includes(outageOf(g, i)?.kind as Outage["kind"]);
function architectureIncident(g: Game) {
  const o = outageOf(g, ARCHITECTURE);
  return o && g.day < o.end ? o : null;
}
export const networkDown = (g: Game) =>
  architectureIncident(g)?.kind === "workplace";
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
export const intakeDown = (g: Game) =>
  operationsPaused(g) || down(g, POLICY, "intake", "policy");
export const fraudDown = (g: Game) => !!cyberOutage(g) || !!outageOf(g, FRAUD);
export function dataOutage(g: Game) {
  const local = outageOf(g, WAREHOUSE),
    cyber = cyberOutage(g);
  return local && local.end > (cyber?.end ?? 0) ? local : cyber;
}
export const dataDown = (g: Game) => !!dataOutage(g);
export const analysisPaused = (g: Game) =>
  dataDown(g) || (networkDown(g) && g.day % 2 === 0);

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
export function baseEfficiency(team: number) {
  return team === 1 || team === 3 || team === ictTeam || team === juristTeam
    ? 1
    : 1.2;
}
// Output per employee relative to the basic systems every company starts with.
export function efficiency(g: Game, team: number) {
  let n =
    (1 + bonus(g, "team" + team)) * (1 + (satisfaction(g) - BASE_MOOD) / 400);
  if (team === 0 || team === 1 || team === 4) n *= performanceOf(g, POLICY);
  if (team === 2) n *= performanceOf(g, FRAUD);
  if (team === 3) n *= performanceOf(g, WAREHOUSE);
  if (team === 1 && down(g, POLICY, "claims", "policy")) n *= 0.3;
  if (down(g, ARCHITECTURE, "workplace"))
    n *= team === 1 && networkDown(g) ? 0.5 : 0.55;
  if (down(g, ARCHITECTURE, "breach", "ransomware")) n *= 0.85;
  return baseEfficiency(team) * n * onboardingOutput(g, team);
}
// Fraud detection in scoring levels; an overloaded system skips part of its checks.
export const fraudLevel = (g: Game) =>
  fraudDown(g)
    ? 0
    : (g.p.rdChecks + bonus(g, "detect")) *
      performanceOf(g, FRAUD) *
      (networkDown(g) ? 0.5 : 1);
export const fraudFactors = (g: Game) => ({
  deter: 1 - bonus(g, "deter"),
  ring: 1 - bonus(g, "ring"),
  flags: 1 - bonus(g, "flags"),
});

// ---- Team output --------------------------------------------------------
export function employeeCapacity(g: Game, team: number) {
  const t = g.teams[team];
  return (
    Math.max(0.2, 1 + g.p.productivity * (t.skill - 3)) *
    (1 - t.sick) *
    efficiency(g, team)
  );
}
