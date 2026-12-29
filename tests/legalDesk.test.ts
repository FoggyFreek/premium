import assert from "node:assert/strict";
import test from "node:test";
import LZ from "lz-string";
import { act } from "../src/engine/actions";
import { create, defaults, standard, type Action } from "../src/engine/model";
import {
  adviceUnits,
  adviceWork,
  legalCapacity,
  legalDemand,
  legalLoad,
  legalReach,
} from "../src/engine/legal";
import {
  distributionCredit,
  deskDiscount,
  deskTerms,
} from "../src/engine/partnerDeals";
import { agreementTerms } from "../src/engine/partners";
import { gains, ictTeam, juristTeam, projectById } from "../src/engine/systems";
import { newBusinessSize, opportunity } from "../src/engine/underwriting";
import { replay, type Playtest } from "../src/engine/replay";
import { acquisitionPreview } from "../src/engine/review";
import { tick } from "../src/engine/tick";
import { setLanguage, translator } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("advice uses spare capacity and only boosts new direct liability sales", () => {
  const g = create(98);
  act(g, { kind: "office", city: 3 });
  const x = standard(g.p, 7);
  const base = newBusinessSize(g, 7);
  const car = newBusinessSize(g, 0);
  g.rd.done.legalDesk = 0;
  assert.equal(legalReach(g), 0);
  act(g, { kind: "rule", key: "legal", value: 1 });
  assert.equal(legalReach(g), 0);
  act(g, { kind: "staff", team: juristTeam, delta: 1 });
  const before = serializeGame(g);
  const forecast = opportunity(g, 7, x);
  assert.equal(forecast.newSize, Math.round(base * (1 + legalReach(g))));
  assert.equal(newBusinessSize(g, 0), car);
  assert.equal(adviceWork(g), 0);
  assert.equal(serializeGame(g), before);
  act(g, { kind: "product", line: 7, value: x });
  assert.equal(forecast.newSize, newBusinessSize(g, 7));
  assert.equal(adviceWork(g), adviceUnits);
  assert.equal(legalLoad(g), 0.25);
  assert.ok(legalReach(g) > 0);
  g.lines[7].active = Math.round(
    (legalCapacity(g) * g.p.load - adviceUnits / 2) / (0.6625 * g.p.freq7),
  );
  assert.ok(adviceWork(g) > 0 && adviceWork(g) < adviceUnits);
  g.lines[7].active *= 2;
  assert.ok(legalDemand(g) > legalCapacity(g));
  assert.equal(newBusinessSize(g, 7), base);
  assert.equal(adviceWork(g), 0);
  g.legal.delegated = g.lines[7].active;
  assert.equal(adviceWork(g), adviceUnits);
  act(g, { kind: "rule", key: "legal", value: 0 });
  assert.equal(newBusinessSize(g, 7), base);
  assert.equal(legalLoad(g), 0);
});

test("an established desk earns room on distribution at renewal, with save and replay parity", () => {
  const g = create(23, { ...defaults, turnover: 0, rdIncident: 0 });
  const logs: Playtest["logs"] = [];
  function send(action: Action) {
    logs.push({ kind: "decision", day: g.day, action });
    act(g, action);
  }
  send({ kind: "office", city: 3 });
  send({ kind: "rule", key: "legal", value: 1 });
  for (const team of [1, ictTeam, juristTeam])
    send({ kind: "staff", team, delta: 2 });
  send({ kind: "backlog", projects: ["tickets", "legalDesk"] });
  send({ kind: "product", line: 7, value: standard(g.p, 7) });
  while (g.day < g.offers[0].arrives && !g.ending) tick(g);
  assert.equal(distributionCredit(g, 0), 0);
  const quote = acquisitionPreview(g, 0, { accept: true, claims: false });
  const delegated = acquisitionPreview(g, 0, { accept: true, claims: true });
  assert.ok(quote.legal && quote.legal.spare > 0 && quote.legal.units > 0);
  assert.equal(quote.legal.external, quote.legal.units * 500);
  assert.ok(
    Math.abs(delegated.commission - quote.commission - quote.legal.delegation) <
      0.001,
  );
  assert.deepEqual(delegated.legal, quote.legal);
  send({ kind: "accept", id: 0, services: { accept: true, claims: false } });
  assert.equal(acquisitionPreview(g, 0, g.offers[0].services).legal, undefined);
  while (g.day < g.offers[0].signed + 365 && !g.ending) tick(g);
  const o = g.offers[0];
  assert.ok(o.deal.renewal);
  assert.ok(g.rd.done.legalDesk > 0 && g.rd.done.legalDesk <= g.day - 90);
  assert.ok(g.legal.internal > 0);
  const raw = serializeGame(g);
  assert.equal(distributionCredit(g, 0), deskDiscount);
  assert.equal(serializeGame(g), raw);
  const controls = deserializeGame(raw);
  controls.offers[0].services.claims = true;
  assert.equal(distributionCredit(controls, 0), 0);
  controls.offers[0].services.claims = false;
  controls.rd.done.legalDesk = g.day - 89;
  assert.equal(deskTerms(controls, 0).reason, "tenure");
  assert.equal(distributionCredit(controls, 0), 0);
  controls.rd.done.legalDesk = g.day - 90;
  controls.teams[juristTeam].hired.fill(g.day - 89);
  assert.equal(distributionCredit(controls, 0), 0);
  controls.teams[juristTeam].hired.fill(g.day - 90);
  assert.equal(distributionCredit(controls, 0), deskDiscount);
  controls.lines[7].active = 1e6;
  assert.equal(deskTerms(controls, 0).reason, "capacity");
  assert.equal(distributionCredit(controls, 0), 0);
  const wrongFee = deserializeGame(raw);
  act(wrongFee, {
    kind: "counterPartner",
    id: 0,
    cuts: { accept: deskDiscount },
  });
  assert.notEqual(wrongFee.offers[0].deal.response, "accepted");
  const old = o.deal.renewal.fees.distribution;
  const limit = deserializeGame(raw);
  limit.offers[0].deal.renewal!.fees.distribution = 0.04;
  assert.equal(deskTerms(limit, 0).reason, "limit");
  limit.legal.internal = 0;
  assert.equal(deskTerms(limit, 0).reason, "experience");
  const mood = o.deal.happiness;
  const terms = g.book
    .filter((id) => g.contracts[id].partner === 0)
    .map((id) => g.contracts[id]);
  assert.ok(terms.length);
  const commission = terms[0].commission;
  const bid = {
    kind: "counterPartner",
    id: 0,
    cuts: { distribution: deskDiscount },
  } as const;
  send(bid);
  assert.equal(o.deal.response, "accepted");
  assert.equal(o.deal.happiness, mood);
  assert.ok(o.deal.renewal.fees.distribution < old);
  send({ kind: "renewPartner", id: 0 });
  assert.equal(terms[0].commission, commission);
  assert.equal(agreementTerms(g, 0).commission, o.commission);
  assert.equal(distributionCredit(g, 0), 0);
  const restored = deserializeGame("lz:" + LZ.compressToUTF16(raw));
  act(restored, bid);
  act(restored, { kind: "renewPartner", id: 0 });
  const rerun = replay({ seed: g.seed, initial: g.initial, logs, day: g.day });
  for (const h of [g, restored, rerun]) for (let i = 0; i < 60; i++) tick(h);
  for (const h of [restored, rerun]) {
    assert.equal(h.rng, g.rng);
    assert.equal(h.cash, g.cash);
    assert.deepEqual(h.offers[0].deal, g.offers[0].deal);
    assert.deepEqual(h.legal, g.legal);
    assert.equal(h.lines[7].active, h.policies);
  }
});

test("the project and its generated gains render in Dutch", () => {
  const g = create(20);
  const x = projectById("legalDesk")!;
  try {
    setLanguage("nl");
    const tr = translator("research");
    assert.equal(tr(x.name), "Juridisch loket");
    assert.match(tr(x.info), /Juristen/);
    const details = gains(g, x).map((t) => tr(t));
    assert.ok(details.some((s) => s.includes("juristen")));
    assert.ok(details.some((s) => s.includes("aansprakelijkheidspolissen")));
  } finally {
    setLanguage("en");
  }
});
