import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { create } from "../src/engine/model";
import { daysLeft, ictTeam } from "../src/engine/systems";
import { tick } from "../src/engine/tick";

test("roadmap progress runs from commitment to quarter end and clears on delivery", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { Plan } = await import("../src/features/research/Plan");
  const g = create(42);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: ictTeam, delta: 2 });
  for (let i = 0; i < 10; i++) tick(g);
  const panel = () =>
    createElement(Plan, { g, ids: [], toggle() {}, pick() {} });
  const ui = render(panel());
  const progress = () => {
    ui.rerender(panel());
    return ui.queryByRole("progressbar", {
      name: "Roadmap progress",
    });
  };
  assert.equal(progress(), null);
  act(g, { kind: "roadmap", projects: ["mart"] });
  assert.equal(progress()?.style.left, "0%");
  assert.ok(progress()?.parentElement?.querySelector(".rdCapacity"));
  const duration = daysLeft(g);
  for (let i = 0; i < 20; i++) tick(g);
  assert.equal(progress()?.style.left, Math.round((100 * 20) / duration) + "%");
  while (g.day < 92) tick(g);
  assert.equal(progress()?.style.left, "100%");
  tick(g);
  assert.equal(progress(), null);
});
