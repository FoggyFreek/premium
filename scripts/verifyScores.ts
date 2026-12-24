// Replays shared runs and tells the leaderboard what they really earned.
//   VERIFY_TOKEN=... node --import tsx scripts/verifyScores.ts https://premium-inc.pages.dev
// Add --dry to report without changing the board. Without an address it uses
// the local dev server. Run it from the release whose scores you are checking.
import balance from "../balance.json";
import { unpackRun, verifyRun, type Verdict } from "../src/lib/runs";
import type { Pending } from "../src/lib/scores";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const site = args.find((a) => !a.startsWith("--")) ?? "http://localhost:5173";
const token = process.env.VERIFY_TOKEN;
if (!token) throw Error("Set VERIFY_TOKEN to the secret of the score API.");

const headers = {
  Authorization: "Bearer " + token,
  "Content-Type": "application/json",
};
const api = new URL("/api/scores", site);
async function call(url: string | URL, init?: RequestInit) {
  const response = await fetch(url, { ...init, headers });
  if (!response.ok)
    throw Error(
      response.status === 403
        ? "The score API refused VERIFY_TOKEN."
        : "The score API answered " + response.status + ".",
    );
  return response;
}
async function check(row: Pending): Promise<Verdict> {
  try {
    return verifyRun(await unpackRun(row.run), row.years);
  } catch (error) {
    return { problem: "the log cannot be read (" + error + ")" };
  }
}

const seen = new Set<string>();
while (true) {
  const { version, runs } = (await (await call(api + "?queue")).json()) as {
    version: string;
    runs: Pending[];
  };
  if (version !== balance.version)
    throw Error(
      `The board runs ${version} but this checkout is ${balance.version}. Check out the matching release first.`,
    );
  // A dry run changes nothing, so the same entries keep coming back.
  const fresh = runs.filter((r) => !seen.has(r.id));
  if (!fresh.length) break;
  for (const row of fresh) {
    seen.add(row.id);
    const verdict = await check(row);
    const money = (cents: number) => "€" + (cents / 100).toFixed(2);
    console.log(
      row.years + " years",
      JSON.stringify(row.nickname),
      "sent",
      money(row.cents),
      "·",
      "problem" in verdict
        ? "not reproduced: " + verdict.problem
        : verdict.cents === row.cents
          ? "confirmed"
          : "really earned " + money(verdict.cents),
    );
    if (!dry)
      await call(api, {
        method: "PUT",
        body: JSON.stringify({
          id: row.id,
          cents: "problem" in verdict ? null : verdict.cents,
        }),
      });
  }
}
console.log(seen.size + (seen.size === 1 ? " run" : " runs") + " checked");
