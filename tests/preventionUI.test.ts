import { saveKey } from "../src/stores/save";
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create, standard } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";

test("campaign desk filters, previews, schedules, cancels and shows active and historical effects", async (t) => {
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
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { Prevention } = await import("../src/features/prevention/Prevention");
  const { game } = await import("../src/stores/game");
  Object.assign(game, create(70));
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 0, delta: 1 });
  act(game, { kind: "product", line: 2, value: standard(game.p, 2) });
  for (let d = 0; d < 150; d++) tick(game);
  const ui = render(createElement(Prevention));
  const click = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  assert.ok(ui.getByRole("button", { name: /Eyes on the Road/ }));
  click("History");
  assert.ok(ui.getByText("No past campaigns"));
  click("New campaign");
  fireEvent.change(ui.getByLabelText("Search campaigns"), {
    target: { value: "nonexistent" },
  });
  click("Clear filters");
  fireEvent.change(ui.getByLabelText("Search campaigns"), {
    target: { value: "Double Lock" },
  });
  click("Plan campaign");
  assert.ok(ui.getByText("Expected grants"));
  assert.ok(ui.getByRole("img", { name: /peaks after 8 weeks/ }));
  fireEvent.click(ui.getByRole("radio", { name: "12 weeks" }));
  assert.ok(ui.getByRole("img", { name: /peaks after 12 weeks/ }));
  fireEvent.click(ui.getByRole("radio", { name: "8 weeks" }));
  fireEvent.click(ui.getByRole("radio", { name: "Modest" }));
  assert.ok(ui.getByRole("radio", { name: "Modest", checked: true }));
  fireEvent.click(ui.getByRole("radio", { name: "Standard" }));
  fireEvent.change(ui.getByLabelText(/Subsidy limit/), {
    target: { value: "0" },
  });
  assert.ok(ui.getByText(/Increase the subsidy limit/));
  fireEvent.change(ui.getByLabelText(/Subsidy limit/), {
    target: { value: "200" },
  });
  fireEvent.change(ui.getByLabelText(/^Start/), { target: { value: "165" } });
  click("Schedule campaign");
  assert.equal(game.prevention[0].start, 165);
  click("Cancel campaign");
  click("Confirm cancellation");
  assert.equal(game.prevention[0].spent, 0);
  click("History");
  click("Plan follow-up");
  click("Launch campaign");
  for (let d = 0; d < 25; d++) tick(game);
  ui.rerender(createElement(Prevention));
  assert.ok(ui.getByText("Active"));
  assert.ok(game.prevention[1].grants <= 10);
  for (let d = 0; d < 40; d++) tick(game);
  ui.rerender(createElement(Prevention));
  assert.ok(ui.getByText(/Residual benefits · 1/));
  click("History");
  assert.ok(ui.getByText("Completed"));
  click("Recommendations");
  assert.ok(ui.getByText(/Hire an analyst/));
  click("New campaign");
  fireEvent.change(ui.getByLabelText("Search campaigns"), {
    target: { value: "Lock It or Lose It" },
  });
  click("Plan campaign");
  click("Launch campaign");
  for (let d = 0; d < 56; d++) tick(game);
  ui.rerender(createElement(Prevention));
  click("New campaign");
  click("Plan campaign");
  assert.ok(ui.getByText(/Audience fatigue · 25%/));
  fireEvent.click(ui.getByRole("button", { name: /Preview full reach/ }));
  assert.equal(ui.queryByText(/Audience fatigue/), null);
  click("Schedule campaign");
  assert.equal(game.prevention.at(-1)?.start, game.day + 365);
  assert.equal(game.prevention.at(-1)?.fatigue, 1);
  window.dispatchEvent(new window.Event("pagehide"));
  const restored = JSON.parse(window.localStorage.getItem(saveKey)!);
  assert.deepEqual(restored.prevention, game.prevention);

  click("Overview");
  const checkShortlist = (event: string, area: number, names: string[]) => {
    ui.rerender(createElement(Prevention));
    assert.deepEqual(
      ui.getAllByRole("heading").map((h) => h.textContent),
      ["Plan a prevention campaign"],
    );
    assert.ok(ui.getByText(new RegExp(event)));
    const cards = ui.container.querySelectorAll(".pvStarters strong");
    assert.equal(cards.length, names.length + 3);
    assert.ok(
      Array.from(cards).some((card) => card.textContent === "Eyes on the Road"),
    );
    for (const name of names) {
      const option = ui.getByRole("button", { name: new RegExp(name) });
      assert.ok(option.closest(".pvStarters"));
      fireEvent.click(option);
      assert.equal(
        (ui.getByLabelText("Geography") as HTMLSelectElement).value,
        String(area),
      );
      click("Overview");
    }
  };
  const startPeriod = (seed: number) => {
    Object.assign(game, create(seed));
    act(game, { kind: "office", city: 0 });
    tick(game);
  };
  startPeriod(1);
  checkShortlist("Vandalism wave", 2, ["Park Smart", "Park in the Light"]);
  for (let d = 0; d < 365; d++) tick(game);
  checkShortlist("Severe hail season", 2, ["Under Cover Before Hail"]);
  for (let d = 0; d < 365; d++) tick(game);
  checkShortlist("Safer streets programme", 2, []);
  startPeriod(16);
  checkShortlist("Deep freeze", 3, [
    "Protect What Matters",
    "Before the Thaw",
    "Share the Path",
  ]);
  startPeriod(59);
  assert.ok(
    game.newsArchive.some((item) =>
      item.headline.includes("Regional airline collapse"),
    ),
  );
  checkShortlist("Saltmere Coast · Regional airline collapse", 3, [
    "Keep Your Bags Close",
    "Departure Briefing",
    "Check Before Departure",
  ]);
  click("Catalogue");
  fireEvent.change(ui.getByLabelText("Search campaigns"), {
    target: { value: "travel disruptions" },
  });
  assert.ok(ui.getByText("Emergency Rebooking Desk"));
  assert.ok(ui.getByText("Check Before Departure"));
  assert.equal(ui.queryByText("Baggage Tracing Service"), null);
});
