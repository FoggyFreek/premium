import { recordDay } from "../engine/journal";
import { events, interviewDue, type Card, type Game } from "../engine/model";
import { tick } from "../engine/tick";

// One day of play without a clock, storage or screen. game.ts decides when a
// day passes and what the player sees. This file decides what the day brought
// and whether play should stop for it.
export type Watch = {
  sickLeave: boolean;
  workload: boolean;
  muted: ReadonlySet<string>;
};
export type Day = {
  // Requests that reached their deadline and took the default answer.
  ignored: Card[];
  sickLeaveTeams: number[];
  workloadTeams: number[];
  // The partner book to introduce today, or -1.
  opportunity: number;
  yearClosed: boolean;
};

const sickLimit = 0.1;
const busyDays = 14;

export function advanceDay(g: Game, watch: Watch): Day {
  const ignored = g.cards.filter((c) => c.due <= g.day + 1);
  const period = g.period;
  const healthy = g.teams.map((team) => team.sick <= sickLimit);
  tick(g);
  recordDay(g);
  const teams = (alert: boolean, due: (i: number) => boolean) =>
    alert && !g.ending
      ? g.teams.flatMap((team, i) => (team.count && due(i) ? [i] : []))
      : [];
  return {
    ignored,
    sickLeaveTeams: teams(
      watch.sickLeave,
      (i) => healthy[i] && g.teams[i].sick > sickLimit,
    ),
    workloadTeams: teams(watch.workload, (i) => g.teams[i].over === busyDays),
    opportunity: watch.muted.has("offer") ? -1 : arrival(g),
    yearClosed: g.period !== period,
  };
}
// A renewal proposal comes before a new book.
function arrival(g: Game) {
  const renewal = g.offers.findIndex((o) => o.deal.renewal?.day === g.day);
  return renewal >= 0
    ? renewal
    : g.offers.findIndex(
        (o) => !o.sale && o.arrives === g.day && o.state === "pending",
      );
}

export const emergencyCards = (g: Game) =>
  g.cards.filter((card) => events.cards[card.type].emergency);

// Read these after muted emergencies have been answered. Several can apply on
// the same day, including the end of the game.
export function dayStops(
  g: Game,
  day: Day,
  muted: ReadonlySet<string>,
  edition: boolean,
) {
  const file = g.interviews?.[0];
  const finding = !!file?.refusal && file.result?.day === g.day;
  return {
    emptyTeam:
      !muted.has("resignation") &&
      g.resignations.some((n) => n.day === g.day && !g.teams[n.team].count),
    interview: file && (interviewDue(g) || finding) ? file.claim.id : undefined,
    yearClosed: day.yearClosed,
    audit: g.audit.pending,
    edition,
    workforce: day.sickLeaveTeams.length > 0 || day.workloadTeams.length > 0,
  };
}
export type Stops = ReturnType<typeof dayStops>;
export const stopped = ({ interview, ...rest }: Stops) =>
  interview !== undefined || Object.values(rest).some(Boolean);
