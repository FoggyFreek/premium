import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { act, news } from "../src/engine/actions";
import { create, defaults, standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { monthHistory } from "../src/stores/monthHistory";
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
  assert.deepEqual(
    saved.newsArchive.slice(0, opening.length),
    opening.reverse().map((headline) => ({ day: 0, headline })),
  );
  assert.deepEqual(saved.newsArchive.at(-1), {
    day: 374,
    headline: "Headline 14",
  });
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
  act(game, { kind: "staff", team: 0, delta: 1 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  for (let i = 0; i < 360; i++) tick(game);
  assert.ok(game.policies > 0);
  const raw = serializeGame(game);
  const plain = deserializeGame(raw);
  const compressed = deserializeGame("lz:" + LZ.compressToUTF16(raw));
  assert.equal(game.months.length, 11);
  // Older months move out a few per save. Every stage loads the same company.
  let moved = monthHistory(game);
  for (const count of [4, 8, 11]) {
    assert.equal(moved.count, count);
    const part = serializeGame(game, count);
    assert.equal(JSON.parse(part).months.length, 11 - count);
    assert.equal(serializeGame(deserializeGame(part, moved.text)), raw);
    moved = monthHistory(game);
  }
  const history = moved.text;
  const split = serializeGame(game, 11);
  const separate = deserializeGame(split, history);
  assert.deepEqual(monthHistory(separate), moved);
  for (const company of [game, plain, compressed, separate]) {
    for (let i = 0; i < 10; i++) tick(company);
    assert.equal(company.day, 370);
  }
  const expected = JSON.parse(serializeGame(game));
  assert.deepEqual(JSON.parse(serializeGame(plain)), expected);
  assert.deepEqual(JSON.parse(serializeGame(compressed)), expected);
  assert.deepEqual(JSON.parse(serializeGame(separate)), expected);

  // A save interrupted after its history was written still finds its months.
  assert.equal(
    serializeGame(deserializeGame(split, monthHistory(game).text)),
    raw,
  );
  // Expired module detail must not come back from an earlier copy.
  delete game.months[0].modules;
  const { text, count } = monthHistory(game);
  assert.equal(count, 12);
  const trimmed = deserializeGame(serializeGame(game, count), text);
  assert.equal(trimmed.months[0].modules, undefined);
  assert.ok(trimmed.months[1].modules);

  const other = { ...game, campaign: { ...game.campaign, id: "other" } };
  for (const wrong of [
    undefined,
    null,
    history.slice(0, history.lastIndexOf("\n")),
    monthHistory(other).text,
  ])
    assert.throws(() => deserializeGame(split, wrong), /month history/i);
});

test("old formats and incomplete agent rows cannot resume", () => {
  const saved = JSON.parse(
    serializeGame(create(42, { ...defaults, samples: 100 })),
  );
  const old = { ...saved };
  delete old.saveVersion;
  for (const version of [
    old,
    { ...saved, saveVersion: 7 },
    { ...saved, saveVersion: 9 },
    { ...saved, saveVersion: 10 },
    { ...saved, saveVersion: 11 },
    { ...saved, saveVersion: 14 },
    { ...saved, saveVersion: 15 },
    { ...saved, saveVersion: 16 },
  ]) {
    const raw = JSON.stringify(version);
    assert.throws(() => deserializeGame(raw), /save version/i);
    assert.throws(
      () => deserializeGame("lz:" + LZ.compressToUTF16(raw)),
      /save version/i,
    );
  }
  saved.agents[0].pop();
  assert.throws(() => deserializeGame(JSON.stringify(saved)), /agent/i);
});
