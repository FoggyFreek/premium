import { rankedSeed, result, startCompany } from "../engine/campaign";
import { replay } from "../engine/replay";
import { validAction } from "../engine/validAction";
import type { Action } from "../engine/model";

// The decisions of one company, in order, with the day each was made.
export type Run = [day: number, action: Action][];

const largestRun = 32e6;

// Compact text for storage and sharing: gzipped JSON in base64.
export async function packRun(run: Run) {
  const zipped = new Blob([JSON.stringify(run)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(zipped).arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

export async function unpackRun(packed: string): Promise<unknown> {
  const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  // A few kilobytes can unpack to gigabytes, so stop at a sensible size.
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > largestRun) {
      void reader.cancel();
      throw Error("The run is too large");
    }
    parts.push(value as Uint8Array<ArrayBuffer>);
  }
  return JSON.parse(await new Blob(parts).text());
}

export type Verdict =
  { cents: number; ethics: number; reputation: number } | { problem: string };

// Plays a shared run again from the official start. The score is whatever these
// decisions really earn, so nothing the browser reported needs to be believed.
export function verifyRun(run: unknown, years: number): Verdict {
  if (!Array.isArray(run) || run.length > 50000)
    return { problem: "The decisions are missing or malformed" };
  const logs = [];
  for (const [i, entry] of run.entries()) {
    const [day, action] = Array.isArray(entry) ? entry : [];
    if (!Number.isInteger(day) || !validAction(action))
      return { problem: `Decision ${i + 1} is not possible in the game` };
    logs.push({ kind: "decision", day, action });
  }
  try {
    const start = startCompany(
      { name: "", years, mode: "ranked" },
      rankedSeed(years),
      "replay",
    );
    const row = result(
      replay(
        {
          seed: start.seed,
          initial: start.initial,
          campaign: start.campaign,
          day: years * 365,
          logs,
        },
        { strict: true },
      ),
    );
    return row.eligible
      ? {
          cents: Math.round(row.profit * 100),
          ethics: Math.round(row.ethics),
          reputation: Math.round(row.rep),
        }
      : { problem: row.reason };
  } catch (error) {
    return { problem: (error as Error).message };
  }
}
