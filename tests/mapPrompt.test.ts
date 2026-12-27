import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { tick } from "../src/engine/tick";
import { createChartWindow } from "./chartWindow";

test("the first product prompt survives HQ statistics changes until a partner signs", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, cleanup, act, fireEvent } =
    await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Country } = await import("../src/features/map/Country");
  const ui = render(createElement(Country));
  const prompt = () => ui.queryByText("Launch your first product");
  fireEvent.click(ui.getByRole("button", { name: "Aurel" }));
  assert.equal(prompt(), null);
  fireEvent.click(ui.getByRole("button", { name: /^Open office/ }));
  store.changeSpeed(0);
  assert.ok(prompt());
  fireEvent.click(ui.getByRole("button", { name: "Collapse statistics" }));
  assert.ok(prompt());
  fireEvent.click(ui.getByRole("button", { name: "Statistics" }));
  fireEvent.click(ui.getByRole("button", { name: "Close" }));
  assert.ok(prompt());
  const g = store.game;
  tick(g);
  const id = g.offers.findIndex((offer) => offer.arrives <= g.day);
  act(() => {
    store.dispatch({ kind: "accept", id });
  });
  assert.equal(g.offers[id].state, "signed");
  assert.equal(g.products.some(Boolean), false);
  assert.equal(prompt(), null);
});
