import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { juristTeam } from "../src/engine/systems";
import { Screen } from "../src/lib/screens";

test("the first jurist can switch outsourced handling from the hiring dialog", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, cleanup, fireEvent, within } =
    await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { App } = await import("../src/app/App");
  store.restart(42);
  assert.equal(
    store.dispatch({ kind: "staff", team: juristTeam, delta: 1 }),
    false,
  );
  assert.equal(store.workforceAlertDue(), false);
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  store.go(Screen.Workforce);
  const ui = render(createElement(App));
  const hire = () => fireEvent.click(ui.getByTitle("Hire for Jurists"));
  const dismiss = () =>
    fireEvent.click(ui.getByTitle("Dismiss an employee from Jurists"));
  fireEvent.click(ui.getByTitle("Hire for Customer service"));
  assert.equal(store.workforceAlertDue(), false);
  hire();
  const dialog = within(ui.getByRole("dialog", { name: "Your first jurist" }));
  assert.equal(store.game.rules.legal ?? 0, 0);
  dialog.getByRole("button", { name: "In-house" });
  dialog.getByRole("button", { name: "Keep outsourcing" });
  fireEvent.click(dialog.getByRole("button", { name: "Hybrid" }));
  assert.equal(store.game.rules.legal, 1);
  assert.equal(store.workforceAlertDue(), false);

  fireEvent.click(ui.getByRole("button", { name: "Legal handling" }));
  fireEvent.click(ui.getByRole("button", { name: "Outsourced" }));
  fireEvent.click(ui.getByRole("button", { name: "Departments" }));
  hire();
  assert.equal(store.workforceAlertDue(), false);
  dismiss();
  dismiss();
  hire();
  assert.equal(store.workforceAlertDue(), false);
});
