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
import { restoreMarkets } from "./engine/markets";
import { paperDue } from "./engine/marketNews";
import { restoreAnalytics } from "./engine/analytics";
import { desk } from "./engine/underwriting";
import { act } from "./engine/actions";
import { tick } from "./engine/tick";

// The seeded republic changed what a seed means; older saves are not read.
const saveKey = "premium:save:4",
  logKey = "premium:log:4";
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
      const data = JSON.parse(raw);
      restoreMarkets(data);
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
    seed: game.seed,
    day: game.day,
    screen,
    initial: game.initial,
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
function save() {
  try {
    const { agents, ...state } = game;
    const records = agents.map((a) => mutable.map((k) => a[k]));
    localStorage.setItem(
      saveKey,
      JSON.stringify({ ...state, agents: records }),
    );
    localStorage.setItem(logKey, JSON.stringify(logs));
    storageWarning = "";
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
export function changeSpeed(n: number) {
  speed = game.ending ? 0 : n;
  log("speed", { speed });
  update();
}
export function dismissPaper(paused = false) {
  game.marketNews.readDay = game.day;
  if (paused) changeSpeed(0);
  else update();
  scheduleSave();
}
export function dispatch(a: Action) {
  if (a.kind === "respond")
    log("response", {
      id: a.id,
      ms: Date.now() - (cardTimes.get(a.id) ?? Date.now()),
    });
  log("decision", { action: a });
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
export function restart(seed: number, params = defaults) {
  trackScreen();
  save();
  game = create(seed, params);
  sessionStorage.setItem("premium:panel", "0");
  speed = screen = 0;
  elapsed = 0;
  logs = [];
  cardTimes.clear();
  update();
  scheduleSave();
}
let elapsed = 0,
  previous = performance.now();
window.setInterval(() => {
  const now = performance.now(),
    dt = Math.min(1000, now - previous);
  previous = now;
  if (!speed || game.office < 0 || game.ending || paperDue(game)) return;
  elapsed += dt * speed;
  const interval = (game.p.minutes * 60000) / 365;
  while (elapsed >= interval && !game.ending) {
    elapsed -= interval;
    for (const c of game.cards)
      if (c.due <= game.day + 1)
        log("ignored", { id: c.id, default: events.cards[c.type].default });
    tick(game);
    for (const c of game.cards)
      if (!cardTimes.has(c.id)) cardTimes.set(c.id, Date.now());
    if (game.ending) {
      speed = 0;
      trackScreen();
      log("ending", { ending: game.ending });
    }
    const breaking = paperDue(game);
    if (game.day % 5 === 0 || game.ending || breaking) scheduleSave();
    update();
    if (breaking) {
      elapsed = 0;
      break;
    }
  }
}, 100);
window.addEventListener("pagehide", () => {
  trackScreen();
  save();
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
