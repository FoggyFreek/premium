import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { balance } from "../src/engine/model";
import { rankedSeed } from "../src/engine/campaign";
import { onRequest } from "../functions/api/scores";
import { localScores, sqlite } from "../scripts/localScores";

const score = {
  id: crypto.randomUUID(),
  nickname: "  Sam  ",
  company: "Atlas",
  years: 5,
  seed: rankedSeed(5),
  version: balance.version,
  mode: "ranked",
  day: 1825,
  eligible: true,
  policies: 1,
  premium: 100,
  claims: 48,
  costs: 50,
  investments: -88,
  run: "SGk=",
};

function api(t: test.TestContext) {
  const db = localScores(":memory:");
  t.after(() => db.close());
  return (data?: unknown, query = "?years=5&version=" + balance.version) =>
    onRequest({
      request: new Request(
        "https://example.org/api/scores" + query,
        data === undefined
          ? {}
          : {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            },
      ),
      env: { SCORES: db },
    });
}

// The checker's side of the API, with the secret it was started with.
function checker(t: test.TestContext) {
  const db = localScores(":memory:");
  t.after(() => db.close());
  return (init: RequestInit = {}, query = "?years=5", sent = "secret") =>
    onRequest({
      request: new Request("https://example.org/api/scores" + query, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + sent,
        },
      }),
      env: { SCORES: db, VERIFY_TOKEN: "secret" },
    });
}

test(
  "shared scores accept losses, compute cents and never overwrite a submitted run",
  { skip: !sqlite },
  async (t) => {
    const call = api(t);
    assert.equal((await call(score)).status, 201);
    assert.equal(
      (await call({ ...score, investments: 300, nickname: "Duplicate" }))
        .status,
      409,
    );
    const best = { ...score, id: crypto.randomUUID(), investments: 100.006 };
    await call(best);
    await call({
      ...best,
      id: crypto.randomUUID(),
      years: 10,
      seed: rankedSeed(10),
      day: 3650,
    });
    const { scores } = await (await call()).json();
    assert.deepEqual(
      scores,
      [best, score].map((s, i) => ({
        id: s.id,
        nickname: "Sam",
        company: "Atlas",
        cents: i ? -8600 : 10201,
        checked: 0,
      })),
    );
  },
);

test(
  "rejects malformed or ineligible entries and separates rulesets",
  { skip: !sqlite },
  async (t) => {
    const call = api(t);
    for (const change of [
      { nickname: " " },
      { nickname: "a".repeat(25) },
      { company: "x\ny" },
      { id: "invalid" },
      { years: 7 },
      { version: "old" },
      { seed: 1 },
      { mode: "sandbox" },
      { eligible: false },
      { day: 1824 },
      { policies: 0 },
      { costs: 52 },
      { investments: "1" },
      { investments: 1e30 },
      { run: undefined },
      { run: "" },
      { run: "not base64!" },
    ])
      assert.equal(
        (await call({ ...score, ...change })).status,
        400,
        JSON.stringify(change),
      );
    assert.equal((await call(null)).status, 400);
    assert.equal((await call({ junk: "a".repeat(600_000) })).status, 413);
    assert.equal((await call(undefined, "?years=7")).status, 400);
    await call(score);
    const old = await call(undefined, "?years=5&version=0.1.0");
    assert.deepEqual((await old.json()).scores, []);
  },
);

test(
  "only the checker reads waiting runs and settles their score",
  { skip: !sqlite },
  async (t) => {
    const call = checker(t);
    const post = (data: unknown) =>
      call({ method: "POST", body: JSON.stringify(data) });
    const settle = (id: string, cents: unknown, sent?: string) =>
      call(
        { method: "PUT", body: JSON.stringify({ id, cents }) },
        undefined,
        sent,
      );
    const board = async () => (await (await call()).json()).scores;
    const waiting = async () =>
      (await (await call({}, "?queue")).json()).runs.map(
        (r: { id: string }) => r.id,
      );
    const forged = { ...score, id: crypto.randomUUID(), investments: 1e9 };
    await post(score);
    await post(forged);

    assert.equal((await call({}, "?queue", "guess")).status, 403);
    assert.equal((await settle(score.id, 1, "guess")).status, 403);
    assert.equal((await settle(score.id, "1")).status, 400);
    assert.equal((await settle(crypto.randomUUID(), 1)).status, 404);
    assert.deepEqual(await waiting(), [score.id, forged.id]);
    assert.ok(!JSON.stringify(await board()).includes(score.run));

    assert.equal((await settle(score.id, 1234)).status, 200);
    assert.equal((await settle(forged.id, null)).status, 200);
    assert.deepEqual(await waiting(), []);
    // An unchecked claim waits below every replayed score.
    const claim = { ...forged, id: crypto.randomUUID() };
    await post(claim);
    const [entry, ...rest] = await board();
    assert.deepEqual(
      rest.map((r: { id: string }) => r.id),
      [claim.id],
    );
    assert.equal(entry.id, score.id);
    assert.equal(entry.cents, 1234);
    assert.equal(entry.checked, 1);
    // A hidden run cannot be posted again under the same ID.
    assert.equal((await post(forged)).status, 409);
  },
);

test("checking is off without a secret", { skip: !sqlite }, async (t) => {
  const db = localScores(":memory:");
  t.after(() => db.close());
  for (const VERIFY_TOKEN of [undefined, ""]) {
    const response = await onRequest({
      request: new Request("https://example.org/api/scores?queue", {
        headers: { Authorization: "Bearer " + VERIFY_TOKEN },
      }),
      env: { SCORES: db, VERIFY_TOKEN },
    });
    assert.equal(response.status, 403);
  }
});

test(
  "a local board from before replays keeps its scores",
  { skip: !sqlite },
  async (t) => {
    const folder = mkdtempSync(join(tmpdir(), "scores-"));
    t.after(() => rmSync(folder, { recursive: true }));
    const path = join(folder, "scores.sqlite");
    const old = new sqlite.DatabaseSync(path);
    old.exec(readFileSync("migrations/0001_scores.sql", "utf8"));
    old
      .prepare(
        "INSERT INTO scores(id, version, years, nickname, company, cents) VALUES('a','0.1.0',5,'Sam','Atlas',5)",
      )
      .run();
    old.close();
    // Opening it twice applies the new migration once.
    for (let i = 0; i < 2; i++) {
      const db = localScores(path);
      const { results } = await db
        .prepare("SELECT nickname, checked, run FROM scores WHERE years = ?")
        .bind(5)
        .all();
      assert.deepEqual(
        results.map((r) => ({ ...(r as object) })),
        [{ nickname: "Sam", checked: 0, run: null }],
      );
      db.close();
    }
  },
);
