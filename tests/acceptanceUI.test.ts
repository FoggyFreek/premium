import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";

test("the acceptance desk explains the weekly threshold and lets players disable automatic conditions", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, act, cleanup, fireEvent } =
    await import("@testing-library/react");
  t.after(cleanup);
  const { Acceptance } =
    await import("../src/features/underwriting/Acceptance");
  const { dispatch, restart } = await import("../src/stores/game");
  const { setLanguage } = await import("../src/lib/i18n");
  restart(537);
  dispatch({ kind: "office", city: 0 });
  setLanguage("nl");
  const ui = render(createElement(Acceptance));
  assert.ok(ui.getByText(/Zonder acceptant/));
  assert.ok(ui.getByText(/hier ter goedkeuring/));
  setLanguage("en");
  ui.rerender(createElement(Acceptance));
  assert.ok(ui.getByText(/Without an underwriter/));
  assert.ok(ui.getByText(/appear here for approval/));
  act(() => {
    dispatch({ kind: "staff", team: 0, delta: 1 });
  });
  assert.equal(ui.queryByText(/Without an underwriter/), null);
  assert.ok(ui.getByText(/Set a rule to Review/));
  const toggle = ui.getByLabelText(
    "Apply matching conditions automatically",
  ) as HTMLInputElement;
  assert.ok(toggle.checked);
  fireEvent.click(toggle);
  assert.equal(toggle.checked, false);
  setLanguage("nl");
  ui.rerender(createElement(Acceptance));
  assert.ok(ui.getByLabelText("Passende voorwaarden automatisch toepassen"));
});
