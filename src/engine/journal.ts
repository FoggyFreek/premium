import { capital, events, world, type Action, type Game } from "./model";
import { totals } from "./campaign";
import { systems, projectById } from "./systems";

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
export type Entry = { day: number; label: string };
export type Journal = { days: number[][]; entries: Entry[] };
function journal(g: Game) {
  return (g.journal ??= { days: [], entries: [] });
}
export function recordDay(g: Game) {
  journal(g).days[g.day - 1] = sample(g);
}

const words = (s: string) =>
  s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
function describe(a: Action, g?: Game): string {
  switch (a.kind) {
    case "office":
      return "Headquarters · " + world.cities[a.city].name;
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
    case "staff":
      return (
        world.teams[a.team] +
        " · " +
        (a.delta > 0 ? "+" : "") +
        a.delta +
        " staff"
      );
    case "rule":
      return "Policy · " + words(a.key) + " → " + a.value;
    case "trade":
      return (
        (a.amount < 0 ? "Sell " : "Buy ") +
        world.sectors[a.sector] +
        " · €" +
        Math.abs(a.amount).toLocaleString("en-IE")
      );
    case "roadmap":
      return (
        "R&D · " +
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
        words(a.metric)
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
      return (a.accept ? "Accept" : "Decline") + " application #" + a.id;
    case "claim":
      return "Claim #" + a.id + " · " + words(a.choice);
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
    case "tune":
      return "Sandbox · " + words(a.key) + " → " + a.value;
  }
}
export function logDecision(g: Game, action: Action, restoredDay?: number) {
  journal(g).entries.push({
    day: restoredDay ?? g.day,
    label: describe(action, restoredDay === undefined ? g : undefined),
  });
}

const starts = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
export const calendarMonth = (day: number) =>
  Math.floor(day / 365) * 12 + starts.findLastIndex((d) => d <= day % 365);
export function lastDay(g: Game) {
  return Math.max(0, g.day - Number(!!g.ending && g.ending !== "Retired"));
}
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
