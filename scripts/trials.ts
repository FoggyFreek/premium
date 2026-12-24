import { fork, type Serializable } from "node:child_process";
import { availableParallelism } from "node:os";

export function arg(key: string, fallback = "") {
  const i = process.argv.indexOf("--" + key);
  return i < 0 ? fallback : process.argv[i + 1];
}

export function overrides() {
  return Object.fromEntries(
    arg("set")
      .split(",")
      .filter(Boolean)
      .map((pair) => pair.split("="))
      .map(([key, value]) => [key, Number(value)]),
  );
}

// Spread adjacent runs across the xorshift32 state space.
export const trialSeed = (start: number, index: number) =>
  (start + Math.imul(index, 0x9e3779b1)) >>> 0;

export type Batch<Job, Row> = (jobs: Job[], limit?: number) => Promise<Row[]>;

// Each child runs the same script with the same CLI options. Feed it one job
// at a time and collect results in completion order, as in the original labs.
export function trials<Job extends Serializable, Row extends Serializable>(
  simulate: (job: Job) => Row,
  main: (batch: Batch<Job, Row>) => Promise<void>,
  label = "Worker",
) {
  if (process.send) {
    process.on("message", (job: Job) => process.send!(simulate(job)));
    return;
  }

  async function batch(jobs: Job[], limit = 8) {
    const length = Math.min(
      jobs.length,
      limit,
      Math.max(1, availableParallelism() - 2),
    );
    const results: Row[] = [];
    let cursor = 0;
    function worker() {
      return new Promise<void>((resolve, reject) => {
        const child = fork(process.argv[1], process.argv.slice(2), {
          execArgv: ["--import", "tsx"],
        });
        function next() {
          if (cursor < jobs.length) child.send(jobs[cursor++]);
          else child.disconnect();
        }
        child.on("message", (row: Row) => {
          results.push(row);
          next();
        });
        child.on("error", reject);
        child.on("exit", (code, signal) =>
          code === 0
            ? resolve()
            : reject(Error(label + " exited " + (signal ?? code))),
        );
        next();
      });
    }
    await Promise.all(Array.from({ length }, worker));
    return results;
  }

  main(batch).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
