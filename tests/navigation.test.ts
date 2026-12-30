import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { act } from "../src/engine/actions";
import { startCompany } from "../src/engine/campaign";
import { events } from "../src/engine/model";
import { saveKey, serializeGame } from "../src/stores/save";

test("management panels restore the saved tab and retain their telemetry IDs", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const media = Object.assign(new window.EventTarget(), { matches: false });
  Object.defineProperty(window, "matchMedia", { value: () => media });
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const company = startCompany(
    { mode: "sandbox", name: "Test", years: 5 },
    70,
    "nav",
  );
  act(company, { kind: "office", city: 0 });
  company.standing[0] = { choice: 0, uses: 3 };
  window.localStorage.setItem(saveKey, serializeGame(company));
  window.sessionStorage.setItem("premium:panel", "10");
  const {
    render,
    fireEvent,
    within,
    cleanup,
    act: updateUI,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const { App } = await import("../src/app/App");
  const {
    game,
    telemetry,
    reviewProduct,
    reviewClaims,
    reviewOffice,
    rule,
    dispatch,
  } = await import("../src/stores/game");
  const ui = render(createElement(App));
  const heading = () => ui.getByRole("heading", { level: 1 }).textContent;
  assert.equal(heading(), "Campaigns");
  const management = ui.getByRole("navigation", { name: "Management" });
  const [office, ...buttons] = Array.from(
    management.querySelectorAll<HTMLButtonElement>(".navDestination"),
  );
  assert.equal(office.getAttribute("aria-label"), "Regional office");
  assert.ok(office.disabled && office.querySelector("svg"));
  const labels = [
    "Country",
    "Products & pricing",
    "Underwriting & compliance",
    "Claims & fraud",
    "Workforce",
    "Investments",
    "Partners & offers",
    "Data room",
    "ICT & projects",
    "Reinsurance",
    "Campaigns",
  ];
  const order = [7, 1, 6, 10, 2, 3, 9, 4, 8, 5];
  const map = ui.container.querySelector(".atlas")!;
  const layer = () => ui.container.querySelector(".pageLayer");
  const resizePage = (name = "Maximize page") =>
    fireEvent.click(ui.getByRole("button", { name }));
  const closePage = () =>
    fireEvent.click(
      ui.getByRole("button", { name: "Close page and return to map" }),
    );
  assert.ok(map.closest("[inert]"));
  resizePage();
  assert.ok(layer()?.hasAttribute("data-maximized"));
  assert.deepEqual(
    Array.from(buttons, (b) => b.getAttribute("aria-label")),
    order.map((id) => labels[id]),
  );
  assert.deepEqual(
    Array.from(buttons)
      .filter((button) => button.hasAttribute("data-group-start"))
      .map((button) => button.getAttribute("aria-label")),
    ["Products & pricing", "Underwriting & compliance", "Workforce"],
  );
  for (let id = 1; id < labels.length; id++) {
    const button = buttons[order.indexOf(id)];
    fireEvent.click(button);
    assert.equal(ui.container.querySelector(".atlas"), map);
    assert.equal(ui.container.querySelectorAll(".page").length, 1);
    assert.equal(layer()?.hasAttribute("data-maximized"), false);
    assert.equal(button.getAttribute("aria-current"), "page");
    assert.equal(heading(), labels[id]);
    assert.equal(window.sessionStorage.getItem("premium:panel"), String(id));
    assert.equal(JSON.parse(telemetry()).screen, id);
    if (id === 1 || id === 7) {
      const title = ui.container.querySelector("#pageTitle");
      assert.equal(document.activeElement, title);
      assert.equal(
        ui.container.querySelector(".page [role=status]")?.textContent,
        "Loading…",
      );
      await updateUI(async () => {
        if (id === 1) await import("../src/features/products/Products");
        else await import("../src/features/dataRoom/DataRoom");
      });
      assert.ok(ui.getByLabelText(id === 1 ? "Product view" : "Metric"));
      assert.equal(document.activeElement, title);
      assert.equal(ui.container.querySelector(".atlas"), map);
    }
    if (id === 2) {
      const tab = ui.getByRole("button", { name: "Underwriter" });
      assert.equal(tab.getAttribute("aria-pressed"), "true");
      fireEvent.click(ui.getByRole("button", { name: "Compliance" }));
      const page = ui.container.querySelector(".page")!;
      page.scrollTop = 90;
      resizePage();
      resizePage("Restore page");
      assert.equal(ui.container.querySelector(".page"), page);
      assert.equal(page.scrollTop, 90);
      assert.ok(ui.getByLabelText("Complaints by cause"));
      assert.equal(JSON.parse(telemetry()).screen, id);
    }
  }

  resizePage();
  closePage();
  assert.equal(layer(), null);
  assert.equal(ui.container.querySelector(".atlas"), map);
  assert.equal(map.closest("[inert]"), null);
  assert.equal(window.sessionStorage.getItem("premium:panel"), "0");
  assert.equal(JSON.parse(telemetry()).screen, 0);
  assert.equal(document.activeElement, buttons[order.indexOf(10)]);
  assert.ok(office.disabled);
  fireEvent.click(ui.getByRole("button", { name: "Aurel" }));
  assert.ok(!office.disabled);
  fireEvent.click(office);
  assert.equal(office.getAttribute("aria-expanded"), "true");
  fireEvent.keyDown(ui.getByRole("button", { name: "Close action" }), {
    key: "Escape",
  });
  assert.equal(document.activeElement, office);
  assert.equal(office.getAttribute("aria-expanded"), "false");
  fireEvent.click(map.querySelector(".sitePanel .close:not(.minimizeStats)")!);
  assert.ok(office.disabled);
  fireEvent.click(ui.getByRole("button", { name: "Aurel" }));
  fireEvent.click(buttons[order.indexOf(1)]);
  assert.ok(office.disabled);
  fireEvent.keyDown(document.body, { key: "Escape" });
  assert.equal(layer(), null);
  assert.equal(
    map.querySelector(".sitePanel h2")?.textContent?.trim(),
    "Aurel",
  );
  fireEvent.click(buttons[order.indexOf(5)]);
  updateUI(() => reviewOffice(1));
  assert.equal(layer(), null);
  assert.equal(
    map.querySelector(".sitePanel h2")?.textContent?.trim(),
    "Brennick",
  );

  fireEvent.click(buttons[order.indexOf(2)]);
  assert.ok(ui.getByText("Acceptance rules"));
  assert.equal(ui.queryByLabelText("Complaints by cause"), null);
  updateUI(() => reviewProduct(2));
  assert.equal(heading(), "Products & pricing");
  assert.equal(
    ui.container
      .querySelectorAll(".box.list button")[2]
      .getAttribute("aria-pressed"),
    "true",
  );
  const metric = () => (ui.getByLabelText("Metric") as HTMLSelectElement).value;
  for (const area of [0, -1]) {
    updateUI(() => reviewClaims(2, area));
    assert.equal(heading(), "Data room");
    assert.equal(metric(), "frequency");
    assert.ok(ui.getByRole("button", { name: /^Product, Bike/ }));
    assert.ok(
      ui.getByRole("button", {
        name: area === 0 ? /^Province, Aurel/ : "Province, All",
      }),
    );
    fireEvent.click(buttons[order.indexOf(10)]);
  }
  fireEvent.click(buttons[order.indexOf(7)]);
  const product = ui.getByRole("button", { name: "Product, All" });
  fireEvent.click(product);
  assert.equal(product.getAttribute("aria-expanded"), "true");
  fireEvent.keyDown(product, { key: "Escape" });
  assert.equal(product.getAttribute("aria-expanded"), "false");
  assert.equal(heading(), "Data room");
  assert.equal(metric(), "earned");
  fireEvent.click(layer()!);
  assert.equal(layer(), null);
  fireEvent.click(buttons[order.indexOf(10)]);

  const header = within(ui.getByRole("banner"));
  for (const name of ["Company timeline", "Annual reports"]) {
    fireEvent.click(header.getByRole("button", { name }));
    assert.ok(ui.getByRole("dialog", { name }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    assert.equal(ui.queryByRole("dialog", { name }), null);
    assert.equal(heading(), "Campaigns");
  }
  fireEvent.click(header.getByRole("button", { name: "Game settings" }));
  const settings = within(ui.getByRole("dialog", { name: "Game settings" }));
  for (const name of [
    "Leaderboards",
    "Achievements",
    "Field guide",
    "Company history",
    "New company",
  ]) {
    assert.ok(settings.getByRole("button", { name }));
  }
  const details = settings.getByText("Game details").closest("details")!;
  assert.equal(details.open, false);
  fireEvent.click(settings.getByText("Game details"));
  assert.equal(details.open, true);
  assert.ok(settings.getByText(String(company.seed)));
  assert.ok(
    settings.getByRole("button", { name: "Export playtest telemetry" }),
  );
  fireEvent.click(settings.getByText("Game details"));
  fireEvent.click(settings.getByText("Routine decisions"));
  assert.ok(settings.getByText(events.cards[0].title));
  assert.ok(settings.getByText(/Repeated 3×/));
  fireEvent.click(settings.getByRole("button", { name: "Ask next time" }));
  assert.equal(settings.queryByText(events.cards[0].title), null);
  assert.deepEqual(game.standing, {});
  const { logs } = JSON.parse(telemetry());
  const decision = logs.findLast(
    (entry: { kind: string }) => entry.kind === "decision",
  );
  assert.deepEqual(decision.action, { kind: "forgetResponse", type: 0 });
  fireEvent.click(settings.getByRole("button", { name: "Close" }));

  // jsdom has no viewport.
  const resize = (compact: boolean) =>
    updateUI(() => {
      media.matches = compact;
      media.dispatchEvent(new window.Event("change"));
    });
  resize(true);
  assert.equal(ui.container.querySelector(".atlas"), null);
  assert.equal(ui.queryByRole("button", { name: "Maximize page" }), null);
  const dock = ui.getByRole("navigation", { name: "Quick access" });
  assert.equal(dock.querySelectorAll("button").length, 5);
  fireEvent.click(within(dock).getByRole("button", { name: "Country" }));
  assert.equal(
    dock.querySelector("button")?.getAttribute("aria-label"),
    "Regional office",
  );
  assert.ok(ui.container.querySelector(".atlas"));
  assert.equal(layer(), null);
  const menu = ui.container.querySelector("dialog")!;
  fireEvent.click(ui.getByRole("button", { name: "More" }));
  assert.equal(menu.open, true);
  const screens = menu.querySelectorAll<HTMLButtonElement>(".navDestination");
  const mobileOrder = [0, ...order];
  assert.deepEqual(
    Array.from(screens, (b) => b.getAttribute("aria-label")),
    mobileOrder.map((id) => labels[id]),
  );
  const underwriter = screens[mobileOrder.indexOf(2)];
  assert.equal(
    underwriter.getAttribute("aria-description"),
    "No underwriter on staff",
  );
  fireEvent.click(
    within(menu).getByRole("button", { name: /Mute alert.*No underwriter/ }),
  );
  assert.ok(menu.open);
  assert.equal(underwriter.querySelector(".navAlert"), null);
  assert.equal(menu.querySelectorAll("button").length, labels.length + 1);
  assert.ok(header.getByRole("button", { name: "Annual reports" }));
  fireEvent.click(screens[mobileOrder.indexOf(8)]);
  assert.equal(menu.open, false);
  assert.equal(heading(), labels[8]);
  fireEvent.click(ui.getByRole("button", { name: labels[3] }));
  assert.equal(heading(), labels[3]);
  resize(false);
  assert.equal(ui.container.querySelector("dialog"), null);
  assert.equal(
    ui
      .getByRole("navigation", { name: "Management" })
      .querySelector('[aria-current="page"]')
      ?.getAttribute("aria-label"),
    labels[3],
  );

  const investments = ui.getByRole("button", { name: labels[5] });
  const underwriting = ui.getByRole("button", { name: labels[2] });
  assert.equal(underwriting.querySelector(".navAlert"), null);
  updateUI(() => rule("inside", 1));
  assert.equal(
    underwriting.getAttribute("aria-description"),
    "Active compliance violations (1)",
  );
  const tab = investments.querySelector(".navAlert")!;
  assert.equal(tab.textContent, "!");
  assert.equal(
    investments.getAttribute("aria-description"),
    "Insider trading enabled",
  );
  fireEvent.click(tab);
  assert.equal(document.activeElement, investments);
  assert.equal(heading(), labels[3]);
  fireEvent.click(investments);
  assert.equal(heading(), labels[5]);
  assert.ok(investments.contains(tab));
  updateUI(() => rule("inside", 0));
  assert.equal(investments.querySelector(".navAlert"), null);
  assert.equal(investments.hasAttribute("aria-description"), false);
  assert.equal(underwriting.querySelector(".navAlert"), null);
  const workforce = ui.getByRole("button", { name: "Workforce" });
  const preview = () => management.querySelector("#workforcePreview");
  assert.equal(preview(), null);
  updateUI(() => {
    dispatch({ kind: "staff", team: 0, delta: 1 });
  });
  assert.equal(underwriting.querySelector(".navAlert"), null);
  assert.equal(workforce.getAttribute("aria-describedby"), preview()?.id);
  assert.equal(preview()?.querySelectorAll(".shareBar").length, 1);
  assert.match(preview()!.textContent, /Underwriting0\.0%/);
  assert.equal(workforce.querySelector(".navAlert"), null);
  assert.equal(workforce.querySelectorAll("svg").length, 1);
  updateUI(() => {
    dispatch({ kind: "staff", team: 0, delta: -1 });
  });
  assert.equal(preview(), null);
  assert.equal(
    underwriting.getAttribute("aria-description"),
    "No underwriter on staff",
  );
  fireEvent.click(
    ui.getByRole("button", { name: /Mute alert.*No underwriter/ }),
  );
  assert.equal(heading(), labels[5]);
  assert.equal(document.activeElement, underwriting);
  assert.equal(underwriting.querySelector(".navAlert"), null);

  game.teams[1].load = 1.25;
  updateUI(() => {
    dispatch({ kind: "staff", team: 1, delta: 1 });
    dispatch({ kind: "staff", team: 8, delta: 1 });
  });
  assert.match(preview()!.textContent, /Product & ICTMaintenance/);
  fireEvent.click(
    ui.getByRole("button", { name: /Mute alert.*High workload/ }),
  );
  assert.equal(workforce.querySelector(".navAlert"), null);
  assert.equal(preview()?.querySelector(".bad")?.textContent, "Claims125.0%");
});
