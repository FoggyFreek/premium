import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import { startCompany } from "../src/engine/campaign";
import { schedule } from "../src/engine/coverage";
import {
  create,
  required,
  world,
  type Action,
  type Game,
} from "../src/engine/model";
import {
  availableProducts,
  matureDirectPolicies,
  productLimit,
  reviewProductLicence,
} from "../src/engine/productLicences";
import { renewPolicies } from "../src/engine/renewals";
import { replay, type Playtest } from "../src/engine/replay";
import { tick } from "../src/engine/tick";
import { insure } from "../src/lib/tutorial/scenario";
import { deserializeGame, serializeGame } from "../src/stores/save";

function company() {
  const g = startCompany(
    { mode: "ranked", name: "Test", years: 3, productLicences: false },
    36489,
    "test",
  );
  assert.ok(act(g, { kind: "office", city: 1 }));
  return g;
}
const sell = (g: Game, line: number) =>
  act(g, { kind: "product", line, value: schedule(g.p, line) });

test("ranked launches stop at two, edits remain possible and retirement holds a slot for 90 days", () => {
  const g = company();
  assert.ok(sell(g, 3) && sell(g, 4) && sell(g, 3));
  const before = serializeGame(g);
  assert.equal(sell(g, 0), false);
  assert.equal(serializeGame(g), before);
  assert.ok(act(g, { kind: "product", line: 4, value: null }));
  assert.equal(availableProducts(g), 0);
  g.day = 89;
  reviewProductLicence(g);
  assert.equal(sell(g, 6), false);
  const restored = deserializeGame(serializeGame(g));
  restored.day++;
  reviewProductLicence(restored);
  assert.ok(sell(restored, 6));
});

test("Sandbox can start unrestricted or practise ranked launches, including preconfigured products", () => {
  for (const productLicences of [undefined, false, true]) {
    const g = startCompany(
      {
        mode: "sandbox",
        years: 4,
        name: "Sandbox",
        settings: { products: 7 },
        productLicences,
      },
      91,
      "test",
    );
    assert.ok(act(g, { kind: "office", city: 1 }));
    assert.equal(g.products.filter(Boolean).length, productLicences ? 2 : 7);
    assert.equal(sell(g, 7), !productLicences);
    assert.equal(
      productLimit(deserializeGame(serializeGame(g))),
      productLicences ? 2 : 8,
    );
  }
});

test("only uninterrupted direct cover at least 365 days old counts, at 125% solvency", () => {
  const g = company();
  sell(g, 0);
  insure(g, 0, 749, { size: 749 });
  g.day = 1;
  insure(g, 0, 1, { size: 1 });
  g.day = 364;
  insure(g, 0, 4000);
  g.day = 365;
  assert.equal(matureDirectPolicies(g), 0);
  g.day++;
  assert.equal(matureDirectPolicies(g), 749);
  reviewProductLicence(g);
  assert.equal(productLimit(g), 2);
  g.day++;
  assert.equal(matureDirectPolicies(g), 750);
  g.cash = required(g) * 1.25 - 1;
  reviewProductLicence(g);
  assert.equal(productLimit(g), 2);
  g.cash += 1;
  reviewProductLicence(g);
  assert.equal(productLimit(g), 3);
  assert.equal(g.news[0], "Regulator approves up to 3 direct products");
  const news = g.newsArchive.length;
  reviewProductLicence(g);
  assert.equal(g.newsArchive.length, news);
  act(g, { kind: "product", line: 0, value: null });
  assert.equal(matureDirectPolicies(g), 0);
  g.cash = 1;
  reviewProductLicence(g);
  assert.equal(productLimit(g), 3);
});

test("all six permissions use policy counts and persist in plain and compressed saves", () => {
  const g = company();
  sell(g, 6);
  g.cash = 1e9;
  let prior = 0;
  for (const [i, n] of [750, 3000, 10000, 20000, 35000, 50000].entries()) {
    const additional = n - prior - 1;
    insure(g, 6, additional, { size: additional });
    g.day++;
    insure(g, 6, 1, { size: 1 });
    g.day += 365;
    assert.equal(matureDirectPolicies(g), n - 1);
    reviewProductLicence(g);
    assert.equal(productLimit(g), 2 + i);
    g.day++;
    reviewProductLicence(g);
    assert.equal(productLimit(g), 3 + i);
    prior = n;
  }
  assert.equal(matureDirectPolicies(g), prior);
  const raw = serializeGame(g);
  for (const data of [raw, "lz:" + LZ.compressToUTF16(raw)]) {
    const saved = deserializeGame(data);
    assert.equal(productLimit(saved), 8);
    assert.equal(matureDirectPolicies(saved), 50000);
  }
});

test("migrating a partner policy starts a fresh direct year", () => {
  const g = create(6);
  assert.ok(act(g, { kind: "office", city: 1 }));
  while (g.day < 180 && !g.ending) tick(g);
  const id = world.partners.findIndex((p) => p.migration);
  assert.ok(g.offers[id].sale);
  assert.ok(sell(g, g.offers[id].line));
  assert.ok(act(g, { kind: "accept", id }));
  g.day = 400;
  assert.equal(matureDirectPolicies(g), 0);
  const members = g.book.slice();
  for (const key of members) {
    renewPolicies(g, key % 365);
    if (g.contracts[key]?.directSince) break;
  }
  const migrated = g.book.filter((i) => g.contracts[i]?.directSince === 400);
  assert.ok(migrated.length);
  g.day = 764;
  assert.equal(matureDirectPolicies(g), 0);
  g.day = 765;
  assert.ok(matureDirectPolicies(g) > 0);
});

test("strict replay rejects a premature third product and reproduces the first daily grant", () => {
  const seed = 36489;
  const g = startCompany(
    { mode: "ranked", name: "Replay", years: 3 },
    seed,
    "replay",
  );
  const run: Playtest = {
    seed,
    campaign: g.campaign,
    initial: g.initial,
    logs: [],
    day: 0,
  };
  function decide(action: Action) {
    assert.ok(act(g, action));
    run.logs.push({ day: g.day, kind: "decision", action });
  }
  decide({ kind: "office", city: 1 });
  for (const line of [0, 2])
    decide({ kind: "product", line, value: schedule(g.p, line) });
  decide({ kind: "staff", team: 1, delta: 1 });
  const third: Action = { kind: "product", line: 3, value: schedule(g.p, 3) };
  assert.throws(
    () =>
      replay(
        {
          ...run,
          logs: [...run.logs, { day: 0, kind: "decision", action: third }],
        },
        { strict: true },
      ),
    /refused/,
  );
  while (!g.ending && productLimit(g) === 2) tick(g);
  assert.ok(g.day > 365 && !g.ending);
  run.day = g.day;
  decide(third);
  assert.equal(serializeGame(replay(run, { strict: true })), serializeGame(g));
});
