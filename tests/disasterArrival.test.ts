import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { hazardImpact, impactHistory } from "../src/engine/impact";
import { Screen } from "../src/lib/screens";
import { createChartWindow } from "./chartWindow";

test("Claims reveals each newly earned disaster card once", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { Sidebar } = await import("../src/app/Sidebar");
  const hazards = game.impact.current.hazards;
  hazards[1] = { ...hazardImpact("Storm Atlas"), claims: 1 };
  const sidebar = () => createElement(Sidebar, { actionSlot: null });
  const ui = render(sidebar());
  const claims = ui.container.querySelector(
    `[data-screen="${Screen.Claims}"]`,
  )!;
  const pop = () => claims.parentElement!.querySelector(".disasterPop");
  assert.equal(pop(), null);

  hazards[2] = hazardImpact("Storm Iris");
  hazards[1].settled++;
  ui.rerender(sidebar());
  assert.equal(pop(), null);

  hazards[2].claims++;
  hazards[-1] = { ...hazardImpact("Theft wave"), prevented: 125 };
  ui.rerender(sidebar());
  const first = pop()!;
  assert.match(first.textContent!, /Storm Iris.*1 open/);
  hazards[2].claims++;
  ui.rerender(sidebar());
  assert.equal(pop(), first);
  fireEvent.animationEnd(first);
  assert.match(pop()!.textContent!, /Theft wave.*saved/);
  fireEvent.animationEnd(pop()!);
  assert.equal(pop(), null);

  hazards[2].settled++;
  ui.rerender(sidebar());
  assert.equal(pop(), null);
  game.impact = impactHistory(0, game.rep);
  game.impact.current.hazards[3] = { ...hazardImpact("Epidemic"), claims: 3 };
  ui.rerender(sidebar());
  assert.equal(pop(), null);
});
