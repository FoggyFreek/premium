import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { create, standard, world } from "../src/engine/model";
import { brokerMessage } from "../src/features/news/brokerMessages";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { lapseOffers, refreshOffers } from "../src/engine/partners";

test("each contact has twelve distinct, reachable messages", () => {
  const all = new Set<string>();
  const contacts = new Set<string>();
  for (const [id, partner] of world.partners.entries()) {
    const g = create(23);
    const o = g.offers[id];
    const check = (expected: string) => {
      const { topic, message, contact } = brokerMessage(g, id);
      assert.equal(topic, expected, partner.name);
      assert.ok(message);
      all.add(message);
      contacts.add(contact);
    };
    check(id % 2 ? "pitch" : "hello");
    g.seed++;
    check(id % 2 ? "hello" : "pitch");
    o.reputation = 75;
    check("high");
    o.reputation = 25;
    check("low");
    o.reputation = 50;
    g.products[partner.line] = standard(g.p, partner.line);
    check("direct");
    o.round = 2;
    o.previous = { outcome: "declined", policies: o.policies - 1, streak: 1 };
    check("declined");
    o.previous.outcome = "ended";
    check("former");
    o.previous.outcome = "lapsed";
    check("lapsed");
    o.previous.streak = 2;
    check("larger");
    o.previous.policies = o.policies + 1;
    check("smaller");
    o.previous.streak = 4;
    check("returning");
    if (partner.name === "LexAid") {
      g.teams[1].count = 0;
      g.queue.push({
        id: 1,
        agent: 0,
        area: 0,
        line: 1,
        amount: 10,
        score: 0,
        day: 1,
        status: "Open",
        fraud: "",
        shop: 0,
      });
      o.previous.streak = 2;
    } else {
      const kind = ["", "epidemic", "flood", "pileup", "fire", "theft"][id];
      g.active.push({ kind, area: partner.area, end: g.day + 1 });
    }
    check("current");
  }
  assert.equal(contacts.size, 6);
  assert.equal(all.size, 72);
});

test("Iris refers only to active Saltmere flooding and leaves the simulation unchanged", () => {
  const g = create(23);
  const event = { kind: "flood", area: 1, end: 5 };
  g.active.push(event);
  assert.notEqual(brokerMessage(g, 2).topic, "current");
  event.area = 3;
  const before = serializeGame(g);
  assert.match(brokerMessage(g, 2).message, /Saltmere is flooding/);
  assert.equal(serializeGame(g), before);
  g.day = 5;
  assert.notEqual(brokerMessage(g, 2).topic, "current");
});

test("expired offers are remembered across saves without inventing legacy outcomes", () => {
  const g = create(23);
  for (let round = 1; round <= 2; round++) {
    g.day = g.offers[0].arrives + Math.round(g.p.offerValid);
    lapseOffers(g);
    g.day =
      g.offers[0].arrives +
      Math.max(365, Math.round(g.p.offerDays * world.partners.length));
    refreshOffers(g);
    assert.equal(g.offers[0].previous?.streak, round);
    if (round === 1) assert.equal(brokerMessage(g, 0).topic, "lapsed");
  }
  const raw = serializeGame(g);
  for (const saved of [raw, "lz:" + LZ.compressToUTF16(raw)]) {
    const restored = deserializeGame(saved);
    assert.deepEqual(restored.offers[0].previous, g.offers[0].previous);
    assert.deepEqual(brokerMessage(restored, 0), brokerMessage(g, 0));
  }
  const old = JSON.parse(raw);
  delete old.offers[0].previous;
  assert.equal(
    brokerMessage(deserializeGame(JSON.stringify(old)), 0).topic,
    "returning",
  );
});
