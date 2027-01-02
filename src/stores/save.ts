import LZ from "lz-string";
import { people, type Game, type Person } from "../engine/model";
import { readMonths } from "./monthHistory";

export const saveVersion = 19;
export const saveKey = "premium:save:" + saveVersion;
export const logKey = "premium:log:" + saveVersion;
export const monthsKey = "premium:months:" + saveVersion;

// Agent rows are positional within a save version.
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

type SavedGame = Omit<Game, "agents"> & {
  saveVersion: number;
  agents: number[][];
  // The earliest closed months, kept under monthsKey instead of in `months`.
  storedMonths?: number;
};

// Autosaves store monthHistory(game) alongside and pass its count.
export function serializeGame(game: Game, storedMonths = 0) {
  const { agents, ...state } = game;
  const records = agents.map((agent) => mutable.map((key) => agent[key]));
  return JSON.stringify({
    saveVersion,
    ...state,
    ...(storedMonths && {
      months: game.months.slice(storedMonths),
      storedMonths,
    }),
    agents: records,
  } satisfies SavedGame);
}

export function deserializeGame(raw: string, history?: string | null): Game {
  const json = raw.startsWith("lz:")
    ? LZ.decompressFromUTF16(raw.slice(3))
    : raw;
  const {
    saveVersion: version,
    agents: records,
    storedMonths,
    ...state
  }: SavedGame = JSON.parse(json);
  if (version !== saveVersion) throw Error("Unsupported save version");
  if (storedMonths)
    state.months.unshift(...readMonths(state, history, storedMonths));
  const agents = people(state.seed, state.initial);
  if (records.length !== agents.length) throw Error("Invalid agent count");
  records.forEach((row, i) => {
    if (row.length !== mutable.length || !row.every(Number.isFinite))
      throw Error("Invalid agent data");
    mutable.forEach((key, j) => {
      agents[i][key] = row[j];
    });
  });
  return { ...state, agents };
}
