import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { republic } from "../src/engine/republic";

test("Regional office follows the selection and closing the selection clears the panel", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Actions } = await import("../src/features/map/Actions");
  const g = store.game;
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  const view = (selected?: number, background = false) =>
    createElement(Actions, {
      g,
      site:
        selected === undefined ? undefined : republic(g.seed).sites[selected],
      whole: true,
      background,
    });
  const ui = render(view());
  const button = ui.getByRole("button", {
    name: "Regional office",
  }) as HTMLButtonElement;
  const panel = () =>
    ui.queryByRole("complementary", { name: "Regional office" });
  assert.ok(button.disabled);
  ui.rerender(view(1));
  assert.deepEqual(ui.getAllByRole("button"), [button]);
  fireEvent.click(button);
  assert.match(panel()!.textContent!, /Brennick/);
  ui.rerender(view(2));
  assert.match(panel()!.textContent!, /Highfold/);
  fireEvent.click(button);
  assert.equal(panel(), null);
  fireEvent.click(button);
  ui.rerender(view());
  assert.equal(panel(), null);
  ui.rerender(view(1));
  assert.equal(button.getAttribute("aria-expanded"), "false");
  assert.equal(panel(), null);
  ui.rerender(view(1, true));
  assert.ok(button.disabled);
});
