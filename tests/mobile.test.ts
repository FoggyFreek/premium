import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { startCompany } from "../src/engine/campaign";
import { saveKey, serializeGame } from "../src/stores/save";

test("mobile controls preserve pricing drafts and selected reports through resize", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const media = Object.assign(new window.EventTarget(), { matches: true });
  Object.defineProperty(window, "matchMedia", { value: () => media });
  const game = startCompany(
    { mode: "sandbox", name: "Phone", years: 5 },
    70,
    "phone",
  );
  act(game, { kind: "office", city: 0 });
  window.localStorage.setItem(saveKey, serializeGame(game));

  const {
    render,
    fireEvent,
    cleanup,
    act: updateUI,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const { Products } = await import("../src/features/products/Products");
  const { DataRoom } = await import("../src/features/dataRoom/DataRoom");
  const store = await import("../src/stores/game");
  const resize = (phone: boolean) =>
    updateUI(() => {
      media.matches = phone;
      media.dispatchEvent(new window.Event("change"));
    });

  const ui = render(createElement(Products));
  const price = () =>
    ui.getByLabelText("Annual base premium") as HTMLInputElement;
  const draft = String(Number(price().value) + 10);
  fireEvent.change(price(), { target: { value: draft } });
  const forecast = ui.getByRole("button", { name: "Forecast & market share" });
  assert.equal(forecast.getAttribute("aria-expanded"), "false");
  fireEvent.click(forecast);
  assert.ok(ui.getByText("Expected policies"));
  resize(false);
  assert.equal(ui.container.querySelector(".priceAction"), null);
  assert.equal(price().value, draft);
  resize(true);
  assert.equal(price().value, draft);
  assert.equal(Boolean(store.game.products[0]), false);
  fireEvent.click(ui.getByRole("button", { name: "Launch product" }));
  assert.equal(store.game.products[0]?.base, Number(draft));
  ui.unmount();

  const reports = render(createElement(DataRoom));
  const filters = reports.getByRole("button", { name: /Data room filters/ });
  fireEvent.click(filters);
  assert.equal(filters.getAttribute("aria-expanded"), "true");
  const questions = () =>
    reports.getByRole("combobox", { name: "Reports" }) as HTMLSelectElement;
  fireEvent.change(questions(), { target: { value: "triangle" } });
  resize(false);
  assert.equal(
    reports
      .getByRole("button", { name: "How do claims develop?" })
      .getAttribute("aria-pressed"),
    "true",
  );
  resize(true);
  assert.equal(questions().value, "triangle");
});
