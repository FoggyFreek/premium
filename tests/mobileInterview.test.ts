import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { assessment, lossDetail } from "../src/engine/assessment";
import { makeStory } from "../src/engine/interviewStory";
import { schedule } from "../src/engine/coverage";
import { defaults } from "../src/engine/model";

test("mobile case sheets keep questions, evidence and decisions separate across resize", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const media = Object.assign(new window.EventTarget(), { matches: true });
  Object.assign(window, { matchMedia: () => media });
  const { render, fireEvent, cleanup, act } =
    await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { InterviewModal } = await import("../src/features/claims/Interview");
  store.restart(211, { ...defaults, samples: 500, sigma: 0 });
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  g.day = 83;
  const a = g.agents.find((p) => p.line === 1)!;
  const terms =
    (g.contracts[a.id] =
    g.products[a.line] =
      schedule(g.p, a.line));
  const detail = lossDetail(g, a.id, 0, 10927);
  const claim = {
    agent: a.id,
    id: 8,
    line: a.line,
    day: g.day,
    area: a.area,
    amount: detail.amount,
    filed: detail.gross,
    peril: 0,
    fraud: "",
    score: 0,
    shop: 0,
    status: "Pending",
  };
  const file = assessment(g, claim, detail);
  g.interviews!.unshift(file);
  store.reviewInterview(claim.id);
  const ui = render(createElement(InterviewModal));
  const click = (name: RegExp) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const ask = () =>
    fireEvent.click(ui.container.querySelector(".caseSheet .caseQuestion")!);
  const swipe = (selector: string, dy: number, dx = 0) => {
    const target = ui.container.querySelector(selector)!;
    const start = { identifier: 1, clientX: 80, clientY: 400 };
    const end = { ...start, clientX: 80 + dx, clientY: 400 + dy };
    fireEvent.touchStart(target, { touches: [start] });
    fireEvent.touchMove(target, { touches: [end] });
    fireEvent.touchEnd(target, { touches: [], changedTouches: [end] });
  };
  const sheet = () => ui.container.querySelector(".caseSheet");
  const resize = (phone: boolean) =>
    act(() => {
      media.matches = phone;
      media.dispatchEvent(new window.Event("change"));
    });

  assert.ok(ui.getByRole("region", { name: "What will you check?" }));
  swipe(".sheetHeading", 15);
  swipe(".sheetHeading", 50, 90);
  assert.ok(sheet());
  const list = ui.container.querySelector(".sheetQuestions")!;
  list.scrollTop = 90;
  swipe(".caseQuestion", 120);
  assert.ok(sheet());
  list.scrollTop = 0;
  swipe(".caseQuestion", 80);
  assert.equal(sheet(), null);
  swipe(".caseBar .primary", -75);
  assert.ok(sheet());
  assert.deepEqual(file.asked, []);
  assert.equal(
    ui.container.querySelectorAll(".caseIntake .billRow").length,
    file.assessment!.lines.length,
  );
  click(/^Policy$/);
  assert.equal(ui.container.querySelector(".caseSheet"), null);
  assert.deepEqual(file.asked, []);
  click(/^Questions$/);
  ask();
  assert.equal(file.asked.length, 1);
  assert.ok(ui.getByRole("region", { name: "Collected evidence" }));
  click(/^Decide$/);
  const finding = () =>
    ui.getByLabelText("Incident finding") as HTMLSelectElement;
  fireEvent.change(finding(), { target: { value: "exclude" } });
  click(/^Back$/);
  resize(false);
  assert.equal(ui.container.querySelector(".caseBar"), null);
  assert.equal(finding().value, "exclude");
  resize(true);
  click(/^Decide$/);
  assert.equal(finding().value, "exclude");
  assert.equal(file.assessment?.signed, undefined);
  click(/^Sign decision/);
  assert.ok(file.assessment?.signed);
  assert.equal(ui.queryByRole("dialog"), null);
  act(() => store.reviewInterview(claim.id));
  assert.ok(ui.getByText("Under review").closest(".mobileCaseHead"));
  assert.ok(ui.getByRole("button", { name: "Policy" }));
  assert.ok(ui.getByText("Settlement sheet"));
  assert.equal(finding().disabled, true);
  assert.equal(
    ui.container.querySelector(
      ".caseBar, .caseSheet, .caseTurns, .caseDecision",
    ),
    null,
  );
  click(/^Close file$/);

  const q = { ...claim, id: 9, fraud: "Staged" };
  const interview = {
    claim: q,
    terms,
    loss: detail.gross,
    town: file.town,
    joined: a.joined,
    renewed: a.renewed,
    segment: a.segment,
    ...makeStory([], q, () => 0.8, false),
    asked: [] as string[],
    screened: true,
    reviewDay: g.day + 18,
    appeal: true,
  };
  act(() => {
    g.interviews![0] = interview;
    store.reviewInterview(q.id);
  });
  assert.ok(ui.getByRole("region", { name: "What will you ask?" }));
  ask();
  assert.ok(ui.container.querySelector(".caseSheet .follow"));
  swipe(".sheetHeading", 90);
  assert.equal(sheet(), null);
  swipe(".caseBar", -85);
  assert.ok(ui.container.querySelector(".caseSheet .follow"));
  assert.equal(interview.asked.length, 1);
  ask();
  ask();
  assert.equal(ui.container.querySelector(".caseSheet"), null);
  swipe(".caseBar", -90);
  assert.equal(sheet(), null);
  assert.equal(interview.asked.length, 3);
  click(/^Extra turn/);
  ask();
  assert.equal(interview.asked.length, 4);
  click(/^Decide$/);
  click(/^Reject$/);
  assert.ok(
    (ui.getByRole("button", { name: "Send refusal" }) as HTMLButtonElement)
      .disabled,
  );
  click(/^Back$/);
  click(/^Grant/);
  click(/^Confirm grant$/);
  assert.equal(g.interviews![0].claim.paid, q.amount);
  assert.equal(ui.queryByRole("dialog"), null);
});
