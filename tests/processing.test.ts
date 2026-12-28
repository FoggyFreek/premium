import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../src/engine/actions";
import { fileLoss, reportIncidents } from "../src/engine/claims";
import { create, standard } from "../src/engine/model";
import { issue, adjustBook } from "../src/engine/policies";
import {
  documentCost,
  intakeCost,
  serviceCost,
  servicePolicies,
} from "../src/engine/processing";
import { statement } from "../src/engine/statement";
import { gains, projectById } from "../src/engine/systems";
import { opportunity, type Request } from "../src/engine/underwriting";
import { setLanguage, translator } from "../src/lib/i18n";

function company() {
  const g = create(36489);
  act(g, { kind: "office", city: 1 });
  const a = g.agents.find((a) => a.line === 0 && !a.agency)!;
  const terms = { ...standard(g.p, 0), excess: 0 };
  const q: Request = {
    agent: a.id,
    terms,
    count: 7,
    id: 1,
    premium: 700,
    day: 1,
    claims: 0,
    verified: true,
    reason: "",
    renewal: false,
    decision: "Pending",
  };
  g.day = 1;
  return { g, a, q };
}

test("annual administration follows policy days and only delivered projects save cash", () => {
  const { g } = company();
  g.policies = g.lines[0].active = 365;
  g.rd.backlog = ["stp", "tickets"];
  const cash = g.cash;
  servicePolicies(g);
  assert.equal(g.cash, cash - 61.75);
  assert.equal(g.y.costs, 61.75);
  assert.equal(g.y.items.policyAdmin, 33.25);
  assert.equal(g.y.items.correspondence, 17.1);
  assert.equal(g.y.items.payments, 11.4);
  g.rd.backlog = [];
  g.rd.done = { stp: 1, tickets: 1, portal: 1, claimsapp: 1 };
  servicePolicies(g);
  assert.ok(Math.abs(g.y.costs - 79.135) < 1e-8);
  assert.ok(Math.abs(documentCost(g, 0) - 12.825) < 1e-8);
  assert.equal(intakeCost(g, 1), 39.9);
  assert.ok(serviceCost(g, 7) < serviceCost(g, 0));
  assert.deepEqual(
    statement(g).costs.map((r) => r.label),
    ["Premises & overhead"],
  );
});

test("new applications pay per policy, renewals and partner transfers skip verification", () => {
  const { g, a, q } = company();
  issue(g, q, 1);
  assert.equal(g.y.items.documents, 299.25);
  adjustBook(g, a, -1);
  issue(g, { ...q, renewal: true }, 2);
  assert.equal(g.y.items.documents, 299.25);
  const transfer = company();
  issue(transfer.g, transfer.q, 2, false);
  assert.equal(transfer.g.y.items.documents, undefined);
});

test("delayed claims pay at report once, delegated claims skip intake", () => {
  const { g, a, q } = company();
  issue(g, q, 1);
  fileLoss(g, a, 0, 1, 1, false, -1, 2);
  assert.equal(g.y.items.claimIntake, undefined);
  g.day = 3;
  reportIncidents(g);
  reportIncidents(g);
  assert.equal(g.y.items.claimIntake, 114);
  g.rd.done.claimsapp = 3;
  fileLoss(g, a, 0, 1, 1, false);
  assert.equal(g.y.items.claimIntake, 153.9);
  Object.assign(g.contracts[a.id], { partner: 3, settles: true });
  fileLoss(g, a, 0, 1, 1, false, -1, 1);
  assert.equal(g.incidentReports[0].delegated, true);
  g.day++;
  reportIncidents(g);
  assert.equal(g.partnerQueue.length, 1);
  assert.equal(g.y.items.claimIntake, 153.9);
});

test("pricing counts processing once and previews leave the game untouched", () => {
  const { g, q } = company();
  const manual = opportunity(g, 0, q.terms);
  g.rd.done.stp = 1;
  const before = JSON.stringify(g);
  const auto = opportunity(g, 0, q.terms);
  assert.equal(JSON.stringify(g), before);
  assert.ok(manual.expectedPolicies > 0);
  assert.ok(
    Math.abs(
      manual.expectedDirectCosts -
        auto.expectedDirectCosts -
        manual.expectedPolicies * (23.275 + 29.925),
    ) < 1e-5,
  );
});

test("the project details and statement translate processing costs", (t) => {
  t.after(() => setLanguage("en"));
  const { g } = company();
  setLanguage("nl");
  const tr = translator("research");
  for (const [id, label] of [
    ["stp", "polisadministratie"],
    ["stp", "documentcontrole"],
    ["tickets", "klantcorrespondentie"],
    ["portal", "betalingsverwerking"],
    ["claimsapp", "claimverwerking"],
  ]) {
    assert.ok(
      gains(g, projectById(id)!).some((text) =>
        tr(text).endsWith("kosten voor " + label),
      ),
      id,
    );
  }
  assert.equal(translator("company")("Claim processing"), "Claimverwerking");
});
