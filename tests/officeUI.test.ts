import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { standard } from "../src/engine/model";
import { republic } from "../src/engine/republic";
import { tick } from "../src/engine/tick";
import { setLanguage } from "../src/lib/i18n";
import { Screen } from "../src/lib/screens";

test("Country Actions confirms a purchase and an upgrade, and Investments opens the provincial report", async (t) => {
  const w = createChartWindow();
  t.after(() => {
    setLanguage("en");
    w.close();
  });
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Actions } = await import("../src/features/map/Actions");
  const { OfficeNetwork } =
    await import("../src/features/investments/OfficeNetwork");
  store.restart(42);
  store.dispatch({ kind: "office", city: 2 });
  store.changeSpeed(0);
  const g = store.game,
    site = republic(g.seed).sites[0];
  const view = (location = site, whole = false) =>
    createElement(Actions, {
      g,
      site: location,
      whole,
    });
  const ui = render(view());
  const click = (name: RegExp) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const cash = g.cash;
  assert.equal(
    ui.container.querySelectorAll(
      '[data-action="office"][aria-expanded="true"]',
    ).length,
    0,
  );
  click(/Regional office/);
  assert.equal(
    ui
      .getByRole("button", { name: /Build sales office/ })
      .hasAttribute("disabled"),
    true,
  );
  g.y.reserveChange = 136685;
  g.cash = 85000;
  ui.rerender(view());
  assert.ok(ui.getByText("Profit gap"));
  assert.ok(ui.getByText("€236,685"));
  assert.ok(ui.getByText("Cash shortfall"));
  assert.ok(ui.getByText("€15,000"));
  click(/About Profit gap/);
  assert.match(
    ui.getByRole("tooltip").textContent!,
    /Investment gains do not count/,
  );
  click(/About Profit gap/);
  assert.ok(ui.getByRole("progressbar", { name: /Construction funded/ }));
  g.y.reserveChange = 0;
  g.cash = cash;
  store.dispatch({ kind: "product", line: 0, value: standard(g.p, 0) });
  ui.rerender(view());
  assert.equal(ui.container.querySelector("details, summary"), null);
  assert.ok(ui.getByText("Payback"));
  assert.ok(ui.getByText("No handlers"));
  assert.ok(ui.getByRole("button", { name: /Extra claims handlers/ }));
  g.y.premium = 500000;
  ui.rerender(view());
  assert.ok(ui.getByText("Reached"));
  assert.equal(ui.queryByText("Cash shortfall"), null);
  click(/Build sales office/);
  assert.ok(ui.getByRole("button", { name: "Confirm €100,000" }));
  assert.equal(g.cash, cash);
  const town = republic(g.seed).sites.find(
    (s) => s.kind === "town" && s.area === 1,
  )!;
  for (const next of [view(town), view(town, true), view()]) {
    ui.rerender(next);
    assert.equal(
      ui
        .getByRole("button", { name: /Regional office/ })
        .getAttribute("aria-expanded"),
      "true",
    );
    assert.equal(ui.queryByRole("button", { name: /Confirm/ }), null);
    click(/Build sales office/);
  }
  click(/Cancel/);
  assert.equal(g.offices[0].opens, 0);
  click(/Build sales office/);
  click(/Confirm/);
  assert.equal(g.cash, cash - 100000);
  assert.equal(
    g.journal!.entries.filter((e) => e.label.includes("building")).length,
    1,
  );
  assert.ok(ui.getByRole("progressbar"));
  for (let i = 0; i < 60; i++) tick(g);
  setLanguage("nl");
  ui.rerender(view());
  assert.ok(ui.getByText("Terugverdientijd"));
  click(/Uitbouwen tot regiokantoor/);
  click(/Bevestigen/);
  assert.equal(g.offices[0].opens, 180);
  click(/Kantorennetwerk/);
  assert.equal(store.screen, Screen.Investments);
  ui.rerender(createElement(OfficeNetwork, { g }));
  const table = ui.getByRole("table", { name: "Provinciale resultaten" });
  assert.equal(table.closest("details"), null);
  assert.equal(table.querySelectorAll("tbody tr").length, 4);
  assert.ok(ui.getByText(/Verzekeringstechnisch resultaat tot nu toe/));
  assert.ok(ui.getAllByText(/Klaar voor de bouw/).length > 0);
  assert.equal(
    ui.getByRole("heading", { name: "Kantorennetwerk" }).querySelector("svg"),
    null,
  );
  assert.ok(ui.getByText(/Regiokantoor opent/));
  click(/^Aurel$/);
  assert.equal(store.screen, Screen.Country);
  assert.equal(store.officeFocus, 0);
});
