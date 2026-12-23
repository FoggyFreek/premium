import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { tick } from "../src/engine/tick";

test("an ICT team without projects shows as maintenance in Workforce and R&D", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { act, render, cleanup, fireEvent } =
    await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { ictTeam } = await import("../src/engine/systems");
  const { Workforce } = await import("../src/features/workforce/Workforce");
  const { Research } = await import("../src/features/research/Research");
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  const ui = render(
    createElement(
      "div",
      null,
      createElement(Workforce),
      createElement(Research),
    ),
  );
  const row = () =>
    ui.getByTitle("Hire for Product & ICT").closest("tr")!.textContent!;
  const chips = () =>
    [...ui.container.querySelectorAll(".rdHeading")]
      .filter((heading) => /Maintenance/.test(heading.textContent!))
      .map((heading) => heading.querySelector("h3")!.textContent);
  const heading = () => ui.container.querySelector(".rdNow h2")!;
  assert.match(row(), /Unstaffed/);
  assert.equal(heading().textContent, "Routine maintenance");
  assert.equal(heading().querySelector(".rdSpinner"), null);
  assert.deepEqual(chips(), []);
  fireEvent.click(ui.getByTitle("Hire for Product & ICT"));
  assert.match(row(), /Maintenance/);
  assert.deepEqual(chips(), ["Data warehouse"]);
  assert.equal(heading().textContent, "Routine maintenance · Data warehouse");
  assert.ok(heading().querySelector(".rdSpinner"));
  act(() => store.dispatch({ kind: "staff", team: ictTeam, delta: 3 }));
  act(() => store.dispatch({ kind: "backlog", projects: ["refactor0"] }));
  assert.doesNotMatch(row(), /Maintenance/);
  assert.equal(heading().textContent, "Policy administration sprint");
  assert.equal(heading().querySelector(".rdSpinner"), null);
  assert.deepEqual(chips(), []);
  // The chip follows the sprint once it starts, and stops while nobody works on it.
  act(() => {
    tick(store.game);
    store.dispatch({ kind: "sprintCapacity", value: 100 });
  });
  assert.equal(store.game.rd.active?.id, "refactor0");
  assert.deepEqual(chips(), ["Policy administration"]);
  store.game.teams[ictTeam].count = 0;
  act(() => store.dispatch({ kind: "sprintCapacity", value: 90 }));
  assert.deepEqual(chips(), []);
});
