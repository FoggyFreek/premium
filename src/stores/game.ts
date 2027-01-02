import LZ from "lz-string";
import { useSyncExternalStore } from "react";
import { Screen, type ScreenId } from "../lib/screens";
import type { Plan } from "../engine/prevention";
import { archive, historyRows, packedRun } from "./archive";
import type { Run } from "../lib/runs";
import {
  dailySetting,
  logDecision,
  openingLabel,
  supersedeDecision,
} from "../engine/journal";
import { rankedSeed, startCompany, type Setup } from "../engine/campaign";
import {
  type Action,
  type Game,
  balance,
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
  monthsKey,
  saveVersion,
} from "./save";
import { monthHistory } from "./monthHistory";
import { checkCareer } from "./career";
import { advanceDay, dayStops, emergencyCards, stopped } from "./day";
import {
  emergencyKind,
  eventTitle,
  mutedMessages,
  setLessonMutes,
  upcomingRenewals,
  storyKind,
} from "./messages";
import { cyberReport, paperDue, regulatorNews } from "../engine/marketNews";
import { act } from "../engine/actions";
import { validAction } from "../engine/validAction";
import { editStaffPlan, previewStaff, type StaffChange } from "./staffPlan";
import { juristTeam } from "../engine/systems";
import { report } from "../engine/tick";

export { emergencyCards };

function load() {
  // Retire only obsolete active companies and their logs. Archives and preferences are independent.
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    const match = key?.match(/^premium:(?:save|log|months)(?::(\d+))?$/);
    if (key && match && Number(match[1] ?? 0) < saveVersion)
      localStorage.removeItem(key);
  }
  const raw = localStorage.getItem(saveKey);
  if (raw) {
    try {
      return deserializeGame(raw, localStorage.getItem(monthsKey));
    } catch {
      console.warn("Unable to restore save");
    }
  }
  localStorage.removeItem(logKey);
  localStorage.removeItem(monthsKey);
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
// The autosave log can end in an uncommitted plan. Keep it separate from
// telemetry and the decisions that replay the company.
let staffPlan: StaffChange[] = [];
if (logs.at(-1)?.kind === "staffPlan") {
  const draft = logs.pop()!;
  if (!game.ending && draft.day === game.day && Array.isArray(draft.actions))
    for (const a of draft.actions)
      if (validAction(a) && a.kind === "staff")
        editStaffPlan(game, staffPlan, a);
}
export function plannedWorkforce(g: Game) {
  return g === game ? previewStaff(g, staffPlan) : g;
}
const cardTimes = new Map<number, number>(
  game.cards.map((c) => [c.id, Date.now()]),
);
const listeners = new Set<() => void>();
function update() {
  revision++;
  listeners.forEach((f) => f());
}
export const subscribe = (cb: () => void) => {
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
  const entry = {
    time: new Date().toISOString(),
    day: game.day,
    kind,
    ...fields,
  };
  logs.push(entry);
  return entry;
}
// A tutorial shows another company while the player's own one is parked. It has
// no save, log, archive or awards, and closing the page returns to the save.
let parked:
  | {
      game: Game;
      logs: typeof logs;
      staffPlan: StaffChange[];
      screen: ScreenId;
      accepts?: (action: Action) => boolean;
    }
  | undefined;
export const visiting = () => !!parked;

// Keep the original challenge and terms on an older save. result() already
// excludes it from ranking. Switching to sandbox would change its trading rules.
const acknowledged = new WeakSet<Game>();
export function oldChallenge(g: Game) {
  return g.campaign?.mode === "ranked" && g.balanceVersion !== balance.version;
}
let release: "current" | "offline" | "stale" = "current";
let watching = false;
let checking: Promise<void> | undefined;
let finalCheck: Game | undefined;
function ranked() {
  return !parked && !game.ending && game.campaign?.mode === "ranked";
}
export function releaseNotice() {
  if (!ranked()) return;
  if (release === "stale") return "stale";
  if (oldChallenge(game)) return acknowledged.has(game) ? undefined : "old";
  if (release === "offline") return "offline";
}
export function continueUnranked() {
  if (releaseNotice() !== "old") return;
  acknowledged.add(game);
  answerMutedEmergencies();
  update();
}
export function checkRelease() {
  if (checking) return checking;
  checking = (async () => {
    let status: typeof release;
    try {
      const response = await fetch("/api/scores?release", {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw Error();
      const { version } = await response.json();
      if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version))
        throw Error();
      status = version === balance.version ? "current" : "stale";
    } catch {
      status = release === "stale" ? "stale" : "offline";
    }
    const changed = status !== release;
    release = status;
    if (releaseNotice() && speed) {
      speed = 0;
      clearTimeout(timer);
      save(true);
    }
    if (changed) update();
  })().finally(() => {
    checking = undefined;
  });
  return checking;
}
export function watchRelease() {
  watching = true;
  const check = () => void checkRelease();
  const visible = () => {
    if (!document.hidden) check();
  };
  check();
  window.addEventListener("focus", check);
  window.addEventListener("online", check);
  window.addEventListener("pageshow", check);
  document.addEventListener("visibilitychange", visible);
  const poll = window.setInterval(check, 60_000);
  return () => {
    watching = false;
    window.clearInterval(poll);
    window.removeEventListener("focus", check);
    window.removeEventListener("online", check);
    window.removeEventListener("pageshow", check);
    document.removeEventListener("visibilitychange", visible);
  };
}
const awards = (event: "load" | "action" | "day", launchLine?: number) => {
  if (!parked) checkCareer(game, event, launchLine);
};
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
const decisions = () =>
  logs
    .filter((entry) => entry.kind === "decision")
    .map(({ day, action }) => [day, action]) as Run;
let writing = Promise.resolve();
// Long campaigns can exceed localStorage's
// quota. Compress off the UI thread, flushing synchronously on page exit.
let compressor: Worker | undefined;
type Snapshot = {
  revision: number;
  raw: string;
  log: string;
  months: ReturnType<typeof monthHistory>;
};
let compressing: Snapshot | undefined;
let waiting: Snapshot | undefined;
let saveRevision = 0;
let savedRevision = 0;
function writeSave(value: string, { revision, log, months }: Snapshot) {
  // Months go first, so a save never counts on history that isn't there yet.
  // Another tab can replace them. Compare with what is actually stored.
  if (months.count && localStorage.getItem(monthsKey) !== months.text)
    localStorage.setItem(monthsKey, months.text);
  localStorage.setItem(saveKey, value);
  localStorage.setItem(logKey, log);
  if (!months.count) localStorage.removeItem(monthsKey);
  savedRevision = revision;
  storageWarning = "";
}
// Finish one save before starting the next. On a slow computer the clock can
// ask for saves faster than they compress, so only the newest one waits.
function compress(next?: Snapshot) {
  waiting = undefined;
  if (!next || next.revision <= savedRevision) return;
  if (!compressor) {
    compressor = new Worker(new URL("./saveWorker.ts", import.meta.url), {
      type: "module",
    });
    compressor.onmessage = ({ data }) => {
      const done = compressing;
      compressing = undefined;
      // A direct save on page exit or for a new company may be newer.
      if (done && done.revision > savedRevision)
        try {
          writeSave("lz:" + data.compressed, done);
        } catch {
          storageWarning = "Autosave failed · Check browser storage";
        }
      compress(waiting);
    };
    compressor.onerror = () => {
      compressing = waiting = undefined;
      storageWarning = "Autosave failed · Compression unavailable";
    };
  }
  compressing = next;
  compressor.postMessage({ raw: next.raw, revision: next.revision });
}
function save(flush = false) {
  if (parked) return;
  const revision = ++saveRevision;
  try {
    const months = monthHistory(game);
    const raw = serializeGame(game, months.count);
    // Taken with the game. Decisions made while a worker compresses the save
    // must not end up in the log of an older day.
    const log = JSON.stringify(
      staffPlan.length && !game.ending
        ? [...logs, { kind: "staffPlan", day: game.day, actions: staffPlan }]
        : logs,
    );
    const snapshot = { revision, raw, log, months };
    try {
      writeSave(raw, snapshot);
    } catch (error) {
      if ((error as Error).name !== "QuotaExceededError") throw error;
      if (flush || typeof Worker === "undefined") {
        writeSave("lz:" + LZ.compressToUTF16(raw), snapshot);
      } else if (compressing) waiting = snapshot;
      else compress(snapshot);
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
    changeSpeed(parked ? 0 : pause.speed);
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
  if (!parked) sessionStorage.setItem("premium:panel", String(id));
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
export let juristAdviceDue = false;
export function workforceAlertDue() {
  return (
    juristAdviceDue || sickLeaveTeams.length > 0 || workloadTeams.length > 0
  );
}
export function dismissWorkforceAlert(view = false) {
  juristAdviceDue = false;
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
  speed = game.ending || interviewDue(game) || releaseNotice() ? 0 : n;
  if (speed) {
    interviewPause = undefined;
    if (staffPlan.length) {
      for (const action of staffPlan) recordDecision(action);
      staffPlan = [];
      awards("action");
      scheduleSave();
    }
  }
  log("speed", { speed });
  update();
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
  const regulator = regulatorNews(g);
  if (g.ending)
    return {
      regulator,
      rivalMoves: [],
      sales: [],
      deliveries: [],
      stories: [],
      cyber: null,
      serviceComplaints: 0,
      rumour: undefined,
    };
  const muted = g === game ? editionMutes : mutedMessages();
  const sales = g.offers.flatMap((o, i) =>
    o.sale?.newsDay === g.day && !muted.has(o.sale.outcome ? "market" : "offer")
      ? [i]
      : [],
  );
  const rivalMoves =
    !muted.has("market") &&
    g.rivalReview?.day === g.day &&
    g.marketNews.readDay !== g.day
      ? g.rivalReview.moves
      : [];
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
  const rumour =
    g.audit.column?.day === g.day && g.marketNews.readDay !== g.day
      ? g.audit.column.topic
      : undefined;
  return {
    deliveries,
    stories,
    cyber,
    serviceComplaints,
    regulator,
    rumour,
    rivalMoves,
    sales,
  };
}
// A transient introduction only. The offer itself follows its usual lifecycle.
export let opportunity = -1;
// Each launch gets its own edition, independent of the day's read status.
export let launchEdition:
  { kind: "headquarters" } | { kind: "product"; line: number } | undefined;
export function announceHeadquarters() {
  if (parked) return;
  launchEdition = { kind: "headquarters" };
  update();
}
export function announceProduct(line: number) {
  launchEdition = { kind: "product", line };
  go(Screen.Country);
}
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
// Use the dated announcements so an unread opening survives a reload.
export function officeOpenings(g: Game) {
  const openings: { area: number; headline: string }[] = [];
  if (g.ending || g.marketNews.readDay === g.day) return openings;
  for (let i = g.newsArchive.length - 1; i >= 0; i--) {
    const { day, headline } = g.newsArchive[i];
    if (day !== g.day) break;
    const area = g.offices.findIndex(
      (office, index) => office.level && openingLabel(g, index) === headline,
    );
    if (area >= 0) openings.push({ area, headline });
  }
  return openings.reverse();
}
// The closing edition precedes the score screen. Finished runs are already
// archived and cannot accept a readPaper action.
let closingEdition = false;
export function newsDue(g: Game) {
  if (g.ending) return g === game && closingEdition;
  if (emergencyCards(g).length) return true;
  if (missedPartnerRenewals(g).length) return true;
  if (renewalReminders(g).length) return true;
  if (officeOpenings(g).length) return true;
  if (!paperDue(g)) return false;
  const {
    deliveries,
    stories,
    cyber,
    serviceComplaints,
    regulator,
    rumour,
    rivalMoves,
    sales,
  } = paperContent(g);
  return (
    !!regulator ||
    !!rumour ||
    !!cyber ||
    !!serviceComplaints ||
    rivalMoves.length > 0 ||
    sales.length > 0 ||
    deliveries.length > 0 ||
    stories.length > 0
  );
}
export function editionDue(g: Game) {
  return (
    newsDue(g) ||
    (!g.ending &&
      g === game &&
      (opportunity >= 0 || launchEdition !== undefined))
  );
}
export function dismissPaper(paused = false) {
  if (launchEdition) {
    launchEdition = undefined;
    if (paused) changeSpeed(0);
    else update();
    return;
  }
  if (game.ending) {
    closingEdition = false;
    update();
    return;
  }
  dispatch({ kind: "readPaper" });
  if (paused) changeSpeed(0);
}
export function acknowledgeAudit() {
  dispatch({ kind: "closeAudit" });
  dismissPaper(true);
}
function investmentValue(a: Action) {
  if (a.kind === "trade") return game.stocks[a.sector]?.units;
  if (a.kind === "short") return game.stocks[a.sector]?.short?.units;
  if (a.kind === "rule" && a.key === "inside") return !!game.rules.inside;
}
function hiresJurist(a: Action) {
  return a.kind === "staff" && a.team === juristTeam && a.delta > 0;
}
// Look back only through today's decisions, including after a mid-day reload.
// Keep the newest entry in place so its time and order stay accurate.
function compactDecision(a: Action, before: number) {
  const setting = dailySetting(a);
  if (!setting) return;
  let consecutive = true;
  for (let i = logs.length - 2; i >= 0 && logs[i].day === game.day; i--) {
    if (logs[i].kind !== "decision") continue;
    const previous = logs[i].action as Action;
    if (dailySetting(previous)?.key === setting.key) {
      supersedeDecision(game, previous, before);
      if (
        setting.replay === "daily" ||
        (setting.replay === "consecutive" && consecutive)
      )
        logs.splice(i, 1);
      return;
    }
    consecutive = false;
  }
}
function recordDecision(a: Action) {
  // Replays follow "decision" entries, so a refused decision is relabelled.
  const entry = log("decision", { action: a });
  const before = game.journal?.entries.length ?? 0;
  // Construction is recorded by the engine only once the project is funded.
  const undo = a.kind === "branch" ? undefined : logDecision(game, a);
  if (act(game, a)) {
    compactDecision(a, before);
    return true;
  }
  entry.kind = "refused";
  undo?.();
  return false;
}
export function dispatch(a: Action): boolean {
  if (releaseNotice()) return false;
  // Interviews and coverage reviews require a decision while time is stopped.
  if (a.kind === "claim" && clockPaused()) return false;
  if (parked?.accepts && !parked.accepts(a)) return false;
  if (game.ending || (a.kind === "tune" && game.campaign?.mode === "ranked"))
    return false;
  const responding = a.kind === "respond" || a.kind === "reinforce";
  if (responding) {
    if (reviewing === a.id) reviewing = null;
    log("response", {
      id: a.id,
      ms: Date.now() - (cardTimes.get(a.id) ?? Date.now()),
    });
  }
  // The saved decision log distinguishes a first hire from a replacement.
  const firstJurist =
    hiresJurist(a) &&
    !parked &&
    !game.rules.legal &&
    !game.teams[juristTeam].count &&
    !logs.some(
      (e) =>
        e.kind === "juristAdvice" ||
        (e.kind === "decision" && hiresJurist(e.action as Action)),
    );
  if (a.kind === "staff" && !speed && game.office >= 0) {
    if (!editStaffPlan(game, staffPlan, a)) return false;
    if (firstJurist) {
      log("juristAdvice");
      juristAdviceDue = true;
    }
    update();
    scheduleSave();
    return true;
  }
  const launchLine =
    a.kind === "product" && !game.products[a.line] ? a.line : undefined;
  const before = investmentValue(a);
  const emergency =
    responding && emergencyCards(game).find((card) => card.id === a.id);
  const accepted = recordDecision(a);
  if (accepted && firstJurist) juristAdviceDue = true;
  if (
    emergency &&
    !game.cards.includes(emergency) &&
    paperDue(game) &&
    !newsDue(game)
  )
    dispatch({ kind: "readPaper" });
  awards("action", launchLine);
  if (accepted && a.kind === "office") speed = 1;
  if (
    accepted &&
    (a.kind === "decideClaim" || a.kind === "assess") &&
    interviewFocus === a.id
  ) {
    closeInterviewFile();
  } else if (speed && before !== investmentValue(a)) {
    // Keep the trading day open for follow-up orders until the player resumes.
    changeSpeed(0);
  } else update();
  scheduleSave();
  return accepted;
}
let timer = 0;
function scheduleSave() {
  clearTimeout(timer);
  timer = window.setTimeout(save, 400);
}
export let archiveStatus: "idle" | "saving" | "saved" | "failed" = "idle";
let pending: Promise<void> | undefined;
function finish() {
  if (parked || !game.campaign || !game.ending || pending) return pending;
  game.campaign.finished ??= Date.now();
  clearTimeout(timer);
  save(true);
  archiveStatus = "saving";
  pending = archive(game, decisions()).then(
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
export async function archivedRun(id: string) {
  await pending;
  return packedRun(id);
}
export async function archivedRows() {
  await pending;

  return historyRows();
}
export async function launch(setup: Setup, seed?: number) {
  if (setup.mode === "ranked" && watching) {
    await checkRelease();
    if (release === "stale")
      throw Error("Reload the game to start a ranked company.");
    if (release !== "current")
      throw Error("Connect to check the ranked balance and try again.");
  }
  leaveVisit();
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
  leaveVisit();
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
  pending = undefined;
  archiveStatus = "idle";
  sickLeaveAlerts = true;
  localStorage.removeItem(sickLeaveKey);
  workloadAlerts = false;
  localStorage.removeItem(workloadKey);
  display(next, Screen.Country, []);
  checkCareer(game, "load");
  sessionStorage.setItem("premium:panel", String(screen));
  save(true);
  update();
}
// Put a company on screen with nothing left over from the previous one.
function display(
  next: Game,
  at: ScreenId,
  history: typeof logs,
  plan: StaffChange[] = [],
) {
  finalCheck = undefined;
  clearTimeout(timer);
  game = next;
  staffPlan = plan;
  juristAdviceDue = false;
  sickLeaveTeams = [];
  workloadTeams = [];
  annualReportPause = undefined;
  closingEdition = false;
  launchEdition = undefined;
  editionMutes = mutedMessages();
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
  screen = at;
  underwritingView = "Underwriter";
  speed = 0;
  reviewing = null;
  elapsed = 0;
  logs = history;
  cardTimes.clear();
  for (const card of game.cards) cardTimes.set(card.id, Date.now());
}
export function visitCompany(
  next: Game,
  mutes: ReadonlySet<string>,
  accepts?: (action: Action) => boolean,
) {
  if (!parked) {
    changeSpeed(0);
    clearTimeout(timer);
    save(true);
    parked = { game, logs, screen, staffPlan };
  }
  parked.accepts = accepts;
  setLessonMutes(mutes);
  display(next, Screen.Country, []);
  update();
}
export function leaveVisit() {
  if (!parked) return;
  const own = parked;
  parked = undefined;
  setLessonMutes();
  display(own.game, own.screen, own.logs, own.staffPlan);
  update();
}
// Keep the saved minutes parameter unchanged because it also sets card frequency.
export function minutesPerYear(g: Game) {
  return g.p.minutes / 2;
}

// Plays one day and shows what it brought. True when play should stop.
function playDay() {
  const muted = (editionMutes = mutedMessages());
  const day = advanceDay(game, {
    sickLeave: sickLeaveAlerts && !parked,
    workload: workloadAlerts && !parked,
    muted,
  });
  for (const c of day.ignored)
    log("ignored", {
      day: game.day - 1,
      id: c.id,
      default: events.cards[c.type].default,
    });
  ({ sickLeaveTeams, workloadTeams, opportunity } = day);
  awards("day");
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
    closingEdition = !parked && !!regulatorNews(game);
    speed = 0;
    trackScreen();
    log("ending", { ending: game.ending });
    void finish()?.catch(() => {});
  }
  if (parked) day.yearClosed = false;
  const stops = dayStops(game, day, muted, editionDue(game));
  if (stops.emptyTeam) speed = 0;
  if (stops.interview !== undefined) {
    interviewPause = { id: stops.interview, speed };
    speed = 0;
    interviewFocus = undefined;
  }
  // Preserve any independent stop on the same day, including game over.
  if (stops.yearClosed) {
    annualReportPause = speed;
    speed = 0;
  }
  const stop = stopped(stops);
  const departure = game.resignations.at(-1)?.day === game.day;
  if (!game.ending && (game.day % 5 === 0 || stop || departure)) scheduleSave();
  update();
  return stop;
}
export function clockPaused() {
  return (
    !speed ||
    reviewing !== null ||
    game.office < 0 ||
    !!game.ending ||
    !!game.audit.pending ||
    workforceAlertDue() ||
    interviewDue(game) ||
    editionDue(game)
  );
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
    releaseNotice() ||
    (checking && ranked() && !oldChallenge(game)) ||
    clockPaused()
  )
    return;
  elapsed += dt * speed;
  const interval = (minutesPerYear(game) * 60000) / 365;
  while (speed && elapsed >= interval && !game.ending) {
    if (
      watching &&
      ranked() &&
      !oldChallenge(game) &&
      game.day === game.p.years * 365 - 1 &&
      finalCheck !== game
    ) {
      const finishing = game;
      void checkRelease().then(() => {
        if (game === finishing && release === "current" && speed)
          finalCheck = game;
      });
      return;
    }
    finalCheck = undefined;
    elapsed -= interval;
    if (playDay()) {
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
