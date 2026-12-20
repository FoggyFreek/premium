import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { create } from "../src/engine/model";
import { tick } from "../src/engine/tick";

test("the partner desk lets an insurer review and change future terms without a direct product", async (t) => {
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
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { Partners } = await import("../src/features/partners/Partners");
  const { game } = await import("../src/stores/game");
  Object.assign(game, create(23));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  tick(game);
  const ui = render(createElement(Partners));
  assert.equal(ui.queryByText("Effects on solvency"), null);
  assert.equal(ui.queryByText(/have your analysts grade these services/), null);
  assert.equal(ui.queryByText(/solvency minimum after purchase/), null);
  const services = ui.getByRole("tab", { name: "Services", selected: true });
  const commission = ui.getByRole("tab", { name: "Commission" });
  const records = ui.getByRole("tab", { name: "Track records" });
  const acceptance = () => ui.getByRole("checkbox", { name: /acceptance/ });
  fireEvent.click(acceptance());
  fireEvent.click(commission);
  assert.equal(ui.getAllByRole("tabpanel").length, 1);
  assert.match(
    ui.getByRole("tabpanel", { name: "Commission" }).textContent!,
    /Acceptance.*3\.0%/,
  );
  assert.ok(ui.getByText("13.0%"));
  fireEvent.keyDown(commission, { key: "ArrowRight" });
  assert.equal(document.activeElement, records);
  assert.ok(ui.getByRole("tabpanel", { name: "Track records" }));
  assert.ok(ui.getByRole("columnheader", { name: "Loss ratio" }));
  fireEvent.keyDown(records, { key: "Home" });
  assert.equal(document.activeElement, services);
  assert.ok((acceptance() as HTMLInputElement).checked);
  fireEvent.click(records);
  fireEvent.click(ui.getByRole("button", { name: /Buy portfolio/ }));
  assert.equal(game.offers[0].state, "signed");
  assert.deepEqual(game.offers[0].services, { accept: true, claims: false });
  assert.ok(ui.getByText(/Your book with LexAid/));
  for (let i = 0; i < 90; i++) tick(game);
  ui.rerender(createElement(Partners));
  fireEvent.click(ui.getByRole("button", { name: /LexAid/ }));
  fireEvent.click(ui.getByRole("button", { name: /Review performance/ }));
  assert.ok(game.offers[0].analysis);
  for (let i = 0; i < 130 && game.offers[0].analysis; i++) tick(game);
  ui.rerender(createElement(Partners));
  fireEvent.click(ui.getByRole("button", { name: /Restore margin/ }));
  assert.equal(game.offers[0].plan, "repair");
  assert.equal(ui.queryByRole("button", { name: /Grow the book/ }), null);
  fireEvent.click(ui.getByRole("tab", { name: "Track records" }));
  assert.ok(ui.getByText(/Review history/));
  assert.ok(game.products.every((p) => !p));
});
