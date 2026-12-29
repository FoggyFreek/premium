import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";

test("renewal screen schedules, clears, rolls forward and copies annual selections", async (t) => {
  const { window } = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost/",
  });
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  t.after(() => window.close());
  const { render, fireEvent, cleanup, within } =
    await import("@testing-library/react");
  t.after(cleanup);
  const { Reinsurance } =
    await import("../src/features/reinsurance/Reinsurance");
  const { game } = await import("../src/stores/game");
  Object.assign(game, create(70));
  act(game, { kind: "office", city: 1 });
  act(game, { kind: "staff", team: 0, delta: 1 });
  act(game, { kind: "staff", team: 1, delta: 4 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  const ui = render(createElement(Reinsurance));
  assert.ok(
    ui.getAllByRole("radio").every((x) => (x as HTMLInputElement).disabled),
  );
  for (let d = 0; d < 365; d++) tick(game);
  ui.rerender(createElement(Reinsurance));
  const xl = within(ui.getByRole("radiogroup", { name: "Event XL retention" }));
  fireEvent.click(xl.getByRole("radio", { name: /^6%/ }));
  fireEvent.click(ui.getByRole("radio", { name: /^95%/ }));
  const both = { xl: 6, stop: 95 };
  assert.deepEqual(game.reinsurance.next, both);
  tick(game);
  ui.rerender(createElement(Reinsurance));
  assert.ok(ui.getByText("2026 · Event XL + Stop-loss"));
  assert.ok(ui.getByRole("columnheader", { name: /Effects on solvency/ }));
  assert.equal(ui.getAllByText("-10%").length, 2);
  assert.ok(xl.getByText("2.52%"));
  assert.ok(ui.getByText("0.855%"));
  game.reinsurance.years[1].incurred.xl = 100;
  ui.rerender(createElement(Reinsurance));
  assert.ok(ui.getByText("+20%"));
  assert.ok(xl.getByText("3.36%"));
  assert.ok(ui.getByText("-10%"));
  fireEvent.click(ui.getByText("Use current terms"));
  assert.deepEqual(game.reinsurance.next, both);
  assert.ok(ui.getByText("0.4275%"));
  fireEvent.click(ui.getByText("Clear selection"));
  assert.deepEqual(game.reinsurance.next, { xl: 0, stop: 0 });
  assert.equal(game.reinsurance.years[1].xl, 6);
});
