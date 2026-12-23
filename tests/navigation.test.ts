import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { startCompany } from "../src/engine/campaign";
import { saveKey, serializeGame } from "../src/stores/save";

test("management panels restore the saved tab and retain their telemetry IDs", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const media = Object.assign(new window.EventTarget(), { matches: false });
  Object.defineProperty(window, "matchMedia", { value: () => media });
  // The atlas creates province outlines on import. The map itself stays closed.
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const company = startCompany({ mode: "sandbox", name: "Test", years: 5 }, 70, "nav");
  act(company, { kind: "office", city: 0 });
  window.localStorage.setItem(saveKey, serializeGame(company));
  window.sessionStorage.setItem("premium:panel", "10");
  const {
    render,
    fireEvent,
    cleanup,
    act: updateUI,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const { App } = await import("../src/app/App");
  const { telemetry, reviewProduct, reviewClaims } = await import("../src/stores/game");
  const ui = render(createElement(App));
  const heading = () => ui.getByRole("heading", { level: 1 }).textContent;
  assert.equal(heading(), "Campaigns");
  const buttons = ui.getByRole("navigation").querySelectorAll("button");
  const labels = [
    "Country",
    "Products & pricing",
    "Underwriting & compliance",
    "Claims & fraud",
    "Workforce",
    "Investments",
    "Partners & offers",
    "Data room",
    "Research & development",
    "Reinsurance",
    "Campaigns",
  ];
  const order = [0, 1, 6, 10, 2, 3, 9, 5, 4, 8, 7];
  assert.deepEqual(
    Array.from(buttons, (b) => b.getAttribute("aria-label")),
    order.map((id) => labels[id]),
  );
  for (let id = 1; id < labels.length; id++) {
    const button = buttons[order.indexOf(id)];
    fireEvent.click(button);
    assert.equal(button.getAttribute("aria-current"), "page");
    assert.equal(heading(), labels[id]);
    assert.equal(window.sessionStorage.getItem("premium:panel"), String(id));
    assert.equal(JSON.parse(telemetry()).screen, id);
    if (id === 2) {
      const tab = ui.getByRole("button", { name: "Underwriter" });
      assert.equal(tab.getAttribute("aria-pressed"), "true");
      fireEvent.click(ui.getByRole("button", { name: "Compliance" }));
      assert.ok(ui.getByLabelText("Complaints by cause"));
      assert.equal(JSON.parse(telemetry()).screen, id);
    }
  }

  fireEvent.click(buttons[order.indexOf(2)]);
  assert.ok(ui.getByText("Acceptance rules"));
  assert.equal(ui.queryByLabelText("Complaints by cause"), null);
  updateUI(() => reviewProduct(2));
  assert.equal(heading(), "Products & pricing");
  assert.equal(ui.container.querySelectorAll(".box.list button")[2].getAttribute("aria-pressed"), "true");
  const metric = () => (ui.getByLabelText("Metric") as HTMLSelectElement).value;
  for (const area of [0, -1]) {
    updateUI(() => reviewClaims(2, area));
    assert.equal(heading(), "Data room");
    assert.equal(metric(), "frequency");
    assert.ok(ui.getByRole("button", { name: /^Product, Bike/ }));
    assert.ok(ui.getByRole("button", { name: area === 0 ? /^Province, Aurel/ : "Province, All" }));
    fireEvent.click(buttons[order.indexOf(10)]);
  }
  fireEvent.click(buttons[order.indexOf(7)]);
  assert.ok(ui.getByRole("button", { name: "Product, All" }));
  assert.equal(metric(), "earned");
  fireEvent.click(buttons[order.indexOf(10)]);

  // jsdom has no viewport or native modal implementation.
  const resize = (compact: boolean) =>
    updateUI(() => {
      media.matches = compact;
      media.dispatchEvent(new window.Event("change"));
    });
  resize(true);
  const dock = ui.getByRole("navigation", { name: "Quick access" });
  assert.equal(dock.querySelectorAll("button").length, 5);
  const menu = ui.container.querySelector("dialog")!;
  menu.showModal = () => {
    menu.open = true;
  };
  menu.close = () => {
    menu.open = false;
  };
  fireEvent.click(ui.getByRole("button", { name: "More" }));
  assert.equal(menu.open, true);
  const screens = menu.querySelectorAll("nav button");
  assert.deepEqual(
    Array.from(screens, (b) => b.getAttribute("aria-label")),
    order.map((id) => labels[id]),
  );
  assert.equal(menu.querySelectorAll(".sideEnd button").length, 5);
  assert.ok(menu.querySelector('[aria-label="Achievements"]'));
  fireEvent.click(screens[order.indexOf(8)]);
  assert.equal(menu.open, false);
  assert.equal(heading(), labels[8]);
  fireEvent.click(ui.getByRole("button", { name: labels[3] }));
  assert.equal(heading(), labels[3]);
  resize(false);
  assert.equal(ui.container.querySelector("dialog"), null);
  assert.equal(
    ui
      .getByRole("navigation")
      .querySelector('[aria-current="page"]')
      ?.getAttribute("aria-label"),
    labels[3],
  );
});
