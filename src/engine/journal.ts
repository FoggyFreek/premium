import { initiative } from "./initiatives";
import { measureById } from "./risk";
import { monthStarts } from "./seasonality";
import type { Action, Game } from "./model";
import { stpKeys } from "./systems";
import { capital, totals, lastDay } from "./state";
import { world, events } from "./core";
import { projectById, systems } from "./systemStatus";
export { lastDay } from "./state";

// Daily observations follow the date shown in the header. Like the game
// calendar, every year has 365 days. Keep samples compact for local saves.
export const metrics = [
  "Capital",
  "Net profit",
  "Cash",
  "Policies",
  "Reputation",
  "Ethics",
] as const;
function sample(g: Game) {
  return [
    Math.round(capital(g)),
    Math.round(totals(g).profit),
    Math.round(g.cash),
    g.policies,
    +g.rep.toFixed(1),
    +g.ethics.toFixed(1),
  ];
}
type Entry = { day: number; label: string };
export type Journal = { days: number[][]; entries: Entry[] };
function journal(g: Game) {
  return (g.journal ??= { days: [], entries: [] });
}
export function recordDay(g: Game) {
  journal(g).days[g.day - 1] = sample(g);
}
export function openingLabel(g: Game, area: number) {
  return (
    (g.offices[area].level === 1
      ? "Sales office opened in "
      : "Regional branch opened in ") + world.cities[area].name
  );
}
export function logOpening(g: Game, area: number) {
  const label = openingLabel(g, area);
  journal(g).entries.push({ day: g.day, label });
  return label;
}

const words = (s: string) =>
  s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
function describe(a: Action, g?: Game): string {
  switch (a.kind) {
    case "prevent":
      return (
        (a.plan.start > (g?.day ?? 0) + 1 ? "Schedule " : "Prepare ") +
        initiative[a.plan.key]?.name +
        " · " +
        (initiative[a.plan.key]?.weather ? "3 days" : a.plan.weeks + " weeks")
      );
    case "stopPrevention":
      return (
        "Stop campaign · " +
        (initiative[g?.prevention.find((r) => r.id === a.id)?.key ?? ""]
          ?.name ?? "#" + a.id)
      );
    case "office":
      return "Headquarters · " + world.cities[a.city].name;
    case "branch":
      return (
        (a.level === 1
          ? "Started building a sales office in "
          : "Started upgrading to a regional branch in ") +
        world.cities[a.area].name
      );
    case "product":
      return (
        world.lines[a.line] +
        (a.value
          ? " · Base €" + a.value.base + " · Excess €" + a.value.excess
          : " · Retire product")
      );
    case "region":
      return (
        world.lines[a.line] +
        " · " +
        world.cities[a.area].name +
        " × " +
        a.value
      );
    case "dismissResignation":
      return world.teams[a.team] + " · Dismiss resignation notice";
    case "staff":
      return (
        world.teams[a.team] +
        " · " +
        (a.delta > 0 ? "+" : "") +
        a.delta +
        " staff"
      );
    case "rule": {
      if (a.key === "outageHelp")
        return [
          "Outside specialists · Manual",
          "Outside specialists · Breaches and ransomware",
          "Outside specialists · All outages",
        ][a.value];
      if (a.key === "legal")
        return [
          "Legal handling · Outsourced",
          "Legal handling · Hybrid",
          "Legal handling · In-house",
        ][a.value];
      const line = stpKeys.indexOf(a.key);
      if (line >= 0)
        return (
          world.lines[line] + " · STP limit €" + a.value.toLocaleString("en-IE")
        );
      return "Policy · " + words(a.key) + " → " + a.value;
    }
    case "short":
      if (a.stopPct !== undefined)
        return a.amount === 0
          ? "Auto-cover " + world.sectors[a.sector] + " +" + a.stopPct + "%"
          : "Short " +
              world.sectors[a.sector] +
              " €" +
              a.amount.toLocaleString("en-IE") +
              " / Auto-cover +" +
              a.stopPct +
              "%";
      return (
        (a.amount < 0 ? "Cover " : "Short ") +
        world.sectors[a.sector] +
        " · €" +
        Math.abs(a.amount).toLocaleString("en-IE")
      );
    case "trade":
      return (
        (a.amount < 0 ? "Sell " : "Buy ") +
        world.sectors[a.sector] +
        " · €" +
        Math.abs(a.amount).toLocaleString("en-IE")
      );
    case "sprintCapacity":
      return "R&D · Sprint capacity " + a.value + "%";
    case "backlog":
      return (
        "Development backlog · " +
        (a.projects.map((id) => projectById(id)?.name ?? id).join(", ") ||
          "No projects")
      );
    case "hotfix":
      return "Emergency repair · " + systems[a.system].name;
    case "study":
      return (
        "Study · " +
        (world.lines[a.focus.line] ?? "All products") +
        " · " +
        (a.topic
          ? (measureById.get(a.topic)?.name ?? a.topic)
          : words(a.metric))
      );
    case "reinsurance":
      return (
        "Reinsurance · XL " +
        a.choice.xl +
        "% · Stop loss " +
        a.choice.stop +
        "%"
      );
    case "respond":
    case "reinforce": {
      const card = g?.cards.find((c) => c.id === a.id);
      return (
        (card?.title ?? "Event #" + a.id) +
        " · " +
        (a.kind === "reinforce"
          ? "Add handler"
          : (card && events.cards[card.type].options[a.choice]) ||
            "Option " + (a.choice + 1))
      );
    }
    case "forgetResponse":
      return "Clear automatic response · " + events.cards[a.type].title;
    case "decide":
      if (a.accept && a.condition)
        return "Accept with conditions · application #" + a.id;
      return (a.accept ? "Accept" : "Decline") + " application #" + a.id;
    case "assess":
      return (
        "Claim #" +
        a.id +
        " · " +
        a.ruling.reason +
        " · " +
        a.ruling.lines.map((f) => f.source).join(", ")
      );
    case "askClaim": {
      const file = g?.interviews?.find((c) => c.claim.id === a.id);
      const prompt = file?.questions.find((q) => q.id === a.question)?.prompt;
      return "Claim #" + a.id + " · " + (prompt ?? words(a.question));
    }
    case "extendClaim":
      return "Claim #" + a.id + " · Extra turn";
    case "decideClaim":
      return (
        "Claim #" +
        a.id +
        (a.verdict === "grant"
          ? " · Grant"
          : " · Reject · " + words(a.citation ?? ""))
      );
    case "claim":
      return "Claim #" + a.id + " · " + words(a.choice);
    case "counterPartner":
      return [
        world.partners[a.id].name + " · Counterbid",
        a.cuts.price && "Purchase price −" + a.cuts.price + "%",
        a.cuts.distribution && "Distribution −" + a.cuts.distribution + "%",
        a.cuts.accept && "Acceptance −" + a.cuts.accept + "%",
        a.cuts.claims && "Claims handling −" + a.cuts.claims + "%",
      ]
        .filter(Boolean)
        .join(" · ");
    case "renewPartner":
      if (a.measures?.length)
        return (
          world.partners[a.id].name +
          " · Renew agreement · Required measures " +
          a.measures.length
        );
      return world.partners[a.id].name + " · Renew agreement";
    case "reviewPartner":
      return world.partners[a.id].name + " · Performance review";
    case "adjustPartner":
      return world.partners[a.id].name + " · Change terms · " + a.plan;
    case "analyse":
    case "decline":
    case "accept":
    case "terminate":
      return (
        world.partners[a.id].name +
        " · " +
        {
          analyse: "Analyse offer",
          decline: "Decline offer",
          accept: "Accept offer",
          terminate: "End partnership",
        }[a.kind]
      );
    // Closing a notice is not a company decision.
    case "readPaper":
    case "closeAudit":
      return "";
    case "tune":
      return "Sandbox · " + words(a.key) + " → " + a.value;
  }
}

// The timeline shows the final setting. Replay also needs any earlier values
// that affected other decisions, and every action with immediate side effects.
type Setting = { key: string; replay: "daily" | "consecutive" | "all" };
export function dailySetting(a: Action): Setting | undefined {
  switch (a.kind) {
    case "rule": {
      const key = "rule:" + a.key;
      // Insider evidence and automatically issued policies outlive the toggle.
      if (a.key === "inside" || a.key === "skipConditions")
        return { key, replay: "all" };
      // A claim, trade or partner negotiation can use the current rule.
      if (["legal", "hide", "reserve"].includes(a.key))
        return { key, replay: "consecutive" };
      return { key, replay: "daily" };
    }
    case "tune":
      return { key: "tune:" + a.key, replay: "consecutive" };
    // Product edits post news and measure changes. Regional moves can
    // cap one local price independently of the other.
    case "product":
      return { key: "product:" + a.line, replay: "all" };
    case "region":
      return { key: "region:" + a.line + ":" + a.area, replay: "all" };
    case "reinsurance":
      return { key: "reinsurance:" + a.year, replay: "daily" };
    case "sprintCapacity":
    case "backlog":
      return { key: a.kind, replay: "daily" };
  }
}

// The decision log identifies the setting, so saved entries need no extra IDs.
// Remove the earlier label only after the replacement has been accepted.
export function supersedeDecision(g: Game, previous: Action, before: number) {
  const entries = g.journal?.entries;
  if (!entries) return;
  const label = describe(previous);
  for (let i = before - 1; i >= 0 && entries[i].day === g.day; i--) {
    if (entries[i].label === label) {
      entries.splice(i, 1);
      return;
    }
  }
}

// Returns an undo for a decision the engine turns down. Entries go in before
// the decision is applied, so its consequences follow it on the timeline.
export function logDecision(g: Game, action: Action, restoredDay?: number) {
  const { entries } = journal(g);
  const label = describe(action, restoredDay === undefined ? g : undefined);
  if (!label) return () => {};
  const entry = { day: restoredDay ?? g.day, label };
  entries.push(entry);
  return () => {
    entries.splice(entries.indexOf(entry), 1);
  };
}

export const calendarMonth = (day: number) =>
  Math.floor(day / 365) * 12 + monthStarts.findLastIndex((d) => d <= day % 365);
export type Scale = "year" | "month" | "day";
export function buckets(g: Game, scale: Scale) {
  const end = lastDay(g);
  const index =
    scale === "year"
      ? (d: number) => Math.floor(d / 365)
      : scale === "month"
        ? calendarMonth
        : (d: number) => d;
  const rows = Array.from({ length: index(end) + 1 }, (_, i) => ({
    i,
    values: undefined as number[] | undefined,
    entries: [] as Entry[],
  }));
  for (let d = 0; d < end; d++) rows[index(d)].values = g.journal?.days[d];
  rows.at(-1)!.values = sample(g);
  for (const entry of g.journal?.entries ?? [])
    rows[index(entry.day)]?.entries.push(entry);
  return rows;
}
