import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { startCompany, rankedSeed } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { shorts } from "../src/engine/model";

test("investment orders preview Max, support cancellation, partial cover, exit and ranked review", async (t) => {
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
  const { MarketDesk } = await import("../src/features/investments/MarketDesk");
  const { game } = await import("../src/stores/game");
  Object.assign(
    game,
    startCompany(
      { mode: "ranked", years: 3, name: "Desk" },
      rankedSeed(3),
      "test",
    ),
  );
  act(game, { kind: "office", city: 2 });
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const ui = render(createElement(MarketDesk));
  const cards = within(
    ui.getByRole("group", { name: "Investment limits and fees" }),
  );
  for (const text of [
    "Equity exposure",
    "Bonds",
    "Trading fee",
    "0.4%",
    "each way",
  ])
    assert.ok(cards.getByText(text));
  const message = ui.getByText(
    "“I need 30 days before I can give you a forecast.”",
  );
  assert.ok(message.parentElement?.querySelector("svg"));
  for (const name of [/Investment team research/, /Trade with foresight/]) {
    const choice = ui.getByRole("button", { name });
    assert.equal(choice.closest("details"), null);
  }
  const buttons = (sector: string) =>
    within(ui.getByRole("group", { name: sector + " orders" }));
  const click = (label: string) =>
    fireEvent.click(buttons("Tech").getByRole("button", { name: label }));
  const checkOrders = (sector: string, enabled: string[]) => {
    const orders = buttons(sector).getAllByRole("button");
    assert.equal(orders.length, 5);
    assert.deepEqual(
      orders
        .filter((button) => !button.hasAttribute("disabled"))
        .map((button) => button.textContent),
      enabled,
    );
  };
  checkOrders("Bonds", ["Buy", "Max"]);
  checkOrders("Tech", ["Buy", "Max", "Short"]);
  click("Buy");
  checkOrders("Tech", ["Buy", "Max", "Sell", "Exit"]);
  click("Exit");
  click("Short");
  const dialog = ui.getByRole("dialog", { name: "Short Tech" });
  assert.equal(dialog.closest("table"), null);
  const preview = within(dialog);
  assert.ok(preview.getByText("€60,000"));
  assert.ok(preview.getByText("€400"));
  const slider = preview.getByRole("slider");
  assert.equal(slider.getAttribute("aria-valuetext"), "€125.00 (+25%)");
  fireEvent.change(slider, { target: { value: "10" } });
  assert.equal(slider.getAttribute("aria-valuetext"), "€110.00 (+10%)");
  assert.ok(preview.getByText("-€10,000"));
  assert.ok(preview.getByText("90 days"));
  fireEvent.click(ui.getByRole("button", { name: "Max", pressed: false }));
  assert.ok(preview.getByText(/Regulator watching/));
  assert.equal(preview.queryByText("€60,000"), null);
  fireEvent.click(ui.getByRole("button", { name: "Cancel" }));
  assert.equal(ui.queryByRole("dialog"), null);
  assert.equal(shorts(game), 0);
  click("Short");
  fireEvent.click(ui.getByRole("button", { name: "Max", pressed: false }));
  fireEvent.click(ui.getByRole("button", { name: /^Short €/ }));
  assert.ok(ui.getByText("Regulator watching"));
  assert.equal(cards.getAllByText("€0").length, 1);
  checkOrders("Tech", ["Manage", "Cover", "Exit"]);
  click("Manage");
  assert.ok(ui.getByText(/No room/));
  fireEvent.change(ui.getByRole("slider"), { target: { value: "15" } });
  fireEvent.click(ui.getByRole("button", { name: "Save stop" }));
  assert.equal(game.stocks[4].short?.stopPct, 15);
  const initial = shorts(game);
  click("Cover");
  assert.ok(Math.abs(shorts(game) - initial + 100000) < 0.001);
  click("Exit");
  assert.equal(shorts(game), 0);
  click("Short");
  fireEvent.change(ui.getByRole("slider"), { target: { value: "35" } });
  fireEvent.click(ui.getByRole("button", { name: "Short €100K" }));
  tick(game);
  ui.rerender(createElement(MarketDesk));
  checkOrders("Tech", ["Details"]);
  click("Details");
  assert.ok(ui.getByText(/Average entry/));
  assert.ok(ui.getByRole("slider").hasAttribute("disabled"));
  assert.equal(
    ui.getByRole("slider").getAttribute("aria-valuetext"),
    "€135.00 (+35%)",
  );
  assert.equal(ui.queryByRole("button", { name: /^Short €/ }), null);
  fireEvent(ui.getByRole("dialog"), new window.Event("cancel"));
  assert.equal(ui.queryByRole("dialog"), null);
  act(game, { kind: "staff", team: 7, delta: 1 });
  for (let i = 0; i < 29; i++) tick(game);
  ui.rerender(createElement(MarketDesk));
  assert.ok(ui.getByText(/I need 1 more day/));
  tick(game);
  ui.rerender(createElement(MarketDesk));
  assert.equal(ui.queryByText(/before I can give you a forecast/), null);
  assert.ok(ui.getByText("90-day outlook"));

  const foresight = ui.getByRole("button", { name: /Trade with foresight/ });
  fireEvent.click(foresight);
  const warning = within(
    ui.getByRole("alertdialog", { name: "Trade with foresight?" }),
  );
  assert.ok(warning.getByText(/immediately records a day/));
  assert.equal(game.audit.evidence.insider, 0);
  fireEvent.click(warning.getByText("Cancel"));
  assert.equal(ui.queryByRole("alertdialog"), null);
  assert.equal(game.audit.evidence.insider, 0);
  assert.equal(foresight.getAttribute("aria-pressed"), "false");
  fireEvent.click(foresight);
  fireEvent.click(warning.getByText("Enable foresight"));
  assert.equal(foresight.getAttribute("aria-pressed"), "true");
  fireEvent.click(foresight);
  assert.equal(ui.queryByRole("alertdialog"), null);
  fireEvent.click(ui.getByText(/Investment team research/));
  assert.equal(foresight.getAttribute("aria-pressed"), "false");
  assert.ok(ui.getByText(/Insider access on 1 day\./));
});
