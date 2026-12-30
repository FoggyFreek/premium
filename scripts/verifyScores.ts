import balance from "../balance.json";
import { replayEngine } from "./replayEngine";
import type { Pending } from "../src/lib/scores";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const site = args.find((a) => !a.startsWith("--")) ?? "http://localhost:5173";
const token = process.env.VERIFY_TOKEN;
if (!token) throw Error("Set VERIFY_TOKEN to the secret of the score API.");

const api = new URL("/api/scores", site);
async function call(query: string, body?: object) {
  const response = await fetch(api + query, {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    ...(body && { method: "PUT", body: JSON.stringify(body) }),
  });
  if (!response.ok)
    throw Error(
      response.status === 403
        ? "The score API refused VERIFY_TOKEN."
        : "The score API answered " + response.status + ".",
    );
  return response;
}

async function verify(version: string) {
  const engine = await replayEngine(version);
  let after = 0;
  let checked = 0;
  while (true) {
    const page: { version: string; runs: Pending[] } = await (
      await call(
        "?queue&after=" + after + "&version=" + encodeURIComponent(version),
      )
    ).json();
    if (page.version !== version)
      throw Error("The score queue returned a different balance version.");
    if (!page.runs.length) break;
    for (const row of page.runs) {
      if (!Number.isSafeInteger(row.entry) || row.entry <= after)
        throw Error("The score queue returned an invalid cursor.");
      after = row.entry;
      checked++;
      const log = await engine.unpackRun(row.run).catch(() => null);
      const verdict = engine.verifyRun(log, row.years);
      const cents = "problem" in verdict ? null : verdict.cents;
      // Keep player names, financial data and decisions out of Actions logs.
      if (process.env.GITHUB_ACTIONS && !dry)
        console.log(
          "Entry",
          row.entry,
          cents === null
            ? "rejected"
            : cents === row.cents
              ? "confirmed"
              : "corrected",
        );
      else
        console.log(
          row.years + " years",
          JSON.stringify(row.nickname),
          "sent",
          row.cents,
          verdict,
        );
      if (!dry)
        await call("", {
          id: row.id,
          version,
          ...("problem" in verdict ? { cents: null } : verdict),
        });
    }
  }
  console.log(
    version + " " + checked + (checked === 1 ? " run" : " runs") + " checked",
  );
}

const versions: string[] = args.includes("--all")
  ? (await (await call("?queue&versions")).json()).versions
  : [balance.version];
for (const version of versions) await verify(version);
