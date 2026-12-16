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
  const group = within(ui.getByRole("radiogroup", { name: "Missed payments" }));
  for (const [value, name] of ["Accept", "Review", "Decline"].entries()) {
    const radio = group.getByRole("radio", { name });
    fireEvent.click(radio);
    assert.equal(game.rules.arrears || 0, value);
    assert.ok((radio as HTMLInputElement).checked);
  }
  fireEvent.click(ui.getByLabelText(world.cities[0].label));
  assert.equal(game.rules.block0, 1);
  assert.equal(
    ui.getByText("Active violations").nextElementSibling?.textContent,
    "1",
  );
  assert.ok(ui.getByText("1 quote expires within two days"));
  assert.ok(ui.getByText("2 days left"));
  fireEvent.click(ui.getByText("Recent decisions"));
  assert.equal(ui.queryByText("2 days left"), null);
});
