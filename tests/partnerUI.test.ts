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
  fireEvent.click(ui.getByRole("button", { name: /Buy portfolio/ }));
  assert.equal(game.offers[0].state, "signed");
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
  assert.ok(ui.getByText(/Review history/));
  assert.ok(game.products.every((p) => !p));
});
