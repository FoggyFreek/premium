import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import balance from "../balance.json";
import * as current from "../src/lib/runs";

// Only load code from this checkout's own first-parent history. Never use a
// submitted value as a Git ref or path. The balance version identifies the rules.
export async function replayEngine(version: string): Promise<typeof current> {
  if (version === balance.version) return current;
  const commits = execFileSync(
    "git",
    ["log", "--first-parent", "--format=%H", "--", "balance.json"],
    { encoding: "utf8" },
  );
  for (const sha of commits.trim().split("\n")) {
    const rules = execFileSync("git", ["show", sha + ":balance.json"], {
      encoding: "utf8",
    });
    if (JSON.parse(rules).version !== version) continue;
    mkdirSync("reports", { recursive: true });
    const dir = mkdtempSync("reports/replay-");
    const archive = join(dir, "source.tar");
    execFileSync("git", [
      "archive",
      "-o",
      archive,
      sha,
      "src/engine",
      "src/config",
      "src/lib/runs.ts",
      "balance.json",
      "package.json",
    ]);
    execFileSync("tar", ["-xf", archive, "-C", dir]);
    if (
      JSON.parse(readFileSync(join(dir, "balance.json"), "utf8")).version !==
      version
    )
      throw Error("Unexpected replay version");
    console.log("Using", sha, "for balance", version);
    return import(pathToFileURL(join(dir, "src/lib/runs.ts")).href);
  }
  throw Error("No matching release for " + version);
}
