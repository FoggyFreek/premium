import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { create, world } from "../src/engine/model";

test("the pricing screen compares markets and unlocks the outlook with an analyst", async (t) => {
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
  const { MarketCycle } = await import("../src/features/products/MarketCycle");
  const { game } = await import("../src/stores/game");
  const { setLanguage } = await import("../src/lib/i18n");
  t.after(() => setLanguage("en"));
  setLanguage("en");
  Object.assign(game, create(42));
  act(game, { kind: "office", city: 2 });
  const before = JSON.stringify(game);
  let picked = -1;
  const panel = createElement(MarketCycle, {
    line: 0,
    pick: (line: number) => (picked = line),
  });
  const ui = render(panel);
  const products = within(
    ui.getByRole("group", { name: "Compare product markets" }),
  ).getAllByRole("button");
  assert.equal(products.length, world.lines.length);
  assert.equal(products[0].getAttribute("aria-pressed"), "true");
  fireEvent.click(products[7]);
  assert.equal(picked, 7);
  assert.ok(ui.getByRole("img", { name: /Benchmark rate over three years/ }));
  assert.ok(ui.getByText("Hire an analyst for a 12-month outlook."));
  assert.equal(JSON.stringify(game), before);
  ui.unmount();

  Object.assign(game.teams[3], { count: 1, skill: 3, sick: 0, load: 0 });
  setLanguage("nl");
  const dutch = render(panel);
  assert.ok(dutch.getByText("Marktcyclus"));
  assert.match(dutch.container.textContent!, /Verwachting analisten/);
  assert.doesNotMatch(dutch.container.textContent!, /Neem een analist aan/);
});
