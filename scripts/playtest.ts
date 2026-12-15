import { readFileSync } from "node:fs";
import { replay, type Playtest } from "../src/engine/replay";
import { report } from "../src/engine/tick";
import { openAlerts } from "../src/engine/analytics";
const path = process.argv[2];
if (!path)
  throw Error("Pass the exported telemetry file to npm run playtest -- <file>");
const run: Playtest = JSON.parse(readFileSync(path, "utf8"));
const game = replay(run);
const answers = run.logs.filter((l) => l.kind === "response");
const screens = [
  "Country",
  "Products & pricing",
  "Underwriting",
  "Claims & fraud",
  "Workforce",
  "Investments",
  "Partners & offers",
  "Data room",
  "Research & development",
];
const history = game.reports,
  y = history[4];
console.table(
  screens.map((name, i) => ({
    name,
    seconds: Math.round(
      run.logs.reduce(
        (s, l) => s + (l.kind === "screen" && l.screen === i ? (l.ms ?? 0) : 0),
        0,
      ) / 1000,
    ),
  })),
);
console.table({
  seed: run.seed,
  day: run.day,
  choices: answers.length,
  routineRequestsOpened: run.logs.filter((l) => l.kind === "review").length,
  emergencyStaffing: run.logs.filter((l) => l.action?.kind === "reinforce").length,
  audits: game.audit.reports.length,
  auditWarnings: game.audit.reports.filter((r) => r.outcome === "Warning").length,
  averageResponseSeconds: answers.length
    ? answers.reduce((s, l) => s + (l.ms ?? 0), 0) / answers.length / 1000
    : "—",
  ignored: run.logs.filter((l) => l.kind === "ignored").length,
  measures: game.products.reduce((n, x) => n + (x?.measures?.length ?? 0), 0),
  openAlerts: openAlerts(game).length,
  studies: game.studies.length,
  unlocked: game.unlocked.length,
  projects: Object.keys(game.rd.done).length,
  disruptions: game.rd.disruptions.length,
  ending: game.ending || "In progress",
  "Year 5 ratio within 92–98%": y
    ? y.combined !== null && y.combined >= 92 && y.combined <= 98
    : "Year 5 pending",
  "Year 5 profit positive": y ? y.profit > 0 : "Year 5 pending",
  "Year 10 regulator step 3 or higher":
    history.length >= 10
      ? history.slice(0, 10).some((r) => r.step >= 3)
      : "Year 10 pending",
  "Duration at 1× in hours": ((run.day / 365) * game.p.minutes) / 60,
});
console.table(history.length ? history : [report(game)]);
