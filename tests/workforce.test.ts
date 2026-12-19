import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";

test("professional development explains training on hover or activation", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Workforce } = await import("../src/features/workforce/Workforce");
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  const ui = render(createElement(Workforce));
  const help = ui.getByRole("button", {
    name: "About Professional development",
  });
  assert.equal(ui.queryByRole("tooltip"), null);
  assert.ok(ui.getByRole("slider", { name: "Annual training per employee" }));
  assert.match(ui.container.textContent!, /€15,000/);
  const maintain = ui.getByRole("button", { name: /Maintain skill/ });
  fireEvent.click(maintain);
  assert.equal(store.game.rules.training, 15000);
  assert.equal(maintain.hasAttribute("disabled"), true);
  assert.match(ui.container.textContent!, /0\.00 \/ year/);
  fireEvent.pointerOver(help, { pointerType: "mouse" });
  const tip = ui.getByRole("tooltip");
  assert.equal(help.getAttribute("aria-describedby"), tip.id);
  assert.match(tip.textContent!, /1 point per year/);
  assert.match(tip.textContent!, /skill 5/);
  fireEvent.pointerOut(help, { pointerType: "mouse" });
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.click(help);
  assert.ok(ui.getByRole("tooltip"));
  fireEvent.keyDown(help, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
});
