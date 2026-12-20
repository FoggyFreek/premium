import LZ from "lz-string";
import { people, type Game, type Person } from "../engine/model";

export const saveVersion = 11;
export const saveKey = "premium:save:" + saveVersion;
export const logKey = "premium:log:" + saveVersion;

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
};

export function serializeGame(game: Game) {
  const { agents, ...state } = game;
  const records = agents.map((agent) => mutable.map((key) => agent[key]));
  return JSON.stringify({
    saveVersion,
    ...state,
    agents: records,
  } satisfies SavedGame);
}

export function deserializeGame(raw: string): Game {
  const json = raw.startsWith("lz:")
    ? LZ.decompressFromUTF16(raw.slice(3))
    : raw;
  const {
    saveVersion: version,
    agents: records,
    ...state
  }: SavedGame = JSON.parse(json);
  if (version !== saveVersion) throw Error("Unsupported save version");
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
