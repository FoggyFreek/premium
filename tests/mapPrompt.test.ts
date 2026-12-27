import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { tick } from "../src/engine/tick";
import { createChartWindow } from "./chartWindow";

test("signing a partner offer clears the first product prompt in Country", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, cleanup, act } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Country } = await import("../src/features/map/Country");
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  const g = store.game;
  tick(g);
  const id = g.offers.findIndex((offer) => offer.arrives <= g.day);
  const ui = render(createElement(Country));
  const prompt = () => ui.queryByText("Launch your first product");
  assert.ok(prompt());
  act(() => {
    store.dispatch({ kind: "accept", id });
  });
  assert.equal(g.offers[id].state, "signed");
  assert.equal(g.products.some(Boolean), false);
  assert.equal(prompt(), null);
});
