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
    within,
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

  const switchTo = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  switchTo("Research");
  assert.equal(ui.queryByRole("button", { name: "Launch product" }), null);
  const lines = within(ui.getAllByRole("table")[0]);
  fireEvent.click(lines.getByRole("button", { name: "Travel" }));
  assert.ok(ui.getByRole("button", { name: "Price Travel" }));
  switchTo("Results");
  assert.ok(ui.getByRole("heading", { name: /Travel · Customer loyalty/ }));
  fireEvent.click(
    within(ui.getByRole("table")).getByRole("button", { name: "Car" }),
  );
  switchTo("Pricing");
  assert.equal(price().value, draft);
  assert.equal(forecast.getAttribute("aria-expanded"), "true");
  resize(false);
  assert.equal(ui.container.querySelector(".priceAction"), null);
  assert.equal(price().value, draft);
  resize(true);
  assert.equal(price().value, draft);
  assert.equal(Boolean(store.game.products[0]), false);
  fireEvent.click(ui.getByRole("button", { name: "Launch product" }));
  assert.equal(store.game.products[0]?.base, Number(draft));

  // Every comparison must project the same columns for headers, data and totals.
  // Use distinct figures to catch index shifts in the nested performance cells.
  Object.assign(store.game.lines[0], {
    policyDays: 365,
    earned: 1200,
    paid: 420,
    reserveChange: 30,
    claims: 4,
    claimed: 500,
    eligible: 10,
    renewals: 8,
  });
  for (const view of ["Results", "Research"]) {
    switchTo(view);
    const tables = () =>
      Array.from(
        ui.container.querySelectorAll<HTMLTableElement>(
          ".productBook table, .launchResearch table",
        ),
      );
    const values = (table: HTMLTableElement) =>
      Array.from(table.rows, (row) =>
        Array.from(row.cells, (cell) => cell.textContent),
      );
    resize(false);
    const full = tables().map(values);
    assert.equal(full.length, view === "Results" ? 1 : 3);
    resize(true);
    const selectors = ui.container.querySelectorAll<HTMLSelectElement>(
      ".compareMetric select",
    );
    assert.equal(selectors.length, full.length);
    selectors.forEach((select, index) => {
      const desktop = full[index];
      assert.equal(select.options.length, desktop[0].length - 2);
      for (const option of Array.from(select.options)) {
        fireEvent.change(select, { target: { value: option.value } });
        const col = Number(option.value);
        const rows = values(tables()[index]);
        assert.equal(rows.length, desktop.length);
        rows.forEach((cells, i) => {
          assert.equal(cells.length, 3);
          assert.deepEqual(cells.slice(0, 2), desktop[i].slice(0, 2));
          // National rates also repeat the exposure name on phones.
          assert.ok(cells[2]?.endsWith(desktop[i][col] ?? ""));
        });
      }
    });
  }
  fireEvent.click(
    within(ui.getAllByRole("table")[0]).getByRole("button", { name: "Travel" }),
  );
  switchTo("Price Travel");
  assert.ok(ui.getByRole("heading", { name: /Travel · New product/ }));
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
