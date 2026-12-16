import { Screen, type ScreenId } from "./screens";
import type { Plan } from "./engine/prevention";
import { archive, historyRows } from "./archive";
import { logDecision, recordDay } from "./engine/journal";
import { rankedSeed, startCompany, type Setup } from "./engine/campaign";
import LZ from "lz-string";
import { useSyncExternalStore } from "react";
import {
  type Action,
  type Game,
  create,
  events,
  world,
  defaults,
} from "./engine/model";
import { deserializeGame, serializeGame } from "./save";
import { paperDue } from "./engine/marketNews";
import { act } from "./engine/actions";
import { roadmapDue } from "./engine/systems";
import { tick, report } from "./engine/tick";

// Research and development added ICT systems to the state; older saves are not read.
const saveKey = "premium:save:5",
  logKey = "premium:log:5";
function load() {
  const raw = localStorage.getItem(saveKey);
  if (raw) {
    try {
      return deserializeGame(raw);
    } catch {
      console.warn("Unable to restore save");
    }
  }
  return create(1 + Math.floor(Math.random() * 999999));
}
export let game = load();
export let speed = 0,
  screen: ScreenId =
    game.office < 0
      ? Screen.Country
      : (Number(
          sessionStorage.getItem("premium:panel") || Screen.Country,
        ) as ScreenId),
  storageWarning = "";
let revision = 0,
  started = Date.now(),
  logs: Record<string, unknown>[] = JSON.parse(
    localStorage.getItem(logKey) || "[]",
  );
if (!game.journal) {
  for (const entry of logs)
    if (
      entry.kind === "decision" &&
      entry.action &&
      typeof entry.day === "number" &&
      entry.day <= game.day
    )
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
    hrStart: game.hrStart,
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
    prevention: game.prevention,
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
    const raw = serializeGame(game);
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
export let preventionDraft: Plan | undefined;
export function openPrevention(plan: Plan) {
  preventionDraft = plan;
  go(Screen.Campaigns);
}
export function go(id: ScreenId) {
  if (id !== Screen.Campaigns) preventionDraft = undefined;
  if (game.office === -1 && id !== Screen.Country) return;
  trackScreen();
  screen = id;
  sessionStorage.setItem("premium:panel", String(id));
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
  preventionDraft = undefined;
  started = Date.now();
  screen = Screen.Country;
  sessionStorage.setItem("premium:panel", String(screen));
  speed = 0;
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
    const departure = game.resignations.at(-1)?.day === game.day;
    const empty = departure && game.resignations.some(
      (n) => n.day === game.day && !game.teams[n.team].count,
    );
    if (empty) speed = 0;
    const breaking = empty || game.audit.pending || editionDue(game) || roadmapDue(game);
    if (!game.ending && (game.day % 5 === 0 || breaking || departure)) scheduleSave();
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
export const calendarYear = (day: number) => 2025 + Math.floor(day / 365);
export function date(day: number) {
  const d = new Date(Date.UTC(2025, 0, (day % 365) + 1));
  return (
    d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }) +
    " " +
    calendarYear(day)
  );
}
export const city = (id: number) => world.cities[id].name;
