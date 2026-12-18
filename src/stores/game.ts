import LZ from "lz-string";
import { useSyncExternalStore } from "react";
import { Screen, type ScreenId } from "../lib/screens";
import type { Plan } from "../engine/prevention";
import { archive, historyRows } from "./archive";
import { logDecision, recordDay } from "../engine/journal";
import { rankedSeed, startCompany, type Setup } from "../engine/campaign";
import {
  type Action,
  type Game,
  create,
  events,
  defaults,
  interviewDue,
} from "../engine/model";
import { deserializeGame, serializeGame } from "./save";
import { checkCareer } from "./career";
import { paperDue } from "../engine/marketNews";
import { act } from "../engine/actions";
import { tick, report } from "../engine/tick";

// Start fresh when seeded regional risks change. Keep earlier saves and logs separate.
const saveKey = "premium:save:7",
  logKey = "premium:log:7";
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
checkCareer(game, "load");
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
    trainingCapStart: game.trainingCapStart,
    skillDecayStart: game.skillDecayStart,
    pricingStart: game.pricingStart,
    impactStart: game.impactStart,
    cyberStart: game.cyberStart,
    backlogStart: game.backlogStart,
    classicOffers: game.classicOffers,
    interviewVersion: game.interviews ? 2 : 0,
    storyStart: game.storyStart,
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
export let productFocus = 0;
export let partnerFocus = -1;
export function selectPartner(id: number) {
  partnerFocus = id;
  update();
}
export let claimsFocus: { line: number; area: number } | undefined;
export let interviewFocus: number | undefined;
export function closeInterviewFile() {
  interviewFocus = undefined;
  update();
}
export function reviewInterview(id: number) {
  interviewFocus = id;
  changeSpeed(0);
  go(Screen.Claims);
}
export function reviewClaims(line: number, area: number) {
  claimsFocus = { line, area };
  go(Screen.DataRoom);
}
export function reviewProduct(line: number) {
  productFocus = line;
  go(Screen.Products);
}
export function openPrevention(plan: Plan) {
  preventionDraft = plan;
  go(Screen.Campaigns);
}
export function go(id: ScreenId) {
  if (id !== Screen.Claims) interviewFocus = undefined;
  if (id !== Screen.Partners) partnerFocus = -1;
  if (id !== Screen.DataRoom) claimsFocus = undefined;
  if (id !== Screen.Products) productFocus = 0;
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
  speed = game.ending || interviewDue(game) ? 0 : n;
  log("speed", { speed });
  update();
}
export function emergencyCards(g: Game) {
  return g.cards.filter((card) => events.cards[card.type].emergency);
}
// A transient introduction only. The offer itself follows its usual lifecycle.
export let opportunity = -1;
export function closeOpportunity(view = false) {
  const id = opportunity;
  opportunity = -1;
  if (view && id >= 0) {
    partnerFocus = id;
    changeSpeed(0);
    go(Screen.Partners);
  } else update();
}
export function newsDue(g: Game) {
  return paperDue(g) || (!g.ending && emergencyCards(g).length > 0);
}
export function editionDue(g: Game) {
  return newsDue(g) || (g === game && opportunity >= 0);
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
  const launchLine = a.kind === "product" && !game.products[a.line] ? a.line : undefined;
  act(game, a);
  checkCareer(game, "action", launchLine);
  if (a.kind === "decideClaim") interviewFocus = a.id;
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
  checkCareer(game, "load");
  opportunity = partnerFocus = -1;
  claimsFocus = undefined;
  interviewFocus = undefined;
  productFocus = 0;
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
// Keep the saved minutes parameter unchanged because it also sets card frequency.
export function minutesPerYear(g: Game) {
  return g.p.minutes / 2;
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
    interviewDue(game) ||
    editionDue(game)
  )
    return;
  elapsed += dt * speed;
  const interval = (minutesPerYear(game) * 60000) / 365;
  while (elapsed >= interval && !game.ending) {
    elapsed -= interval;
    for (const c of game.cards)
      if (c.due <= game.day + 1)
        log("ignored", { id: c.id, default: events.cards[c.type].default });
    tick(game);
    checkCareer(game, "day");
    opportunity = game.offers.findIndex(
      (o) => o.arrives === game.day && o.state === "pending",
    );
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
    const file = game.interviews?.[0];
    const interview = interviewDue(game) || (file?.refusal && file.result?.day === game.day);
    if (interview) {
      speed = 0;
      interviewFocus = file?.claim.id;
    }
    const breaking = interview || empty || game.audit.pending || editionDue(game);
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

export function rule(key: string, value: number) {
  dispatch({ kind: "rule", key, value });
}
