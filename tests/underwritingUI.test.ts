import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { create, standard, world } from "../src/engine/model";

test("underwriting updates rule choices, violations and quote urgency", async (t) => {
  const { window } = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost/",
  });
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  t.after(() => window.close());
  const { render, fireEvent, cleanup, within } =
    await import("@testing-library/react");
  t.after(cleanup);
  const { Underwriting } = await import("../src/features/underwriting/Underwriting");
  const { game } = await import("../src/stores/game");
  Object.assign(game, create(70));
  act(game, { kind: "office", city: 0 });
  game.day = 10;
  game.desk.pending.push({
    id: 1,
    agent: 0,
    day: 5,
    count: 1,
    premium: 300,
    terms: standard(game.p, game.agents[0].line),
    claims: 0,
    verified: false,
    renewal: false,
    decision: "Pending",
    reason: "Review",
  });
  const ui = render(createElement(Underwriting));
  Object.assign(game.p, {
    surcharge: 0.075, exclusion: 0.12, normalDays: 1, delayDays: 13,
    biasPrice: 1.24, denial: 0.19, mislabel: 0.08, reserveShare: 0.72,
    historyRate: 0.04, insiderGain: 0.17,
  });
  ui.rerender(createElement(Underwriting));
  assert.doesNotMatch(ui.getByText("Acceptance rules").closest("section")!.textContent!, /€25|2× fraud risk/);
  for (const [name, detail] of [
    ["About acceptance rules", /Decline.*priority.*7 days/],
    ["About Repeat claims", /20% increase/],
    ["About High object value", /15% increase/],
    ["About Regulator audits", /evidence/],
    ["About Discriminatory exclusions", /one violation/],
    ["About Customer treatment", /1 ethics point/],
    ["About Illegal practices", /2 ethics points/],
    ["About Cancel after a claim", /renewals/],
    ["About Loyalty surcharge", /7.5%/],
    ["About Bury exclusions", /12%/],
    ["About Delay payouts", /1 day to 13 days/],
    ["About Protected-trait pricing", /55.*24%/],
    ["About Refuse valid claims", /19%/],
    ["About Misleading sales", /evidence/],
    ["About Under-reserving", /72%/],
    ["About Insider trading", /tomorrow.*17%.*1%.*30%.*30 days/],
    ["About False fraud allegations", /8%/],
    ["About Missed payments", /25% premium shortfall.*€25/],
    ["About Confirmed fraud", /Identity verification.*doubled fraud risk/],
  ] as const) {
    const help = ui.getByRole("button", { name });
    fireEvent.click(help);
    assert.match(ui.getByRole("tooltip").textContent!, detail);
    fireEvent.click(help);
  }
  const group = within(ui.getByRole("radiogroup", { name: "Missed payments" }));
  for (const [value, name] of ["Accept", "Review", "Decline"].entries()) {
    const radio = group.getByRole("radio", { name });
    fireEvent.click(radio);
    assert.equal(game.rules.arrears || 0, value);
    assert.ok((radio as HTMLInputElement).checked);
  }
  const exclusions = ui.getByText("Discriminatory exclusions").closest("section")!;
  const practices = ui.getByText("Illegal practices").closest("section")!;
  const treatment = ui.getByText("Customer treatment").closest("section")!;
  function checkCards(...active: Element[]) {
    for (const card of [exclusions, practices, treatment]) {
      assert.ok(within(card).getByText(card === treatment ? "Unethical" : "Illegal"));
      assert.equal(card.classList.contains("uwActive"), active.includes(card));
    }
  }
  checkCards();
  const province = ui.getByLabelText(world.cities[0].label);
  fireEvent.click(province);
  const age = ui.getByLabelText("Minimum age");
  fireEvent.change(age, { target: { value: "25" } });
  checkCards(exclusions);
  assert.equal(game.rules.block0, 1);
  assert.equal(
    ui.getByText("Active violations").nextElementSibling?.textContent,
    "1",
  );
  fireEvent.click(province);
  checkCards(exclusions);
  fireEvent.change(age, { target: { value: "18" } });
  checkCards();
  const toggle = (name: string) => fireEvent.click(ui.getByRole("checkbox", { name }));
  toggle("Delay payouts");
  checkCards(treatment);
  toggle("Refuse valid claims");
  checkCards(treatment, practices);
  toggle("Delay payouts");
  toggle("Refuse valid claims");
  checkCards();
  assert.ok(ui.getByText("1 quote expires within two days"));
  assert.ok(ui.getByText("2 days left"));
  fireEvent.click(ui.getByText("Recent decisions"));
  assert.equal(ui.queryByText("2 days left"), null);
});
