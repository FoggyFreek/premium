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
import { pct } from "../src/lib/format";
import { fileLoss } from "../src/engine/claims";
import { act, resolveReview } from "../src/engine/actions";
import { serializeGame } from "../src/stores/save";

test("the interview pauses fast play, hides the finding, and links the Board response", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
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
  window.localStorage.setItem("premium:save:7", serializeGame(g));
  const {
    render,
    cleanup,
    fireEvent,
    act: update,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { InterviewNotice, InterviewDesk } =
    await import("../src/features/claims/Interview");
  store.changeSpeed(4);
  assert.equal(store.speed, 0);
  const ui = render(createElement(InterviewNotice));
  const click = (name: RegExp) =>
    fireEvent.click(ui.getByRole("button", { name }));
  click(/Review claim/);
  ui.rerender(createElement(InterviewDesk));
  const dossier = () => ui.getByRole("region", { name: "Claim dossier" });
  const judgement = () => ui.queryByRole("status", { name: "Decision review" });
  assert.equal(judgement(), null);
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
  assert.match(dossier().textContent!, /G-640/);
  assert.doesNotMatch(dossier().textContent!, /G-618|G-681|Station log/);
  assert.equal(dossier().querySelector("img"), null);
  click(/Evidence · 0/i);
  assert.match(dossier().textContent!, /no documents/i);
  click(/Claim form/i);
  assert.doesNotMatch(
    ui.container.textContent!,
    /Paid · Genuine loss|Valdoria Disputes Board|camera shows|Risk \d+|replacement frame is the one/i,
  );
  click(/Which frame did the workshop/);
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
  click(/Evidence · 1/i);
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
  assert.equal(judgement(), null);
  assert.match(ui.container.textContent!, /Review window open/);
  assert.doesNotMatch(ui.container.textContent!, /Genuine loss|Disputes Board/);
  const log = JSON.parse(store.telemetry());
  assert.equal(log.interviewVersion, 2);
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
    /Incorrect decision · Wrongful refusal/,
  );
  assert.match(ui.container.textContent!, /Valdoria Disputes Board/);
  assert.match(ui.container.textContent!, /Fine €3,150/);
  assert.match(ui.container.textContent!, /Net outflow €9,450.00/);
  assert.match(ui.container.textContent!, /replacement frame is the one/i);
  assert.match(ui.container.textContent!, /-8 percentage points/);
  click(/Close file/);
  assert.match(ui.container.textContent!, /Active claim decisions/);
  assert.equal(ui.queryByRole("article"), null);
  click(/Open file/);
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
    ui.rerender(createElement(InterviewDesk));
    for (const prompt of questions) click(prompt);
    click(/Grant €/);
    assert.equal(judgement(), null);
    click(/Confirm grant/);
    assert.match(
      judgement()!.textContent!,
      /Correct decision · Genuine claim paid/,
    );
    assert.ok(judgement()!.textContent!.includes(label));
    assert.match(
      ui.container.textContent!,
      label === "Well investigated"
        ? /\+2 percentage points/
        : /No renewal or fraud detection bonus/,
    );
    ui.rerender(createElement(InterviewNotice));
  }
});
