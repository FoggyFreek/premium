import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { fileLoss } from "../src/engine/claims";
import { defaults, standard } from "../src/engine/model";
import { createChartWindow } from "./chartWindow";

test("manual queue decisions require a running clock", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  window.setInterval = () => 1;
  const store = await import("../src/stores/game");
  const { Claims } = await import("../src/features/claims/Claims");
  const { act, cleanup, fireEvent, render } =
    await import("@testing-library/react");
  t.after(cleanup);
  store.restart(42, { ...defaults, samples: 500, sigma: 0 });
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  for (const line of [0, 7]) {
    const agent = g.agents.find((a) => a.line === line)!;
    agent.count = 1;
    agent.owner = 0;
    g.contracts[agent.id] = standard(g.p, line);
    fileLoss(g, agent, 0, 1, 1, false);
  }
  store.changeSpeed(0);
  const ui = render(createElement(Claims));
  const buttons = () =>
    ui.container.querySelectorAll<HTMLButtonElement>("[data-choice]");
  const [pay, investigate, intake] = buttons();
  assert.equal(pay.textContent, "Pay");
  assert.equal(intake.textContent, "Approve intake");
  const { id } = g.queue[0];
  const before = structuredClone(g);
  for (const choice of ["Pay", "Investigate"])
    assert.equal(store.dispatch({ kind: "claim", id, choice }), false);
  assert.deepEqual(g, before);
  assert.ok([...buttons()].every((button) => button.disabled));
  fireEvent.click(ui.getByRole("button", { name: /Time paused/ }));
  assert.equal(
    ui.getByRole("tooltip").textContent,
    "Resume time to handle claims.",
  );

  act(() => store.changeSpeed(2));
  assert.ok([...buttons()].every((button) => !button.disabled));
  assert.equal(ui.queryByRole("tooltip"), null);
  act(() => store.reviewRequest(1));
  assert.equal(store.speed, 2);
  assert.ok(investigate.disabled);
  assert.equal(store.dispatch({ kind: "claim", id, choice: "Pay" }), false);
  act(() => store.reviewRequest(1));
  fireEvent.click(investigate);
  assert.equal(g.recent[0].id, id);
  assert.equal(g.queue.length, 1);
});
