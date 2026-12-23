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
import {
  deserializeGame,
  serializeGame,
  saveKey,
  logKey,
  saveVersion,
} from "./save";
import { checkCareer } from "./career";
import {
  emergencyKind,
  eventTitle,
  isMuted,
  mutedMessages,
  upcomingRenewals,
  storyKind,
} from "./messages";
import { cyberReport, paperDue } from "../engine/marketNews";
import { act } from "../engine/actions";
import { tick, report } from "../engine/tick";

function load() {
  // Retire only obsolete active companies and their logs. Archives and preferences are independent.
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    const match = key?.match(/^premium:(?:save|log)(?::(\d+))?$/);
    if (key && match && Number(match[1] ?? 0) < saveVersion)
      localStorage.removeItem(key);
  }
  const raw = localStorage.getItem(saveKey);
  if (raw) {
    try {
      return deserializeGame(raw);
    } catch {
      console.warn("Unable to restore save");
    }
  }
  localStorage.removeItem(logKey);
  sessionStorage.removeItem("premium:panel");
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
// Long campaigns can exceed localStorage's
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
export let productFocus: { line: number; area?: number } = { line: 0 };
export let projectFocus: string | undefined;
export let officeFocus = -1;
export let networkFocus = 0;
export function reviewNetwork() {
  changeSpeed(0);
  networkFocus++;
  go(Screen.Investments);
}
export function reviewOffice(area: number) {
  officeFocus = area;
  go(Screen.Country);
}
export let partnerFocus = -1;
export function selectPartner(id: number) {
  partnerFocus = id;
  update();
}
export let claimsFocus:
  { line: number; area: number; age?: number } | undefined;
export let interviewFocus: number | undefined;
// A new case or a later finding can stop play before the player opens its pin.
let interviewPause: { id: number; speed: number } | undefined;
export function closeInterviewFile() {
  const pause = interviewPause;
  const resume = pause && pause.id === interviewFocus && !interviewDue(game);
  interviewFocus = undefined;
  if (resume) {
    interviewPause = undefined;
    changeSpeed(pause.speed);
  } else update();
}
export function reviewInterview(id: number) {
  if (speed) interviewPause = { id, speed };
  // A saved, undecided case has no previous browser speed.
  else if (
    !interviewPause &&
    interviewDue(game) &&
    game.interviews?.[0].claim.id === id
  )
    interviewPause = { id, speed: 1 };
  interviewFocus = id;
  changeSpeed(0);
  go(Screen.Country);
}
export function reviewClaims(line: number, area: number, age?: number) {
  claimsFocus = { line, area, ...(age !== undefined && { age }) };
  go(Screen.DataRoom);
}
export function reviewProduct(line: number, area?: number) {
  productFocus = { line, area };
  go(Screen.Products);
}
export function reviewProject(id: string) {
  projectFocus = id;
  go(Screen.Research);
}
export function openPrevention(plan: Plan) {
  preventionDraft = plan;
  go(Screen.Campaigns);
}
export let underwritingView: "Underwriter" | "Compliance" = "Underwriter";
export function openUnderwriting(view: typeof underwritingView) {
  underwritingView = view;
  if (screen === Screen.Underwriting) update();
  else go(Screen.Underwriting);
}
export function go(id: ScreenId) {
  if (id !== Screen.Underwriting) underwritingView = "Underwriter";
  if (id !== Screen.Investments) networkFocus = 0;
  if (id !== Screen.Country) officeFocus = -1;
  if (id !== Screen.Country) interviewFocus = undefined;
  if (id !== Screen.Partners) partnerFocus = -1;
  if (id !== Screen.DataRoom) claimsFocus = undefined;
  if (id !== Screen.Products) productFocus = { line: 0 };
  if (id !== Screen.Research) projectFocus = undefined;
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
const sickLeaveKey = "premium:sickLeaveAlerts";
const workloadKey = "premium:workloadAlerts";
export let workloadAlerts = localStorage.getItem(workloadKey) === "on";
export let workloadTeams: number[] = [];
export function toggleWorkloadAlerts() {
  workloadAlerts = !workloadAlerts;
  localStorage.setItem(workloadKey, workloadAlerts ? "on" : "off");
  update();
}
export let sickLeaveAlerts = localStorage.getItem(sickLeaveKey) !== "off";
export let sickLeaveTeams: number[] = [];
export function toggleSickLeaveAlerts() {
  sickLeaveAlerts = !sickLeaveAlerts;
  localStorage.setItem(sickLeaveKey, sickLeaveAlerts ? "on" : "off");
  update();
}
export function workforceAlertDue() {
  return sickLeaveTeams.length > 0 || workloadTeams.length > 0;
}
export function dismissWorkforceAlert(view = false) {
  sickLeaveTeams = [];
  workloadTeams = [];
  if (view) {
    changeSpeed(0);
    go(Screen.Workforce);
  } else update();
}
export let annualReportPause: number | undefined;
export function closeAnnualReport() {
  const resume = annualReportPause;
  if (resume === undefined) return;
  annualReportPause = undefined;
  changeSpeed(resume);
}
export function changeSpeed(n: number) {
  if (annualReportPause !== undefined) return;
  reviewing = null;
  speed = game.ending || interviewDue(game) ? 0 : n;
  if (speed) interviewPause = undefined;
  log("speed", { speed });
  update();
}
export function emergencyCards(g: Game) {
  return g.cards.filter((card) => events.cards[card.type].emergency);
}
// Freeze the selection for an open edition. Checking a box must not remove
// the current story or resume the clock while the player is still reading.
let editionMutes = mutedMessages();
function answerMutedEmergencies() {
  for (const card of emergencyCards(game)) {
    if (editionMutes.has(emergencyKind(game, card)))
      dispatch({
        kind: "respond",
        id: card.id,
        choice: events.cards[card.type].default,
      });
  }
}

export function paperContent(g: Game) {
  const muted = g === game ? editionMutes : mutedMessages();
  const deliveries = muted.has("delivery")
    ? []
    : g.rd.history.filter((item) => item.day === g.day && !item.delay);
  // An emergency story stays in the edition only while its own response
  // is pending. This also survives a reload partway through a busy day.
  const pending = new Set(
    emergencyCards(g)
      .filter((card) => card.day === g.day)
      .map((card) => eventTitle(card.title)),
  );
  const stories = g.marketNews.headlines
    .filter((item) => item.day === g.day && item.article)
    .map((item) => ({ item, kind: storyKind(item.title) }))
    .filter(
      ({ item, kind }) =>
        !muted.has(kind) &&
        (kind === "market" || pending.has(eventTitle(item.title))),
    );
  const cyber = muted.has("cyber") ? null : cyberReport(g);
  const service = g.audit.complaintStats;
  const serviceComplaints =
    service?.noticeDay === g.day && g.marketNews.readDay !== g.day
      ? service.unstaffed
      : 0;
  return { deliveries, stories, cyber, serviceComplaints };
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
export function renewalReminders(g: Game) {
  const muted = g === game ? editionMutes : mutedMessages();
  return g.ending || g.marketNews.readDay === g.day || muted.has("renewal")
    ? []
    : upcomingRenewals(g);
}
export function missedPartnerRenewals(g: Game) {
  const muted = g === game ? editionMutes : mutedMessages();
  if (g.ending || g.marketNews.readDay === g.day || muted.has("offer"))
    return [];
  return g.offers.flatMap((offer, id) =>
    offer.ended === g.day && offer.deal.response === "missed" ? [id] : [],
  );
}
export function newsDue(g: Game) {
  if (!g.ending && emergencyCards(g).length) return true;
  if (missedPartnerRenewals(g).length) return true;
  if (renewalReminders(g).length) return true;
  if (!paperDue(g)) return false;
  const { deliveries, stories, cyber, serviceComplaints } = paperContent(g);
  return (
    !!cyber || !!serviceComplaints || deliveries.length > 0 || stories.length > 0
  );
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
function investmentValue(a: Action) {
  if (a.kind === "trade") return game.stocks[a.sector]?.units;
  if (a.kind === "short") return game.stocks[a.sector]?.short?.units;
  if (a.kind === "rule" && a.key === "inside") return !!game.rules.inside;
}
export function dispatch(a: Action) {
  if (game.ending || (a.kind === "tune" && game.campaign?.mode === "ranked"))
    return;
  const responding = a.kind === "respond" || a.kind === "reinforce";
  if (responding) {
    if (reviewing === a.id) reviewing = null;
    log("response", {
      id: a.id,
      ms: Date.now() - (cardTimes.get(a.id) ?? Date.now()),
    });
  }
  log("decision", { action: a });
  // Construction is recorded by the engine only once the project is funded.
  if (a.kind !== "branch") logDecision(game, a);
  const launchLine =
    a.kind === "product" && !game.products[a.line] ? a.line : undefined;
  const before = investmentValue(a);
  const emergency =
    responding && emergencyCards(game).find((card) => card.id === a.id);
  act(game, a);
  if (
    emergency &&
    !game.cards.includes(emergency) &&
    paperDue(game) &&
    !newsDue(game)
  )
    game.marketNews.readDay = game.day;
  checkCareer(game, "action", launchLine);
  if (a.kind === "decideClaim" || a.kind === "assess") interviewFocus = a.id;
  if (a.kind === "office") speed = 1;
  // Keep the trading day open for follow-up orders until the player resumes.
  if (speed && before !== investmentValue(a)) changeSpeed(0);
  else update();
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
  sickLeaveAlerts = true;
  sickLeaveTeams = [];
  localStorage.removeItem(sickLeaveKey);
  workloadAlerts = false;
  workloadTeams = [];
  localStorage.removeItem(workloadKey);
  annualReportPause = undefined;
  editionMutes = mutedMessages();
  checkCareer(game, "load");
  opportunity = partnerFocus = -1;
  officeFocus = -1;
  networkFocus = 0;
  claimsFocus = undefined;
  interviewFocus = undefined;
  interviewPause = undefined;
  productFocus = { line: 0 };
  projectFocus = undefined;
  preventionDraft = undefined;
  started = Date.now();
  screen = Screen.Country;
  underwritingView = "Underwriter";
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

// A game saved while an emergency was open may now have its type muted.
answerMutedEmergencies();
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
    workforceAlertDue() ||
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
    const period = game.period;
    const withinLimit =
      sickLeaveAlerts && game.teams.map((team) => team.sick <= 0.1);
    tick(game);
    if (workloadAlerts && !game.ending)
      workloadTeams = game.teams.flatMap((team, i) =>
        team.count && team.over === 14 ? [i] : [],
      );
    if (withinLimit && !game.ending)
      sickLeaveTeams = game.teams.flatMap((team, i) =>
        withinLimit[i] && team.count && team.sick > 0.1 ? [i] : [],
      );
    editionMutes = mutedMessages();
    checkCareer(game, "day");
    opportunity = -1;
    if (!isMuted("offer")) {
      opportunity = game.offers.findIndex(
        (o) => o.deal.renewal?.day === game.day,
      );
      if (opportunity < 0)
        opportunity = game.offers.findIndex(
          (o) => o.arrives === game.day && o.state === "pending",
        );
    }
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
    answerMutedEmergencies();
    if (game.ending) {
      speed = 0;
      trackScreen();
      log("ending", { ending: game.ending });
      void finish()?.catch(() => {});
    }
    const departure = game.resignations.at(-1)?.day === game.day;
    const empty =
      departure &&
      !isMuted("resignation") &&
      game.resignations.some(
        (n) => n.day === game.day && !game.teams[n.team].count,
      );
    if (empty) speed = 0;
    const file = game.interviews?.[0];
    const interview =
      file &&
      (interviewDue(game) || (file.refusal && file.result?.day === game.day));
    if (interview) {
      interviewPause = { id: file.claim.id, speed };
      speed = 0;
      interviewFocus = undefined;
    }
    // Preserve any independent stop on the same day, including game over.
    const yearClosed = game.period !== period;
    if (yearClosed) {
      annualReportPause = speed;
      speed = 0;
    }
    const breaking =
      yearClosed ||
      interview ||
      empty ||
      game.audit.pending ||
      editionDue(game) ||
      workforceAlertDue();
    if (!game.ending && (game.day % 5 === 0 || breaking || departure))
      scheduleSave();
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
