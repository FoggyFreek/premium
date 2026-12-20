import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { ictTeam } from "../src/engine/systems";
import { tick } from "../src/engine/tick";

test("tree cards preview benefits and add projects to the editable backlog", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  let clock!: () => void;
  window.setInterval = (cb: () => void) => {
    clock = cb;
    return 1;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Research } = await import("../src/features/research/Research");
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  // Cross a quarter on an empty backlog with no other clock blockers.
  store.game.day = 92;
  store.game.marketNews.headlines = [];
  store.changeSpeed(4);
  for (let i = 0; i < 2; i++) {
    now += 412;
    clock();
  }
  assert.equal(store.game.day, 94);
  store.dispatch({ kind: "staff", team: ictTeam, delta: 3 });
  store.dispatch({ kind: "backlog", projects: ["rules", "databank", "mfa"] });
  const g = store.game,
    cash = g.cash;
  const ui = render(createElement(Research));
  function drag(from: number, to: number) {
    const rows = ui.getAllByRole("listitem").filter((row) => row.draggable);
    const dataTransfer = { setData() {} };
    fireEvent.dragStart(rows[from], { dataTransfer });
    fireEvent.dragOver(rows[to], { dataTransfer });
    fireEvent.drop(rows[to], { dataTransfer });
    fireEvent.dragEnd(rows[from], { dataTransfer });
  }
  drag(1, 0);
  assert.deepEqual(g.rd.backlog, ["rules", "databank", "mfa"]);
  drag(2, 0);
  assert.deepEqual(g.rd.backlog, ["mfa", "rules", "databank"]);
  fireEvent.click(ui.getByLabelText("Move Security baseline down"));
  assert.deepEqual(g.rd.backlog, ["rules", "mfa", "databank"]);
  assert.ok(!ui.queryByLabelText("Replace Security baseline"));
  fireEvent.click(ui.getByLabelText("Remove Security baseline"));
  fireEvent.click(
    ui.getByLabelText("Add maintenance sprint · Policy administration"),
  );
  assert.deepEqual(g.rd.backlog, ["rules", "databank", "refactor0"]);
  fireEvent.click(ui.getByLabelText("Remove Policy administration sprint"));
  assert.deepEqual(g.rd.backlog, ["rules", "databank"]);
  const card = ui.getByRole("group", { name: "Instant settlement (STP)" });
  assert.match(card.textContent!, /[\d.]+ wk/);
  assert.match(card.textContent!, /Needs 2/);
  fireEvent.mouseEnter(card);
  assert.match(ui.getByRole("tooltip").textContent!, /paid the same day/);
  assert.match(
    ui.getByRole("tooltip").textContent!,
    /Automatic coverage check, Sanctions screening/,
  );
  assert.doesNotMatch(ui.getByRole("tooltip").textContent!, /Annual upkeep/);
  assert.ok(ui.container.querySelector("path.incoming"));
  fireEvent.click(ui.getByRole("button", { name: /^Instant settlement/ }));
  assert.match(ui.getByRole("tooltip").textContent!, /Annual upkeep/);
  fireEvent.mouseLeave(card);
  assert.ok(!ui.queryByRole("tooltip"));
  assert.ok(!ui.container.querySelector("path.incoming"));
  const target = "Add to backlog · Instant settlement (STP)";
  assert.ok(!ui.queryByLabelText(target));
  assert.ok(!ui.queryByLabelText("Add to backlog · Digital claims intake"));
  fireEvent.click(ui.getByLabelText("Add to backlog · Ticket system"));
  assert.deepEqual(g.rd.backlog, ["rules", "databank", "tickets"]);
  assert.ok(!ui.queryByLabelText(target));
  fireEvent.click(ui.getByLabelText("Add to backlog · Digital claims intake"));
  assert.ok(!ui.queryByLabelText(target));
  fireEvent.click(
    ui.getByLabelText("Add to backlog · Automatic coverage check"),
  );
  assert.ok(!ui.queryByLabelText(target));
  assert.match(card.textContent!, /Needs 1/);
  fireEvent.click(ui.getByLabelText("Add to backlog · Sanctions screening"));
  const add = ui.getByLabelText(target);
  assert.ok(card.contains(add));
  fireEvent.focus(add);
  assert.ok(ui.getByRole("tooltip"));
  assert.ok(ui.container.querySelector("path.incoming"));
  fireEvent.keyDown(document, { key: "Escape" });
  assert.ok(!ui.queryByRole("tooltip"));
  fireEvent.click(add);
  assert.match(card.textContent!, /Queued · #7/);
  assert.equal(card.contains(add), false);
  assert.deepEqual(g.rd.backlog, [
    "rules",
    "databank",
    "tickets",
    "claimsapp",
    "coverage",
    "sanctions",
    "instant",
  ]);
  assert.equal(g.cash, cash);
  assert.deepEqual(
    JSON.parse(store.telemetry())
      .logs.filter((e: { kind: string }) => e.kind === "decision")
      .at(-1).action.projects,
    g.rd.backlog,
  );
  tick(g);
  ui.rerender(createElement(Research));
  assert.ok(ui.getByRole("progressbar", { name: "Development progress" }));
  assert.equal(g.rd.active?.id, "rules");
  assert.equal(g.y.items.projects, 50000);
  assert.equal(ui.queryByLabelText("Remove Fraud rules engine"), null);
  assert.ok(!ui.queryByLabelText("Add to backlog · Fraud rules engine"));
  fireEvent.click(ui.getByLabelText("Remove Instant settlement (STP)"));
  fireEvent.click(ui.getByLabelText("Remove Sanctions screening"));
  fireEvent.click(ui.getByLabelText("Remove Automatic coverage check"));
  fireEvent.click(ui.getByLabelText("Remove Fraud databank"));
  fireEvent.click(ui.getByLabelText("Remove Digital claims intake"));
  assert.match(card.textContent!, /Needs 2/);
  // The active Fraud rules engine still counts as a prerequisite.
  assert.ok(ui.getByLabelText("Add to backlog · Fraud databank"));
  assert.ok(!ui.queryByLabelText(target));
  const capacity = ui.getByRole("slider", { name: "Sprint capacity" });
  fireEvent.change(capacity, { target: { value: "150" } });
  assert.equal(g.rd.sprintCapacity, 150);
  assert.match(ui.getByText("Sprint load").textContent!, /\d{3}%/);
  fireEvent.click(ui.getByRole("button", { name: "About sprint load" }));
  assert.match(ui.getByRole("tooltip").textContent!, /resign/);
  fireEvent.click(ui.getByRole("button", { name: "About sprint load" }));
  fireEvent.click(ui.getByRole("button", { name: /^Safe \d+%$/ }));
  assert.ok(g.rd.sprintCapacity < 100);
  assert.equal(
    capacity.getAttribute("aria-valuetext"),
    g.rd.sprintCapacity + "%",
  );
  assert.deepEqual(JSON.parse(store.telemetry()).logs.at(-2).action, {
    kind: "sprintCapacity",
    value: g.rd.sprintCapacity,
  });
});
