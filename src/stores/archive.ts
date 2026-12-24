import { result, type Result } from "../engine/campaign";
import type { Game } from "../engine/model";
import { packRun, type Run } from "../lib/runs";

// Keep the small leaderboard index separate from the complete, immutable file.
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("premium:companies", 2);
    req.onupgradeneeded = () => {
      const stores = req.result.objectStoreNames;
      if (!stores.contains("scores"))
        req.result.createObjectStore("scores", { keyPath: "id" });
      for (const name of ["snapshots", "runs"])
        if (!stores.contains(name)) req.result.createObjectStore(name);
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}
async function read<T>(
  store: string,
  query: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const q = query(db.transaction(store).objectStore(store));
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    });
  } finally {
    db.close();
  }
}
export const historyRows = () => read<Result[]>("scores", (s) => s.getAll());
export async function snapshot(id: string): Promise<Game> {
  const file = await read<Blob>("snapshots", (s) => s.get(id));
  if (!file) throw Error("Missing company snapshot");
  const content =
    file.type === "application/gzip"
      ? new Response(file.stream().pipeThrough(new DecompressionStream("gzip")))
      : file;
  return JSON.parse(await content.text());
}
// The packed decisions behind a result, needed to share its score.
export const packedRun = (id: string) =>
  read<string | undefined>("runs", (s) => s.get(id));
export async function archive(g: Game, run: Run) {
  if (!g.campaign || !g.ending)
    throw Error("Only finished companies can be archived");
  const row = result(g);
  // Freeze the final day before any asynchronous work or new company creation.
  const json = new Blob([JSON.stringify(g)], { type: "application/json" });
  const file =
    typeof CompressionStream === "undefined"
      ? json
      : new Blob(
          [
            await new Response(
              json.stream().pipeThrough(new CompressionStream("gzip")),
            ).arrayBuffer(),
          ],
          { type: "application/gzip" },
        );
  const packed =
    typeof CompressionStream === "undefined" ? undefined : await packRun(run);
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["scores", "snapshots", "runs"], "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const scores = tx.objectStore("scores");
      const q = scores.getKey(row.id);
      q.onsuccess = () => {
        if (q.result !== undefined) return;
        scores.add(row);
        tx.objectStore("snapshots").add(file, row.id);
        if (packed) tx.objectStore("runs").add(packed, row.id);
      };
    });
  } finally {
    db.close();
  }
}
