import test from "node:test";
import assert from "node:assert/strict";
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
    ])
      assert.equal(
        (await call({ ...score, ...change })).status,
        400,
        JSON.stringify(change),
      );
    assert.equal((await call(null)).status, 400);
    assert.equal((await call({ junk: "a".repeat(4096) })).status, 413);
    assert.equal((await call(undefined, "?years=7")).status, 400);
    await call(score);
    const old = await call(undefined, "?years=5&version=0.1.0");
    assert.deepEqual((await old.json()).scores, []);
  },
);
