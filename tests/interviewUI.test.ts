import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import {
  claimDetection,
  create,
  defaults,
  standard,
} from "../src/engine/model";
import { opportunity } from "../src/engine/underwriting";
import { auditChance } from "../src/engine/audit";
import { Screen } from "../src/lib/screens";
import { pct } from "../src/lib/format";
import { fileLoss } from "../src/engine/claims";
import { makeStory } from "../src/engine/interviewStory";
import { setLanguage, translator } from "../src/lib/i18n";
import { schedule } from "../src/engine/coverage";
import { act, resolveReview } from "../src/engine/actions";
import { saveKey, serializeGame } from "../src/stores/save";

test("the interview pauses fast play, hides the finding, and links the Board response", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const g = create(41, { ...defaults, samples: 500, sigma: 0 });
  act(g, { kind: "office", city: 0 });
  g.day = 300;
  const a = g.agents.find((p) => p.line === 2)!;
  a.count = 1;
  a.owner = 0;
  a.joined = a.renewed = 5;
  g.products[2] = g.contracts[a.id] = {
    ...standard(g.p, 2),
    cover: 0.8,
    excess: 100,
    proof: true,
    frame: true,
  };
  fileLoss(
    g,
    a,
    0,
    8000 / (g.p.sev2 * a.local.severity[0] * a.value),
    1,
    false,
  );
  window.localStorage.setItem(saveKey, serializeGame(g));
  const {
    render,
    cleanup,
    fireEvent,
    act: update,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Claims } = await import("../src/features/claims/Claims");
  const { InterviewNotice, InterviewModal } =
    await import("../src/features/claims/Interview");
  store.changeSpeed(4);
  assert.equal(store.speed, 0);
  store.go(Screen.Claims);
  const ui = render(createElement(InterviewNotice));
  const click = (name: RegExp) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const { ClaimPin } = await import("../src/features/map/ClaimPin");
  const { republic } = await import("../src/engine/republic");
  const site = republic(g.seed).sites[a.site];
  click(/Open country view/);
  assert.equal(store.screen, Screen.Country);
  assert.equal(store.interviewFocus, undefined);
  const map = () =>
    createElement(
      "div",
      null,
      createElement(ClaimPin, { site, file: store.game.interviews![0] }),
      createElement(InterviewModal),
    );
  ui.rerender(map());
  assert.equal(ui.queryByRole("dialog"), null);
  click(/Review claim/);
  assert.ok(ui.getByRole("dialog"));
  click(/Close file/);
  assert.equal(ui.queryByRole("dialog"), null);
  assert.equal(store.speed, 0);
  click(/Review claim/);
  const dossier = () => ui.getByRole("region", { name: "Claim dossier" });
  const judgement = () => ui.queryByRole("status", { name: "Decision review" });
  assert.equal(judgement(), null);
  const repHelp = ui.getByRole("button", { name: "About Reputation" });
  assert.match(repHelp.closest(".caseReputation")!.textContent!, /\+5\.1-9\.1/);
  fireEvent.click(repHelp);
  assert.match(ui.getByRole("tooltip").textContent!, /2\.55 points/);
  fireEvent.click(repHelp);
  const stakes = ui.getByText(
    "How could this decision affect your company?",
  ).parentElement!;
  fireEvent.click(stakes.querySelector("summary")!);
  const current = store.game;
  const renewal = opportunity(current, 2, current.products[2]!).renewalRate!;
  const detection = claimDetection(current, 2);
  const audit = auditChance(current);
  const change = (from: number, to: number) =>
    `${pct(100 * from)} → ${pct(100 * to)}`;
  assert.ok(stakes.textContent!.includes(change(renewal, renewal + 0.02)));
  assert.ok(stakes.textContent!.includes(change(renewal, renewal - 0.08)));
  assert.ok(stakes.textContent!.includes(change(detection, detection - 0.06)));
  assert.ok(stakes.textContent!.includes(change(detection, detection + 0.06)));
  assert.ok(stakes.textContent!.includes(change(audit, audit + 0.1)));
  assert.match(dossier().textContent!, /copied the frame number.*claim form/i);
  const form = () => ui.getByRole("region", { name: "Submitted claim" });
  const evidence = () => ui.getByRole("region", { name: "Collected evidence" });
  assert.match(form().textContent!, /I locked my bike/);
  assert.doesNotMatch(
    form().textContent!,
    /G-640|service card|receipt|estimate|workshop/i,
  );
  assert.match(dossier().textContent!, /estimate but no receipt/i);
  assert.match(dossier().textContent!, /G-640/);
  assert.doesNotMatch(dossier().textContent!, /G-618|G-681|Station log/);
  assert.equal(dossier().querySelector("img"), null);
  click(/Evidence · 0/i);
  assert.match(evidence().textContent!, /no evidence/i);
  click(/Claim form/i);
  assert.doesNotMatch(
    ui.container.textContent!,
    /Paid · Genuine loss|Valdoria Disputes Board|camera shows|Risk \d+|replacement frame is the one/i,
  );
  const cover = () => ui.getByRole("region", { name: "Issued cover" });
  const value = (label: string) =>
    ui.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
  assert.equal(ui.queryByRole("region", { name: "Issued cover" }), null);
  click(/^Cover$/);
  assert.ok(ui.getByRole("button", { name: "Cover", pressed: true }));
  assert.equal(ui.queryByRole("region", { name: "Submitted claim" }), null);
  assert.equal(value("Loss before cover"), "€8,000.00");
  assert.equal(value("Reimbursement"), "80%");
  assert.equal(value("Deductible"), "€100");
  assert.equal(value("Proof of value"), "Receipt or valuation report required");
  assert.equal(value("Frame registration"), "Required");
  assert.doesNotMatch(cover().textContent!, /Risk score|G-618|G-681/);
  assert.deepEqual(store.game.interviews![0].asked, []);
  click(/Which frame did the workshop/);
  assert.match(evidence().textContent!, /Customer.*G-618/s);
  assert.doesNotMatch(evidence().textContent!, /Station log|G-681/);
  click(/Claim form/i);
  assert.doesNotMatch(form().textContent!, /G-618/);
  click(/Evidence · 1/i);
  click(/Close file/);
  click(/Review claim/);
  assert.match(ui.container.textContent!, /2 of 3 left/);
  assert.doesNotMatch(dossier().textContent!, /G-681|checked out/i);
  click(/Check the gate scans/);
  assert.match(dossier().textContent!, /Station log/);
  assert.match(dossier().textContent!, /G-681.*Owner checkout/s);
  assert.match(dossier().textContent!, /G-618.*Chain cut/s);
  assert.ok(dossier().querySelector('img[src="/claims/scene-2-0.jpg"]'));
  assert.equal(
    dossier().querySelector('img[src="/claims/valuation.jpg"]'),
    null,
  );
  assert.equal(ui.getByRole("log").querySelector("mark")?.textContent, "G-618");
  click(/Claim form/i);
  assert.doesNotMatch(dossier().textContent!, /G-681/);
  click(/Evidence · 2/i);
  assert.match(evidence().textContent!, /Customer.*G-618/s);
  assert.match(ui.container.textContent!, /1 of 3 left/);
  assert.match(ui.container.textContent!, /camera shows/);
  assert.doesNotMatch(
    ui.container.textContent!,
    /replacement frame is the one/i,
  );
  click(/Reject/);
  const send = ui.getByRole("button", {
    name: "Send refusal",
  }) as HTMLButtonElement;
  assert.ok(send.disabled);
  fireEvent.change(ui.getByLabelText("Reason for refusal"), {
    target: { value: "proof" },
  });
  fireEvent.click(send);
  assert.equal(ui.queryByRole("dialog"), null);
  assert.equal(store.speed, 1);
  ui.rerender(map());
  click(/Under review/);
  assert.equal(judgement(), null);
  assert.match(ui.container.textContent!, /Review window open/);
  assert.doesNotMatch(ui.container.textContent!, /Genuine loss|Disputes Board/);
  assert.equal(store.speed, 0);
  click(/Close file/);
  assert.equal(store.speed, 1);
  const log = JSON.parse(store.telemetry());
  assert.deepEqual(log.initial, g.initial);
  assert.deepEqual(
    log.logs
      .filter((e: { kind: string }) => e.kind === "decision")
      .map((e: { action: { kind: string } }) => e.action.kind),
    ["askClaim", "askClaim", "decideClaim"],
  );
  const c = store.game.interviews![0];
  store.game.day = c.reviewDay;
  resolveReview(store.game);
  update(() => store.reviewInterview(c.claim.id));
  assert.match(
    judgement()!.textContent!,
    /Incorrect decision.*Wrongful refusal/,
  );
  const findings = ui.getByText("Findings");
  assert.equal(findings.closest("details")!.open, false);
  fireEvent.click(findings);
  assert.equal(findings.closest("details")!.open, true);
  assert.match(ui.container.textContent!, /Valdoria Disputes Board/);
  assert.match(ui.container.textContent!, /Fine €3,150/);
  assert.match(ui.container.textContent!, /Net cost €9,450.00/);
  assert.match(ui.container.textContent!, /replacement frame is the one/i);
  assert.match(ui.container.textContent!, /-8 pp/);
  fireEvent.click(ui.getByText("Full file"));
  click(/^Cover$/);
  assert.equal(value("Risk score"), c.claim.score + "/100");
  assert.equal(store.speed, 0);
  fireEvent(
    ui.getByRole("dialog"),
    new window.Event("cancel", { cancelable: true }),
  );
  assert.equal(store.speed, 1);
  ui.rerender(createElement(Claims));
  const results = ui
    .getByRole("heading", { name: "Interview files" })
    .closest("section")!;
  assert.equal(
    results.previousElementSibling?.querySelector("h3")?.textContent,
    "Review policy",
  );
  assert.match(results.textContent!, /Active claim decisions/);
  assert.equal(ui.queryByRole("article"), null);
  click(/Open file/);
  ui.rerender(map());
  assert.ok(ui.getByRole("article"));
  assert.match(judgement()!.textContent!, /Incorrect decision/);
  ui.rerender(createElement(InterviewNotice));
  assert.match(ui.container.textContent!, /Incorrect decision/);
  assert.match(ui.container.textContent!, /Refusal overturned/);

  // Repeat the same filing from its original snapshot to compare the
  // feedback for a guess, partial verification and a documented grant.
  for (const [questions, label] of [
    [[], "Lucky guess"],
    [[/Which frame did the workshop/, /Check the gate scans/], "Missing proof"],
    [
      [
        /Which frame did the workshop/,
        /Check the gate scans/,
        /Can the assessor confirm/,
      ],
      "Well investigated",
    ],
  ] as const) {
    Object.assign(store.game, structuredClone(g));
    ui.rerender(map());
    for (const prompt of questions) click(prompt);
    if (questions.length === 3) {
      assert.ok(ui.getByRole("button", { name: /Evidence · 3/ }));
      assert.match(
        evidence().textContent!,
        /valuation report.*Station log.*Customer/is,
      );
    }
    click(/Grant €/);
    assert.equal(judgement(), null);
    click(/Confirm grant/);
    assert.equal(ui.queryByRole("dialog"), null);
    ui.rerender(map());
    click(/Read finding/);
    assert.match(judgement()!.textContent!, /Genuine claim paid/);
    assert.ok(judgement()!.textContent!.includes(label));
    assert.match(
      ui.container.textContent!,
      label === "Well investigated"
        ? /\+2 pp/
        : /No renewal or fraud detection bonus/,
    );
    ui.rerender(createElement(InterviewNotice));
  }

  // Either record can be opened first. The second must count as the check,
  // leaving the third turn for proof of value.
  const tr = translator("claims");
  for (const [language, first, second, fraud] of [
    ["nl", /Zoek het betalingskenmerk/, /Bekijk het bankoverzicht/, ""],
    ["en", /Check the bank report/, /Look up the payment ID/, "Staged claim"],
  ] as const) {
    setLanguage(language);
    Object.assign(store.game, structuredClone(g));
    const file = store.game.interviews![0];
    file.claim.fraud = fraud;
    // Hold the bank report fixed (3328 returned, 3381 cleared).
    const rolls: Record<number, number> = {
      20: 0.8,
      22: 2328.5 / 8800,
      23: 52.5 / 90,
    };
    const pick = (key: number) => rolls[key] ?? 0;
    if (language === "nl") {
      const car = makeStory(
        [],
        { ...file.claim, line: 0, peril: 2 },
        pick,
        true,
      );
      assert.match(
        tr(car.discrepancy),
        /^De camera bij de uitrit .*aankwam\. We stuurden .*polisadministratie .*bankoverzicht\.$/,
      );
    }
    Object.assign(file, makeStory([], file.claim, pick, true));
    ui.rerender(map());
    assert.match(
      ui.container.textContent!,
      /verschillende klanten|different customers/,
    );
    click(first);
    click(second);
    assert.equal(ui.queryByRole("button", { name: first }), null);
    assert.equal(ui.queryByRole("button", { name: second }), null);
    const policy = ui.getByRole("region", {
      name: tr("Policy administration"),
    });
    assert.ok(policy.textContent!.includes(fraud ? "3381" : "3328"));
    const bank = ui.getByRole("region", { name: tr("Bank report") });
    assert.match(
      bank.textContent!,
      /3381(Payment cleared in full|Betaling volledig verwerkt)3328(Returned to sender|Terug naar afzender)/,
    );
    if (fraud) {
      click(/Reject/);
      fireEvent.change(ui.getByLabelText("Reason for refusal"), {
        target: { value: "witnessCheck" },
      });
      click(/Send refusal/);
      assert.equal(ui.queryByRole("dialog"), null);
      store.game.day = file.reviewDay;
      update(() => resolveReview(store.game));
      ui.rerender(map());
      click(/Read finding/);
      assert.match(judgement()!.textContent!, /Well investigated/);
      fireEvent.click(ui.getByText("Findings"));
      assert.match(
        ui.getByText("Findings").closest("details")!.textContent!,
        /received payment 3381.*other customer’s payment \(3328\)/s,
      );
      assert.equal(file.claim.paid, 0);
    } else {
      click(/Vereist waardebewijs/);
      click(/Toekennen €/);
      click(new RegExp(tr("Confirm grant")));
      assert.equal(ui.queryByRole("dialog"), null);
      update(() => store.reviewInterview(file.claim.id));
      assert.match(
        ui.container.textContent!,
        /Goed onderzocht.*\(3328\) teruggestort.*3381 ging naar de andere klant/s,
      );
      assert.equal(file.claim.paid, file.claim.amount);
    }
    ui.rerender(createElement(InterviewNotice));
  }
  setLanguage("en");

  const { InterviewCover } =
    await import("../src/features/claims/InterviewCover");
  const terms = schedule(g.p, 0);
  terms.modules.splice(1, 1);
  ui.rerender(
    createElement(InterviewCover, {
      file: {
        ...c,
        claim: { ...c.claim, line: 0 },
        segment: 0,
        terms: { ...terms, declined: ["p1"], cover: 0.9 },
      },
    }),
  );
  assert.ok(ui.getByRole("table", { name: "Policy cover" }));
  assert.ok(ui.getByRole("row", { name: "Collision Included €20,000" }));
  assert.equal(value("Excluded main perils"), "Glass");
  assert.equal(value("Declined cover"), "Glass");
  assert.equal(value("Proof of value"), "Not required");

  store.game.teams[2].count = 1;
  store.game.queue = Array.from({ length: 11 }, (_, i) => ({
    ...c.claim,
    id: 100 + i,
  }));
  ui.rerender(createElement(Claims));
  const policy = ui
    .getByRole("heading", { name: "Review policy" })
    .closest("section")!;
  assert.ok(policy.querySelector("h3 + .metrics + label input[type=checkbox]"));
  const rows = () => ui.container.querySelectorAll(".claimsDesk tbody tr");
  assert.equal(rows().length, 5);
  click(/Next page/);
  assert.match(rows()[0].textContent!, /#105/);
  click(/Next page/);
  assert.equal(rows().length, 1);
  store.game.queue.pop();
  ui.rerender(createElement(Claims));
  assert.match(rows()[0].textContent!, /#105/);
  click(/Recent decisions/);
  click(/Queue \(/);
  assert.match(rows()[0].textContent!, /#100/);
});
