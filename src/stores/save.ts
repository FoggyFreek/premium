import LZ from "lz-string";
import { defaults, people, type Game, type Person } from "../engine/model";
import { restoreAccounting, restoreLines } from "../engine/performance";
import { restoreCosts } from "../engine/statement";
import { createReinsurance } from "../engine/reinsurance";
import { restoreMarkets } from "../engine/markets";
import { restoreAnalytics } from "../engine/analytics";
import { desk } from "../engine/underwriting";
import { createAudit } from "../engine/audit";
import { impactHistory } from "../engine/impact";

// Agent rows are positional. Append new fields at the end.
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
] as const satisfies readonly (keyof Person)[];

type SavedGame = Omit<Game, "agents"> & { agents: number[][] };

export function serializeGame(game: Game) {
  const { agents, ...state } = game;
  const records = agents.map((agent) => mutable.map((key) => agent[key]));
  return JSON.stringify({ ...state, agents: records } satisfies SavedGame);
}

function restoreAgents(
  data: Pick<Game, "seed" | "initial">,
  records: number[][],
) {
  const agents = people(data.seed, { ...defaults, ...data.initial });
  records.forEach((row, i) => {
    const agent = agents[i];
    mutable.forEach((key, j) => {
      // Keep the original fallback positions for rows predating these fields.
      agent[key] =
        row[j] ?? (key === "ytdPaid" ? row[8] : key === "renewed" ? row[7] : 0);
    });
  });
  return agents;
}

export function deserializeGame(raw: string): Game {
  const json = raw.startsWith("lz:")
    ? LZ.decompressFromUTF16(raw.slice(3))
    : raw;
  const { agents: records, ...state }: SavedGame = JSON.parse(json);
  const agents = restoreAgents(state, records);
  const data: Game = { ...state, agents };
  for (const o of data.offers) {
    o.round ??= 1;
    o.previous ??= null;
    o.reviews ??= [];
    o.previousReviews ??= [];
    o.plan ??= "standard";
    if (o.reputation === undefined)
      o.reputation = o.arrives <= data.day ? 50 : null;
  }
  // Older saves retained only the undated ticker, newest first.
  data.newsArchive ??= data.news.slice().reverse().map((headline) => ({
    day: null,
    headline,
  }));
  restoreMarkets(data);
  data.resignations ??= [];
  for (const team of data.teams) {
    team.hired ??= Array(team.count).fill(null);
    team.onboarding ??= Array(team.count).fill(0);
  }
  data.prevention ??= [];
  data.recentLosses ??= [];
  data.reinsurance ??= createReinsurance();
  data.interviews ??= null;
  // Keep old ranked rules fixed. Existing sandbox files finish the story
  // already on the desk and start drawing from the new catalogue tomorrow.
  data.storyStart ??= data.interviews && data.campaign?.mode !== "ranked"
    ? data.day + 1 : Number.MAX_SAFE_INTEGER;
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
  data.hrStart ??= data.day + 1;
  data.trainingCapStart ??= data.day + 1;
  data.skillDecayStart ??= data.day + 1;
  data.pricingStart ??= data.day + 1;
  data.impactStart ??= data.day + 1;
  data.cyberStart ??= data.day + 1;
  data.backlogStart ??= data.day + 1;
  data.rd.active ??= null;
  data.rd.sprintCapacity ??= 100;
  data.rd.backlog ??= [];
  data.rd.history ??= [];
  data.rd.blocked ??= "";
  data.classicOffers ??= true;
  data.impact ??= impactHistory(data.rd.quarter, data.rep, data.day + 1);
  data.standing ??= {};
  data.desk ??= desk();

  restoreLines(data, agents);
  restoreAccounting(data, agents);
  restoreCosts(data, agents);
  Reflect.deleteProperty(data, "cases");
  data.balanceVersion ??= "legacy";
  data.campaign ??=
    data.office < 0
      ? null
      : {
          id: "legacy-" + data.seed + "-" + data.day,
          name: "Legacy company",
          mode: "legacy",
          years: data.p.years,
          started: 0,
        };
  data.initial = { ...defaults, ...data.initial };
  data.p = { ...defaults, ...data.p };
  restoreAnalytics(data, agents);
  return data;
}
