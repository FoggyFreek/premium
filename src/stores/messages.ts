import { useSyncExternalStore } from "react";
import { events, type Card, type Game } from "../engine/model";
import { directReach } from "../engine/partners";
import { monthStarts } from "../engine/seasonality";

// Keep these browser preferences independent of company saves and action logs.
const storageKey = "premium:mutedMessages";
export const messageNames = new Map<string, string>([
  ["offer", "Partner offers"],
  ["renewal", "Policy renewals"],
  ["delivery", "R&D deliveries"],
  ["cyber", "Cyber incidents"],
  ["resignation", "Resignations"],
  ["achievement", "Achievements"],
  ["storm", "Storms"],
  ["flood", "Floods"],
  ["fire", "Wildfires"],
  ["theft", "Theft waves"],
  ["pileup", "Motorway pile-ups"],
  ["spree", "Coordinated thefts"],
  ["epidemic", "Epidemics"],
  ["market", "Market news"],
  ["emergency", "Emergency response"],
]);
for (const [kind, title] of events.shocks) messageNames.set(kind, title);
for (const [type, spec] of events.cards.entries())
  if (!spec.emergency) messageNames.set("request:" + type, spec.title);

export function readMutedMessages(): ReadonlySet<string> {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(stored))
      return new Set(stored.filter((kind) => messageNames.has(kind)));
  } catch {
    // Missing or damaged preferences should never prevent play.
  }
  return new Set();
}

let muted = readMutedMessages();
export let messageWarning = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
// A lesson chooses its own messages without touching the player's preferences.
let lessonMutes: ReadonlySet<string> | undefined;
export function setLessonMutes(value?: ReadonlySet<string>) {
  lessonMutes = value;
  listeners.forEach((listener) => listener());
}
export const mutedMessages = () => lessonMutes ?? muted;
export function useMutedMessages() {
  return useSyncExternalStore(subscribe, mutedMessages);
}
export function useMutePreferences() {
  return useSyncExternalStore(subscribe, () => muted);
}
export function isMuted(kind: string) {
  return mutedMessages().has(kind);
}
export function setMuted(kind: string, value: boolean) {
  if (!messageNames.has(kind)) return;
  const next = new Set(muted);
  if (value) next.add(kind);
  else next.delete(kind);
  muted = next;
  try {
    localStorage.setItem(storageKey, JSON.stringify([...muted]));
    messageWarning = false;
  } catch {
    messageWarning = true;
  }
  listeners.forEach((listener) => listener());
}

export function routineCards(cards: Card[], reviewing: number | null) {
  return cards.filter(
    (card) =>
      !events.cards[card.type].emergency &&
      (card.id === reviewing || !isMuted("request:" + card.type)),
  );
}

// Group each product's first renewal month of the year into one edition,
// 30 days before that month starts. Later launches can first renew midyear.
export function upcomingRenewals(g: Game) {
  const start = g.day + 30;
  const month = monthStarts.indexOf(start % 365);
  if (month < 0 || start >= g.p.years * 365) return [];
  const yearStart = start - monthStarts[month];
  const end = yearStart + (monthStarts[month + 1] ?? 365);
  const rows = g.products.map((_, line) => ({
    line,
    first: Infinity,
    count: 0,
  }));
  for (const id of g.book) {
    const a = g.agents[id];
    if (!g.products[a.line] || !directReach(g, a)) continue;
    // renewPolicies processes household i on day 1 + i % 365.
    const day = yearStart + 1 + (id % 365);
    const row = rows[a.line];
    if (day > g.day && day <= end) {
      row.first = Math.min(row.first, day);
      if (day > start) row.count += a.count;
    }
  }
  return rows
    .filter(
      ({ line, first, count }) =>
        count &&
        first > start &&
        (g.day < yearStart || !g.lines[line].eligible),
    )
    .sort((a, b) => a.first - b.first);
}

// The ticker stores plain English headlines. Match their original templates
// before translation, leaving the full archive and simulation data intact.
export function mutedHeadline(headline: string) {
  if (!muted.size) return false;
  if (
    /^(?:Veritas|Harbour Mutual|Your company) (?:buys |keeps its |suspends .+ quotes in )/.test(
      headline,
    ) ||
    /^(Price war as |(?:Veritas|Harbour Mutual) (?:enters |launches |cuts .+ prices to win back market share|starts matching discounts|raises rates|cuts rates|turns away repeat claimants|requires proof of purchase))/.test(
      headline,
    )
  )
    return isMuted("market");
  if (
    headline.includes(" offers first refusal on ") ||
    headline.includes(" cuts the asking price for ") ||
    headline.includes(" suspends quotes and puts the ") ||
    headline.endsWith(" offers a portfolio for sale") ||
    headline.endsWith(" · A new portfolio offer is available") ||
    headline.endsWith(" · Partnership renewal due")
  )
    return isMuted("offer");
  if (headline.includes(" · One employee resigned · "))
    return isMuted("resignation");
  if (headline.startsWith("R&D · ") && headline.includes(" delivered · "))
    return isMuted("delivery");
  if (/^(Data breach|Ransomware|Regulator informed) · /.test(headline))
    return isMuted("cyber");
  const [title, response] = headline.split(/ · Response requested$| — /);
  if (response === undefined) return false;
  const request = events.cards.findIndex(
    (spec) => !spec.emergency && spec.title === title,
  );
  if (request >= 0) return isMuted("request:" + request);
  const kind = eventTitleKind(title);
  return kind !== undefined && isMuted(kind);
}

// A weather card adds severity and affected towns to its newspaper title.
export function eventTitle(title: string) {
  return title.replace(/^(Extreme|Severe) · /, "").split(" · ")[0];
}

function eventTitleKind(title: string) {
  const name = eventTitle(title);
  if (name.startsWith("Storm ")) return "storm";
  if (name.endsWith(" floods")) return "flood";
  if (name.startsWith("Wildfire near ")) return "fire";
  if (name === "Theft wave") return "theft";
  if (name === "Epidemic") return "epidemic";
  if (name === "Motorway pile-up") return "pileup";
  if (name === "Coordinated theft spree") return "spree";
  return events.shocks.find(([, title]) => title === name)?.[0];
}

export function activeDisaster(g: Game, card?: Card) {
  if (card?.hazard === undefined) return;
  return g.active.find((event) => event.hazard === card.hazard);
}

export function emergencyKind(g: Game, card: Card) {
  return (
    activeDisaster(g, card)?.kind ?? eventTitleKind(card.title) ?? "emergency"
  );
}

export function storyKind(title: string) {
  return eventTitleKind(title) ?? "market";
}
