import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import {
  create,
  defaults,
  standard,
  inHouseReserve,
  type Game,
} from "../src/engine/model";
import { act, adjustBook, settle } from "../src/engine/actions";
import { fileLoss, processClaimQueue } from "../src/engine/claims";
import {
  legalCapacity,
  legalUnits,
  administration,
  legalDemand,
  settlementShare,
} from "../src/engine/legal";
import { salary } from "../src/engine/markets";
import { claimsWork } from "../src/engine/stp";
import { juristTeam } from "../src/engine/systems";
import { logDecision } from "../src/engine/journal";
import { setLanguage, translator } from "../src/lib/i18n";
import { serializeGame, deserializeGame } from "../src/stores/save";
import { newBusinessSize } from "../src/engine/underwriting";

function start(mode = 0) {
  const g = create(42, { ...defaults, samples: 500, sigma: 0 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "rule", key: "legal", value: mode });
  g.day = 10;
  return g;
}
function report(g: Game, peril = 0, amount = 1000) {
  const a = g.agents.find((a) => a.line === 7)!;
  a.count = 1;
  a.owner = 0;
  g.contracts[a.id] = standard(g.p, 7);
  fileLoss(
    g,
    a,
    peril,
    amount / (g.p.sev7 * a.local.severity[peril] * a.value),
    1,
    false,
  );
  return g.queue.at(-1)!;
}
function accept(g: Game, id: number) {
  act(g, { kind: "claim", id, choice: "Pay" });
}
test("outsourcing charges weighted files only after intake, excluding caught fraud", () => {
  const g = start();
  const q = report(g, 1);
  assert.equal(legalUnits(q), 1.5);
  assert.equal(legalUnits({ ...q, peril: 2 }), 0.5);
  assert.equal(legalUnits({ ...q, amount: 10000 }), 4);
  assert.equal(g.y.items.legal, undefined);
  assert.equal(g.y.items.claimIntake, 114 * 0.03);
  assert.equal(g.y.costs, g.y.items.claimIntake);
  accept(g, q.id);
  accept(g, q.id);
  assert.equal(g.y.items.legal, 750);
  assert.equal(g.y.reserveChange, 0);
  assert.equal(g.recent[0].legal?.route, "External");
  const fraud = report(g);
  fraud.fraud = "Staged";
  act(g, { kind: "claim", id: fraud.id, choice: "Investigate" });
  assert.equal(g.y.items.legal, 750);
  assert.equal(g.recent[0].status, "Fraud caught");
});
test("in-house review preserves reserves across saves, cannot be bypassed and does not block intake", () => {
  const g = start(2);
  const q = report(g, 1);
  accept(g, q.id);
  accept(g, q.id);
  assert.equal(inHouseReserve(g), q.amount);
  assert.equal(g.y.reserveChange, q.amount);
  assert.equal(g.y.claims, 0);
  g.teams[1].count = 1;
  for (let i = 0; i < 5; i++) report(g);
  g.day += 3;
  processClaimQueue(g);
  assert.equal(g.queue.length, 6);
  assert.ok(g.queue.every((c) => c.legal));
  assert.equal(claimsWork(g).load, 0);
  const save = serializeGame(g);
  for (const raw of [save, "lz:" + LZ.compressToUTF16(save)]) {
    const h = deserializeGame(raw);
    assert.equal(JSON.stringify(h.queue), JSON.stringify(g.queue));
    act(h, { kind: "staff", team: juristTeam, delta: 1 });
    for (let i = 0; i < 15; i++) {
      h.day++;
      processClaimQueue(h);
    }
    assert.equal(h.legal.internal, 2.75);
    assert.equal(h.y.items.legal, undefined);
    assert.equal(inHouseReserve(h), 0);
    assert.equal(h.y.reserveChange, 0);
    assert.equal(h.recent.length, 6);
  }
});
test("hybrid uses available capacity and pays for overflow once", () => {
  const g = start(1);
  const team = g.teams[juristTeam];
  team.count = 1;
  team.skill = 3;
  assert.equal(legalCapacity(g), 220);
  assert.equal(salary(g.p, juristTeam), 55000);
  accept(g, report(g).id);
  accept(g, report(g, 1).id);
  processClaimQueue(g);
  assert.equal(g.legal.internal, 0.25);
  assert.equal(g.legal.external, 1.5);
  assert.equal(g.y.items.legal, 750);
  assert.equal(g.queue.length, 0);
  const q = g.recent.find((q) => q.legal?.route === "Internal")!;
  q.legal!.share = 0.5;
  assert.equal(settlementShare(g, q), 0.55);
  team.skill = 5;
  assert.equal(settlementShare(g, q), 0.5);
});
test("specialist distribution and workload discounts respect delegated authority", () => {
  const g = start(2),
    a = g.agents.find((a) => a.line === 7)!;
  assert.equal(g.p.rate7, 65);
  assert.equal(newBusinessSize(g, 7), 67);
  a.count = 100;
  const terms = standard(g.p, 7);
  adjustBook(g, a, 1, g.day, terms);
  assert.deepEqual(administration(g), { service: 50, underwriting: 50 });
  assert.ok(
    Math.abs(claimsWork(g).base - (1.4 * 1.35) / 365 / g.p.capacity / 4) <
      1e-10,
  );
  adjustBook(g, a, -1);
  adjustBook(g, a, 1, g.day, {
    ...terms,
    bind: true,
    settles: true,
    partner: 0,
  });
  assert.deepEqual(administration(g), { service: 50, underwriting: 0 });
  assert.equal(legalDemand(g), 0);
  const q = report(g);
  g.queue.pop();
  q.partner = 0;
  settle(g, q, "Partner");
  assert.equal(g.legal.partner, 0.25);
  assert.equal(g.y.items.legal, undefined);
  assert.equal(g.y.reserveChange, 0);
});
test("switching to outsourcing clears reserved files without another investigation", () => {
  const g = start(2);
  const q = report(g, 2);
  act(g, { kind: "claim", id: q.id, choice: "Investigate" });
  assert.equal(g.y.items.investigations, g.p.audit);
  assert.equal(g.y.reserveChange, q.amount);
  act(g, { kind: "rule", key: "legal", value: 0 });
  processClaimQueue(g);
  processClaimQueue(g);
  assert.equal(g.y.items.investigations, g.p.audit);
  assert.equal(g.y.items.legal, 250);
  assert.equal(g.y.reserveChange, 0);
  assert.equal(g.recent.length, 1);
});
test("invalid legal mode is ignored and Dutch journal names the strategy", () => {
  const g = start(1);
  act(g, { kind: "rule", key: "legal", value: 3 });
  assert.equal(g.rules.legal, 1);
  logDecision(g, { kind: "rule", key: "legal", value: 1 });
  setLanguage("nl");
  try {
    assert.equal(
      translator("workforce")(g.journal!.entries.at(-1)!.label),
      "Juridische behandeling · Hybride",
    );
  } finally {
    setLanguage("en");
  }
});
