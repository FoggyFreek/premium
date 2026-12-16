import { archive, historyRows } from "./archive";
import { logDecision, recordDay } from "./engine/journal";
import { rankedSeed, startCompany, type Setup } from "./engine/campaign";
import LZ from "lz-string";
import { useSyncExternalStore } from "react";
import {
  type Action,
  type Game,
  create,
  people,
  events,
  world,
  defaults,
} from "./engine/model";
import { restoreAccounting, restoreLines } from "./engine/performance";
import { restoreCosts } from "./engine/statement";
import { createReinsurance } from "./engine/reinsurance";
import { restoreMarkets } from "./engine/markets";
import { paperDue } from "./engine/marketNews";
import { restoreAnalytics } from "./engine/analytics";
import { desk } from "./engine/underwriting";
import { act } from "./engine/actions";
import { roadmapDue } from "./engine/systems";
import { tick, report } from "./engine/tick";
import { createAudit } from "./engine/audit";
import { impactHistory } from "./engine/impact";

// Research and development added ICT systems to the state; older saves are not read.
const saveKey = "premium:save:5",
  logKey = "premium:log:5";
const mutable = [
  "owner",
  "years",
  "history",
  "service",
  "premium",
  "count",
  "joined",
  "paid",
  "claims",
  "frauds",
  "shop",
  "slot",
  "ytdPaid",
  "lossYear",
  "priorEarned",
  "renewed",
  "priorDays",
  "ytdReserve",
  "caught",
  "agency",
] as const;
function load() {
  const raw = localStorage.getItem(saveKey);
  if (raw) {
    try {
      const data = JSON.parse(
        raw.startsWith("lz:") ? LZ.decompressFromUTF16(raw.slice(3)) : raw,
      );
      restoreMarkets(data);
      data.reinsurance ??= createReinsurance();
      // Keep old games and their decision replays on the same weather model.
      data.p.catSeverity ??= 0;
      data.initial ??= {};
      data.initial.catSeverity ??= 0;
      for (const key of ["pileupChance", "spreeChance", "epidemicChance"]) {
        data.initial[key] ??= 0;
        data.p[key] ??= 0;
      }
      data.audit ??= createAudit(data.seed, data.day);
      data.growthStart ??= data.day + 1;
      data.pricingStart ??= data.day + 1;
      data.impactStart ??= data.day + 1;
      data.impact ??= impactHistory(data.rd.quarter, data.rep, data.day + 1);
      data.standing ??= {};
      data.desk ??= desk();
      const agents = people(data.seed, { ...defaults, ...data.initial });
      data.agents.forEach((v: number[], i: number) =>
        mutable.forEach(
          (key, j) =>
            (agents[i][key] =
              v[j] ??
              (key === "ytdPaid" ? v[8] : key === "renewed" ? v[7] : 0)),
        ),
      );
      restoreLines(data, agents);
      restoreAccounting(data, agents);
      restoreCosts(data, agents);
      Reflect.deleteProperty(data, "cases");
      const restored = {
        ...data,
        balanceVersion: data.balanceVersion ?? "legacy",
        initial: { ...defaults, ...data.initial },
        p: { ...defaults, ...data.p },
        agents,
      } as Game;
      restored.campaign ??=
        restored.office < 0
          ? null
          : {
              id: "legacy-" + data.seed + "-" + data.day,
              name: "Legacy company",
              mode: "legacy",
              years: data.p.years,
              started: 0,
            };
      restoreAnalytics(restored, agents);
      return restored;
    } catch {
      console.warn("Unable to restore save");
    }
  }
  return create(1 + Math.floor(Math.random() * 999999));
}
export let game = load();
export let speed = 0,
  screen =
    game.office < 0 ? 0 : Number(sessionStorage.getItem("premium:panel") || 0),
  storageWarning = "";
let revision = 0,
  started = Date.now(),
  logs: Record<string, unknown>[] = JSON.parse(
    localStorage.getItem(logKey) || "[]",
  );
if (!game.journal) {
  for (const entry of logs)
    if (entry.kind === "decision" && entry.action && typeof entry.day === "number" && entry.day <= game.day)
      logDecision(game, entry.action as Action, entry.day);
}
const cardTimes = new Map<number, number>(
  game.cards.map((c) => [c.id, Date.now()]),
);
const listeners = new Set<() => void>();
function update() {
  revision++;
  listeners.forEach((f) => f());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export function useGame() {
  useSyncExternalStore(subscribe, () => revision);
  return game;
}
function log(kind: string, fields: Record<string, unknown> = {}) {
  logs.push({ time: new Date().toISOString(), day: game.day, kind, ...fields });
}
function trackScreen() {
  const now = Date.now();
  log("screen", { screen, ms: now - started });
  started = now;
}
export function telemetry() {
  return JSON.stringify({
    campaign: game.campaign,
    seed: game.seed,
    day: game.day,
    screen,
    initial: game.initial,
    auditStart: game.audit.start,
    growthStart: game.growthStart,
    pricingStart: game.pricingStart,
    impactStart: game.impactStart,
    impact: game.impact,
    reinsurance: game.reinsurance,
    audits: game.audit.reports,
    logs: [
      ...logs,
      { kind: "screen", screen, ms: Date.now() - started, day: game.day },
    ],
    trends: game.trends,
    measures: game.measureLog,
    reports: game.reports,
    ending: game.ending,
  });
}
let writing = Promise.resolve();
// Keep old JSON saves readable. Long campaigns can exceed localStorage's
// quota. Compress off the UI thread, flushing synchronously on page exit.
let compressor: Worker | undefined;
let saveRevision = 0;
function writeSave(value: string) {
  localStorage.setItem(saveKey, value);
  localStorage.setItem(logKey, JSON.stringify(logs));
  storageWarning = "";
}
function save(flush = false) {
  const revision = ++saveRevision;
  try {
    const { agents, ...state } = game;
    const records = agents.map((a) => mutable.map((k) => a[k]));
    const raw = JSON.stringify({ ...state, agents: records });
    try {
      writeSave(raw);
    } catch (error) {
      if ((error as Error).name !== "QuotaExceededError") throw error;
      if (flush || typeof Worker === "undefined") {
        writeSave("lz:" + LZ.compressToUTF16(raw));
      } else {
        compressor ??= new Worker(new URL("./saveWorker.ts", import.meta.url), {
          type: "module",
        });
        compressor.onmessage = ({ data }) => {
          if (data.revision !== saveRevision) return;
          try {
            writeSave("lz:" + data.compressed);
          } catch {
            storageWarning = "Autosave failed · Check browser storage";
          }
        };
        compressor.onerror = () => {
          storageWarning = "Autosave failed · Compression unavailable";
        };
        compressor.postMessage({ raw, revision });
      }
    }
  } catch {
    storageWarning = "Autosave failed · Check browser storage";
  }
  if (navigator.storage?.getDirectory) {
    const data = telemetry(),
      file = "premium-" + game.seed + ".json";
    writing = writing
      .then(async () => {
        const root = await navigator.storage.getDirectory(),
          handle = await root.getFileHandle(file, { create: true });
        const writer = await handle.createWritable();
        await writer.write(data);
        await writer.close();
      })
      .catch(() => {});
  }
}
export function go(i: number) {
  if (game.office === -1 && i !== 0) return;
  trackScreen();
  screen = i;
  sessionStorage.setItem("premium:panel", String(i));
  update();
}
export let reviewing: number | null = null;
export function reviewRequest(id: number) {
  reviewing = reviewing === id ? null : id;
  if (reviewing !== null) log("review", { id });
  update();
}
export function changeSpeed(n: number) {
  reviewing = null;
  speed = game.ending ? 0 : n;
  log("speed", { speed });
  update();
}
export function emergencyCards(g: Game) {
  return g.cards.filter((card) => events.cards[card.type].emergency);
}
export function editionDue(g: Game) {
  return paperDue(g) || (!g.ending && emergencyCards(g).length > 0);
}
export function dismissPaper(paused = false) {
  game.marketNews.readDay = game.day;
  if (paused) changeSpeed(0);
  else update();
  scheduleSave();
}
export function acknowledgeAudit() {
  game.audit.pending = false;
  changeSpeed(0);
  scheduleSave();
}
export function dispatch(a: Action) {
  if (game.ending || (a.kind === "tune" && game.campaign?.mode === "ranked"))
    return;
  if (a.kind === "respond" || a.kind === "reinforce") {
    if (reviewing === a.id) reviewing = null;
    log("response", {
      id: a.id,
      ms: Date.now() - (cardTimes.get(a.id) ?? Date.now()),
    });
  }
  log("decision", { action: a });
  logDecision(game, a);
  act(game, a);
  if (a.kind === "office") speed = 1;
  update();
  scheduleSave();
}
let timer = 0;
function scheduleSave() {
  clearTimeout(timer);
  timer = window.setTimeout(save, 400);
}
export let archiveStatus: "idle" | "saving" | "saved" | "failed" = "idle";
let pending: Promise<void> | undefined;
function finish() {
  if (!game.campaign || !game.ending || pending) return pending;
  game.campaign.finished ??= Date.now();
  clearTimeout(timer);
  save(true);
  archiveStatus = "saving";
  pending = archive(game).then(
    () => {
      archiveStatus = "saved";
      update();
    },
    (error) => {
      pending = undefined;
      archiveStatus = "failed";
      update();
      throw error;
    },
  );
  return pending;
}
export function retryArchive() {
  void finish()?.catch(() => {});
  update();
}
export async function archivedRows() {
  await pending;

  return historyRows();
}
export async function launch(setup: Setup, seed?: number) {
  const random = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  const next = startCompany(
    setup,
    setup.mode === "ranked" ? rankedSeed(setup.years) : (seed ?? random),
    crypto.randomUUID(),
  );
  if (game.campaign && game.office >= 0) {
    speed = 0;
    if (!game.ending) {
      game.ending = "Retired";
      if (game.day % 365) game.reports.push(report(game));
      trackScreen();
      log("ending", { ending: game.ending });
    }
    await finish();
  }
  replace(next);
}
// Programmatic sandbox restart for development and tests.
export function restart(seed: number, params = defaults) {
  if (game.office >= 0 && game.campaign)
    throw Error("Archive the active company first");
  const next = create(seed, params);
  next.campaign = {
    mode: "sandbox",
    id: crypto.randomUUID(),
    years: params.years,
    name: "Sandbox",
    started: Date.now(),
  };
  replace(next);
}
function replace(next: Game) {
  clearTimeout(timer);
  pending = undefined;
  archiveStatus = "idle";
  game = next;
  started = Date.now();
  sessionStorage.setItem("premium:panel", "0");
  speed = screen = 0;
  reviewing = null;
  elapsed = 0;
  logs = [];
  cardTimes.clear();
  save(true);
  update();
}
let elapsed = 0,
  previous = performance.now();
window.setInterval(() => {
  const now = performance.now(),
    dt = Math.min(1000, now - previous);
  previous = now;
  if (
    !speed ||
    reviewing !== null ||
    game.office < 0 ||
    game.ending ||
    game.audit.pending ||
    editionDue(game) ||
    roadmapDue(game)
  )
    return;
  elapsed += dt * speed;
  const interval = (game.p.minutes * 60000) / 365;
  while (elapsed >= interval && !game.ending) {
    elapsed -= interval;
    for (const c of game.cards)
      if (c.due <= game.day + 1)
        log("ignored", { id: c.id, default: events.cards[c.type].default });
    tick(game);
    recordDay(game);
    for (const c of game.cards)
      if (!cardTimes.has(c.id)) {
        cardTimes.set(c.id, Date.now());
        log("arrival", {
          id: c.id,
          title: c.title,
          due: c.due,
          emergency: !!events.cards[c.type].emergency,
        });
      }
    if (game.ending) {
      speed = 0;
      trackScreen();
      log("ending", { ending: game.ending });
      void finish()?.catch(() => {});
    }
    const breaking = game.audit.pending || editionDue(game) || roadmapDue(game);
    if (!game.ending && (game.day % 5 === 0 || breaking)) scheduleSave();
    update();
    if (breaking) {
      elapsed = 0;
      break;
    }
  }
}, 100);
if (game.ending) retryArchive();
window.addEventListener("pagehide", () => {
  trackScreen();
  save(true);
});
export const money = (n: number, compact = false) =>
  new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: compact ? 2 : 0,
    notation: compact ? "compact" : "standard",
  }).format(n);
export const pct = (n: number) => n.toFixed(1) + "%";
export function date(day: number) {
  const d = new Date(Date.UTC(2025, 0, (day % 365) + 1));
  return (
    d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }) +
    " " +
    (2025 + Math.floor(day / 365))
  );
}
export const city = (id: number) => world.cities[id].name;
