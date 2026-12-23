import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act, complain } from "../src/engine/actions";
import { create, defaults, standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { paperDue } from "../src/engine/marketNews";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { Screen } from "../src/lib/screens";
import { setLanguage } from "../src/lib/i18n";

test("monthly complaints separate service and misconduct without changing the total", () => {
  const g = create(42, { ...defaults, samples: 1000 });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "product", line: 7, value: standard(g.p, 7) });
  act(g, { kind: "rule", key: "loyal", value: 1 });
  for (let i = 0; i < 365; i++) tick(g);
  const stats = g.audit.complaintStats!;
  assert.ok(stats.counts.service > 0);
  assert.ok(stats.counts.conduct > 0);
  assert.equal(stats.unstaffed, stats.counts.service);
  assert.equal(
    Object.values(stats.counts).reduce((a, b) => a + b, 0),
    g.complaints,
  );
});

test("only unstaffed service complaints trigger a single paper after ten", async (t) => {
  const window = createChartWindow();
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  t.after(() => {
    setLanguage("en");
    window.close();
  });
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const { Underwriting } =
    await import("../src/features/underwriting/Underwriting");
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  const g = store.game;
  g.day = 45;
  g.complaints = 3;
  for (const source of ["claims", "cyber", "partners", "conduct"] as const)
    complain(g, source);
  store.dispatch({ kind: "staff", team: 4, delta: 1 });
  complain(g, "service");
  store.dispatch({ kind: "staff", team: 4, delta: -1 });
  for (let i = 0; i < 10; i++) complain(g, "service");
  assert.equal(paperDue(g), false);
  complain(g, "service");
  assert.equal(store.newsDue(g), true);
  const saved = deserializeGame(serializeGame(g));
  assert.equal(store.paperContent(saved).serviceComplaints, 11);
  assert.deepEqual(saved.audit.complaintStats?.counts, {
    service: 12,
    claims: 1,
    cyber: 1,
    partners: 1,
    conduct: 1,
  });
  setLanguage("nl");
  store.changeSpeed(4);
  const paper = render(createElement(DailyPaper));
  paper.getByText(/11 klachten/);
  paper.getByRole("button", { name: "Klachten bekijken" });
  setLanguage("en");
  paper.rerender(createElement(DailyPaper));
  paper.getByText(/11 complaints/);
  fireEvent.click(paper.getByRole("button", { name: "Review staffing" }));
  assert.equal(store.screen, Screen.Workforce);
  assert.equal(store.speed, 0);
  assert.equal(store.newsDue(g), false);
  paper.unmount();

  Object.assign(g, saved);
  store.changeSpeed(4);
  const review = render(createElement(DailyPaper));
  fireEvent.click(review.getByRole("button", { name: "Review complaints" }));
  assert.equal(store.screen, Screen.Underwriting);
  assert.equal(store.underwritingView, "Compliance");
  assert.equal(store.speed, 0);
  assert.equal(store.newsDue(g), false);
  review.unmount();
  g.day++;
  complain(g, "service");
  assert.equal(paperDue(g), false);
  const ui = render(createElement(Underwriting));
  ui.getByRole("button", { name: "Compliance", pressed: true });
  const summary = ui.getByRole("region", { name: "Compliance" });
  const stats = ui.getByRole("region", { name: "Complaints by cause" });
  const history = ui.getByRole("region", { name: "Audit history" });
  assert.equal(summary.nextElementSibling, stats.parentElement);
  assert.equal(stats.nextElementSibling, history);
  assert.match(history.textContent!, /No audits yet/);
  assert.deepEqual(
    [...stats.querySelectorAll("dd b")].map((d) => d.textContent),
    ["13", "3", "1", "1", "1", "1"],
  );
  assert.equal(stats.querySelector("dt")!.textContent, "Customer service");
  assert.match(stats.querySelector("dd")!.textContent!, /65\.0%/);
  setLanguage("nl");
  ui.rerender(createElement(Underwriting));
  assert.match(
    ui.getByLabelText("Klachten per oorzaak").textContent!,
    /Klantenservice13/,
  );
});
