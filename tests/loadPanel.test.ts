import test from "node:test";
import assert from "node:assert/strict";
import { createElement, type ComponentType } from "react";
import { createChartWindow } from "./chartWindow";
import { loadPanel } from "../src/app/loadPanel";

test("a failed panel can reopen and a late download never replaces another screen", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { act, render, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  let attempts = 0;
  let finish!: (component: ComponentType) => void;
  const download = new Promise<ComponentType>((resolve) => {
    finish = resolve;
  });
  const Panel = loadPanel(async () => {
    if (++attempts === 1) throw new Error("offline");
    return download;
  });
  const ui = render(createElement(Panel));
  assert.ok(await ui.findByRole("alert"));
  const map = createElement("main", null, "Map");
  ui.rerender(map);
  ui.rerender(createElement(Panel));
  assert.ok(ui.getByRole("status"));
  ui.rerender(map);
  await act(async () => {
    finish(() => createElement("section", null, "Content"));
  });
  assert.equal(ui.container.textContent, "Map");
  ui.rerender(createElement(Panel));
  assert.equal(ui.container.textContent, "Content");
  assert.equal(attempts, 2);
});
