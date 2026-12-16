import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { act, news } from "../src/engine/actions";
import { create, defaults, standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("the ticker rolls over while dated headlines survive a save", () => {
  const game = create(42, { ...defaults, samples: 100 });
  const opening = [...game.news];
  for (let i = 0; i < 15; i++) {
    game.day = 360 + i;
    news(game, "Headline " + i);
  }
  const saved = deserializeGame(serializeGame(game));
  assert.equal(saved.news.length, 12);
  assert.equal(saved.news[0], "Headline 14");
  assert.equal(saved.news.at(-1), "Headline 3");
  assert.equal(saved.newsArchive.length, opening.length + 15);
  assert.deepEqual(saved.newsArchive.slice(0, opening.length),
    opening.reverse().map((headline) => ({ day: 0, headline })));
  assert.deepEqual(saved.newsArchive.at(-1), { day: 374, headline: "Headline 14" });
});

test("legacy ticker entries remain undated and in order", () => {
  const raw = JSON.parse(serializeGame(create(42, { ...defaults, samples: 100 })));
  delete raw.newsArchive;
  raw.day = 500;
  const game = deserializeGame(JSON.stringify(raw));
  news(game, "New headline");
  assert.deepEqual(game.newsArchive.map((entry) => entry.headline).reverse(), game.news);
  assert.equal(game.newsArchive[0].day, null);
  assert.equal(game.newsArchive.at(-1)?.day, 500);
});

test("plain and compressed saves resume the same company across year-end", () => {
  const game = create(137, { ...defaults, samples: 1500 });
  game.campaign = {
    mode: "sandbox",
    name: "Test",
    id: "test",
    years: game.p.years,
    started: 0,
  };
  act(game, { kind: "office", city: 1 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  for (let i = 0; i < 360; i++) tick(game);
  assert.ok(game.policies > 0);
  const raw = serializeGame(game);
  const plain = deserializeGame(raw);
  const compressed = deserializeGame("lz:" + LZ.compressToUTF16(raw));
  for (const company of [game, plain, compressed]) {
    for (let i = 0; i < 10; i++) tick(company);
    assert.equal(company.day, 370);
  }
  const expected = JSON.parse(serializeGame(game));
  assert.deepEqual(JSON.parse(serializeGame(plain)), expected);
  assert.deepEqual(JSON.parse(serializeGame(compressed)), expected);
});

test("older saves keep the original agent columns and legacy risk defaults", () => {
  const saved = JSON.parse(
    serializeGame(create(42, { ...defaults, samples: 100 })),
  );
  saved.office = 0;
  saved.agents[0] = [-1, 0, 0, 0, 0, 0, 3, 13, 427, 1, 2, -1];
  delete saved.balanceVersion;
  for (const o of saved.offers) {
    for (const key of [
      "round",
      "plan",
      "reviews",
      "previousReviews",
      "reputation",
    ])
      delete o[key];
  }
  delete saved.prevention;
  for (const params of [saved.initial, saved.p]) {
    delete params.catSeverity;
    delete params.pileupChance;
  }
  const game = deserializeGame(JSON.stringify(saved));
  assert.equal(game.balanceVersion, "legacy");
  assert.equal(game.offers[0].round, 1);
  assert.equal(game.offers[0].plan, "standard");
  assert.deepEqual(game.offers[0].reviews, []);
  assert.deepEqual(game.offers[0].previousReviews, []);
  assert.equal(game.campaign?.mode, "legacy");
  assert.deepEqual(game.prevention, []);
  for (const params of [game.initial, game.p]) {
    assert.equal(params.catSeverity, 0);
    assert.equal(params.pileupChance, 0);
  }
  const agent = game.agents[0];
  assert.equal(agent.renewed, 13);
  assert.equal(agent.ytdPaid, 427);
  assert.equal(agent.agency, 0);
});
