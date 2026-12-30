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
  years: 3,
  seed: rankedSeed(3),
  version: balance.version,
  mode: "ranked",
  day: 1095,
  eligible: true,
  policies: 1_050,
  cumulativeCOR: 98,
  premium: 100,
  claims: 48,
  costs: 50,
  investments: -88,
  ethics: 90,
  reputation: 75,
  run: "SGk=",
};

function api(t: test.TestContext) {
  const db = localScores(":memory:");
  t.after(() => db.close());
  return (data?: unknown, query = "?years=3&version=" + balance.version) =>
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
function checker(t: test.TestContext, db = localScores(":memory:")) {
  t.after(() => db.close());
  return (init: RequestInit = {}, query = "?years=3", sent = "secret") =>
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
  "only pending current-version decisions consume the 500 queue slots",
  { skip: !sqlite },
  async (t) => {
    const db = localScores(":memory:");
    const call = checker(t, db);
    const post = (id: string) =>
      call({ method: "POST", body: JSON.stringify({ ...score, id }) });
    const seed = (version: string, checked: number, run: string) =>
      db
        .prepare(
          `INSERT INTO scores(id, version, years, nickname, company, cents, checked, run)
                  VALUES(?, ?, 3, 'Sam', 'Atlas', 100, ?, NULLIF(?, ''))`,
        )
        .bind(crypto.randomUUID(), version, checked, run)
        .all();
    await seed("0.1.0", 0, score.run);
    await seed(score.version, 0, "");
    await seed(score.version, 2, score.run);
    for (let i = 0; i < 499; i++) await seed(score.version, 0, score.run);
    assert.equal((await post(score.id)).status, 201);
    assert.equal((await post(score.id)).status, 409);
    const next = crypto.randomUUID();
    assert.equal((await post(next)).status, 503);
    const reject = await call({
      method: "PUT",
      body: JSON.stringify({ id: score.id, cents: null }),
    });
    assert.equal(reject.status, 200);
    assert.equal((await post(next)).status, 201);
    assert.equal((await post(score.id)).status, 409);
  },
);

test(
  "rejected logs are bounded and their IDs remain reserved",
  { skip: !sqlite },
  async (t) => {
    const db = localScores(":memory:");
    const call = checker(t, db);
    const post = (id: string) =>
      call({ method: "POST", body: JSON.stringify({ ...score, id }) });
    const ids = Array.from({ length: 51 }, () => crypto.randomUUID());
    for (const id of ids) {
      assert.equal((await post(id)).status, 201);
      const response = await call({
        method: "PUT",
        body: JSON.stringify({ id, cents: null }),
      });
      assert.equal(response.status, 200);
    }
    const { results } = await db
      .prepare(
        "SELECT id FROM scores WHERE checked = 2 AND run IS NOT NULL ORDER BY entry",
      )
      .bind()
      .all<{ id: string }>();
    assert.deepEqual(
      results.map((r) => r.id),
      ids.slice(1),
    );
    assert.equal((await post(ids[0])).status, 409);
  },
);

test(
  "the dry-run checker reports every page once without settling any score",
  { skip: !sqlite },
  async (t) => {
    const call = checker(t);
    const names = Array.from({ length: 11 }, (_, i) => "Player " + i);
    for (const nickname of names) {
      const body = JSON.stringify({
        ...score,
        id: crypto.randomUUID(),
        nickname,
      });
      assert.equal((await call({ method: "POST", body })).status, 201);
    }
    const reported: string[] = [];
    t.mock.method(console, "log", (_label: string, name?: string) => {
      if (name) reported.push(JSON.parse(name));
    });
    t.mock.method(
      globalThis,
      "fetch",
      (url: string | URL, init: RequestInit) => {
        assert.equal(init.method ?? "GET", "GET");
        const token = new Headers(init.headers).get("Authorization");
        assert.equal(token, "Bearer secret");
        return call(init, new URL(url).search);
      },
    );
    const argv = process.argv;
    const token = process.env.VERIFY_TOKEN;
    t.after(() => {
      process.argv = argv;
      if (token === undefined) delete process.env.VERIFY_TOKEN;
      else process.env.VERIFY_TOKEN = token;
    });
    process.argv = ["node", "scripts/verifyScores.ts", "--dry"];
    process.env.VERIFY_TOKEN = "secret";
    await import("../scripts/verifyScores");
    assert.deepEqual(reported, names);
    const { scores } = await (await call()).json();
    assert.equal(scores.length, names.length);
    assert.ok(scores.every((s: { checked: number }) => s.checked === 0));
  },
);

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
      years: 7,
      seed: rankedSeed(7),
      day: 2555,
      policies: 42_000,
      cumulativeCOR: 98,
    });
    const { scores } = await (await call()).json();
    assert.deepEqual(
      scores,
      [best, score].map((s, i) => ({
        id: s.id,
        nickname: "Sam",
        company: "Atlas",
        cents: i ? -8600 : 10201,
        ethics: s.ethics,
        reputation: s.reputation,
        checked: 0,
      })),
    );
  },
);

test(
  "shared entries require the exact policy threshold and gross COR below 100%",
  { skip: !sqlite },
  async (t) => {
    const call = api(t);
    for (const [years, policies] of [
      [3, 1_050],
      [7, 42_000],
      [15, 63_000],
    ]) {
      const row = {
        ...score,
        id: crypto.randomUUID(),
        years,
        seed: rankedSeed(years),
        day: years * 365,
        policies,
        costs: 80,
        cumulativeCOR: 99.999,
      };
      for (const change of [
        { policies: policies - 1 },
        { cumulativeCOR: null },
        { cumulativeCOR: undefined },
        { cumulativeCOR: -1 },
        { cumulativeCOR: 100 },
        { cumulativeCOR: 101, investments: 100_000_000 },
      ])
        assert.equal((await call({ ...row, ...change })).status, 400);
      assert.equal((await call(row)).status, 201);
    }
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
      { years: 5 },
      { version: "old" },
      { seed: 1 },
      { mode: "sandbox" },
      { eligible: false },
      { day: 1094 },
      { policies: 0 },
      { policies: 999 },
      { policies: 501, premium: 750_098, investments: 100 },
      { policies: 500, premium: 750_099 },
      { policies: 1_050.5 },
      { cumulativeCOR: 100 },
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
    assert.equal((await call(undefined, "?years=5")).status, 400);
    for (const years of [3, 7, 15]) {
      const response = await call({
        ...score,
        id: crypto.randomUUID(),
        years,
        day: years * 365,
        seed: rankedSeed(years),
        policies: years === 3 ? 1_050 : years === 7 ? 42_000 : 63_000,
        cumulativeCOR: 99.99,
        costs: 51.99,
      });
      assert.equal(response.status, 201);
    }
    assert.equal(
      (
        await call({
          ...score,
          id: crypto.randomUUID(),
          policies: 501,
          premium: 750_098.01,
        })
      ).status,
      400,
    );
    const old = await call(undefined, "?years=3&version=0.1.0");
    assert.deepEqual((await old.json()).scores, []);
  },
);

test(
  "Founder rankings use verified combined points before profit, ties and the top 100 cutoff",
  { skip: !sqlite },
  async (t) => {
    const db = localScores(":memory:");
    const call = checker(t, db);
    const insert = db.prepare(
      `INSERT INTO scores(id, version, years, nickname, company, cents, ethics, reputation, checked)
       VALUES(?, ?, 3, 'Sam', 'Atlas', ?, ?, ?, 1)`,
    );
    for (let i = 0; i < 100; i++)
      await insert.bind(String(i), score.version, 1_000_000, 99, 59).all();
    await insert.bind("first", score.version, 50, 100, 59).all();
    await insert.bind("second", score.version, 50, 59, 100).all();
    await insert.bind("profit", score.version, 51, 79, 80).all();
    // The submission is near the bottom. Its replay puts it first.
    const post = JSON.stringify({ ...score, ethics: 10, reputation: 1 });
    assert.equal((await call({ method: "POST", body: post })).status, 201);
    const body = JSON.stringify({
      id: score.id,
      cents: -100,
      ethics: 70,
      reputation: 90,
    });
    assert.equal((await call({ method: "PUT", body })).status, 200);
    const { scores } = await (await call()).json();
    assert.equal(scores.length, 100);
    assert.deepEqual(
      scores.slice(0, 5).map((s: { id: string }) => s.id),
      [score.id, "profit", "first", "second", "0"],
    );
  },
);

test(
  "Founder ratings must be whole scores on both submission and replay",
  { skip: !sqlite },
  async (t) => {
    const call = checker(t);
    for (const patch of [
      { reputation: 101 },
      { reputation: "30" },
      { ethics: -1 },
      { ethics: 55.5 },
      { ethics: undefined },
    ]) {
      for (const method of ["POST", "PUT"]) {
        const body = JSON.stringify({ ...score, cents: 100, ...patch });
        assert.equal((await call({ method, body })).status, 400);
      }
    }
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
        {
          method: "PUT",
          body: JSON.stringify({ id, cents, ethics: 0, reputation: 100 }),
        },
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
    for (const cursor of ["-1", "1.5", "bad", "9007199254740992"])
      assert.equal((await call({}, "?queue&after=" + cursor)).status, 400);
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
    assert.equal(entry.ethics, 0);
    assert.equal(entry.reputation, 100);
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
        .prepare(
          "SELECT nickname, checked, run, ethics, reputation FROM scores WHERE years = ?",
        )
        .bind(5)
        .all();
      assert.deepEqual(
        results.map((r) => ({ ...(r as object) })),
        [
          {
            nickname: "Sam",
            checked: 0,
            run: null,
            ethics: null,
            reputation: null,
          },
        ],
      );
      db.close();
    }
  },
);

test(
  "local startup resumes interrupted score migrations and rebuilds the board index",
  { skip: !sqlite },
  async (t) => {
    const folder = mkdtempSync(join(tmpdir(), "scores-"));
    t.after(() => rmSync(folder, { recursive: true }));
    for (const count of [1, 2, 3, 4]) {
      const path = join(folder, count + ".sqlite");
      const old = new sqlite.DatabaseSync(path);
      old.exec(readFileSync("migrations/0001_scores.sql", "utf8"));
      old.exec(
        "INSERT INTO scores(id, version, years, nickname, company, cents) VALUES('a','0.1.0',3,'Sam','Atlas',5)",
      );
      const additions = ["0002_runs.sql", "0003_conduct.sql"].flatMap(
        (file) =>
          readFileSync("migrations/" + file, "utf8").match(
            /^ALTER TABLE .+;/gm,
          ) ?? [],
      );
      old.exec(additions.slice(0, count).join("\n"));
      old.exec("PRAGMA user_version = " + (count < 2 ? 1 : 2));
      if (count >= 3) old.exec("UPDATE scores SET ethics = 83");
      old.close();

      localScores(path).close();
      localScores(path).close();
      const db = new sqlite.DatabaseSync(path);
      try {
        const row = db
          .prepare("SELECT cents, checked, run, ethics, reputation FROM scores")
          .get();
        assert.deepEqual(
          { ...row },
          {
            cents: 5,
            checked: 0,
            run: null,
            ethics: count >= 3 ? 83 : null,
            reputation: null,
          },
        );
        assert.match(
          String(
            db
              .prepare(
                "SELECT sql FROM sqlite_master WHERE name='scores_board'",
              )
              .get()?.sql,
          ),
          /ethics \+ reputation/,
        );
        assert.ok(
          Number(db.prepare("PRAGMA user_version").get()?.user_version) >= 3,
        );
      } finally {
        db.close();
      }
    }
  },
);

test("the release check bypasses storage and caches", async () => {
  const response = await onRequest({
    request: new Request("https://example.org/api/scores?release"),
    env: {},
  });
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { version: balance.version });
});

test(
  "backlogged scores only accept a matching release verdict once",
  { skip: !sqlite },
  async (t) => {
    const db = localScores(":memory:");
    const call = checker(t, db);
    const version = "0.88.0";
    await db
      .prepare(
        "INSERT INTO scores(id, version, years, nickname, company, cents, run) VALUES(?, ?, 3, 'Sam', 'Atlas', 100, ?)",
      )
      .bind(score.id, version, score.run)
      .all();
    const verdict = (release: string) =>
      call({
        method: "PUT",
        body: JSON.stringify({
          id: score.id,
          cents: 250,
          version: release,
          ...(release === balance.version && { ethics: 90, reputation: 51 }),
        }),
      });
    assert.equal((await call({}, "?queue&versions", "invalid")).status, 403);
    assert.deepEqual(await (await call({}, "?queue&versions")).json(), {
      versions: [version],
    });
    assert.deepEqual((await (await call({}, "?queue")).json()).runs, []);
    const page = await (await call({}, "?queue&version=" + version)).json();
    assert.equal(page.version, version);
    assert.equal(page.runs[0].id, score.id);
    assert.equal((await verdict(balance.version)).status, 404);
    assert.equal((await verdict(version)).status, 200);
    assert.equal((await verdict(version)).status, 404);
    assert.deepEqual(await (await call({}, "?queue&versions")).json(), {
      versions: [],
    });
  },
);
