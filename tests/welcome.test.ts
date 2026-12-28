import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { setLanguage } from "../src/lib/i18n";

test("each new campaign introduces Valdoria once, before choosing HQ", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  t.after(() => setLanguage("en"));
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, fireEvent, cleanup, within } =
    await import("@testing-library/react");
  t.after(cleanup);
  const { App } = await import("../src/app/App");
  const store = await import("../src/stores/game");
  for (const mode of ["ranked", "sandbox"] as const) {
    const dutch = mode === "sandbox";
    setLanguage(dutch ? "nl" : "en");
    const ui = render(createElement(App));
    const title = dutch ? "Welkom in Valdoria" : "Welcome to Valdoria";
    const welcome = () => ui.queryByRole("dialog", { name: title });
    assert.equal(welcome(), null);
    if (dutch) {
      fireEvent.click(ui.getByRole("button", { name: "Spelinstellingen" }));
      fireEvent.click(ui.getByRole("button", { name: "Nieuw bedrijf" }));
    }
    const setup = within(
      ui.getByRole("dialog", { name: dutch ? "Campagnes" : "Campaigns" }),
    );
    if (dutch) {
      fireEvent.click(setup.getByRole("button", { name: "Sandbox" }));
      fireEvent.change(setup.getByLabelText("Beginkas (€)"), {
        target: { value: "6250000" },
      });
    }
    fireEvent.change(
      setup.getByLabelText(dutch ? "Bedrijfsnaam" : "Company name"),
      { target: { value: "Atlas" } },
    );
    fireEvent.click(
      setup.getByRole("button", {
        name: dutch ? "Spel starten" : "Start game",
      }),
    );
    const intro = await ui.findByRole("dialog", { name: title });
    assert.equal(store.game.campaign?.mode, mode);
    assert.equal(store.game.office, -1);
    assert.equal(store.speed, 0);
    assert.ok(intro.querySelector('img[src="/valdoria/valdoria.webp"]'));
    if (dutch) assert.equal(store.game.cash, 6250000);
    assert.match(intro.textContent!, dutch ? /€\s6,25 miljoen/ : /€4 million/);
    assert.match(intro.textContent!, dutch ? /30 jaar/ : /30 years/);
    const map = ui.getByRole("button", { name: "Aurel" });
    const choose = within(intro).getByRole("button", {
      name: dutch ? "Hoofdkantoor kiezen" : "Choose headquarters",
    });
    const close = within(intro).getByRole("button", {
      name: dutch ? "Sluiten" : "Close",
    });
    fireEvent.click(dutch ? close : choose);
    assert.equal(welcome(), null);
    assert.equal(ui.getByRole("button", { name: "Aurel" }), map);
    assert.equal(store.game.office, -1);
    ui.unmount();
  }
});
