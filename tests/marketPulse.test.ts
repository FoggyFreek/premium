import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create } from "../src/engine/model";
import { marketImpact } from "../src/engine/marketNews";
import { setLanguage } from "../src/lib/i18n";

test("Market Pulse separates past portfolio impact from current conditions and focuses the ticker without expanding it", async (t) => {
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
  const { render, fireEvent, cleanup, within } =
    await import("@testing-library/react");
  t.after(cleanup);
  t.after(() => window.close());
  const { MarketDesk } = await import("../src/features/investments/MarketDesk");
  const { game } = await import("../src/stores/game");
  Object.assign(game, create(25));
  const ui = render(createElement(MarketDesk));
  const pulse = within(ui.getByRole("region", { name: "Market Pulse" }));
  assert.ok(pulse.getByText(/Early demand favours/));
  for (const [day, title] of [
    [1, "Hospital expansion receives funding"],
    [3, "New treatment clears clinical trials"],
    [7, "Medicine price controls tighten"],
  ] as const) {
    game.day = day;
    marketImpact(game, title, [0, 0, 0, 0, 0, 0, 0.01, 0]);
  }
  game.day = 14;
  marketImpact(
    game,
    "Central bank cuts borrowing costs",
    [0.012, 0.01, 0, 0, 0.016, 0, 0, 0.03],
  );
  game.stocks[1].units = 1000;
  game.day = 42;
  marketImpact(
    game,
    "Offshore wind auction draws record bids",
    [0, 0.04, -0.018, 0, 0, 0.01, 0, 0],
  );
  game.stocks[1].units = 0;
  const before = JSON.stringify(game.marketNews);
  ui.rerender(createElement(MarketDesk));
  assert.ok(pulse.getByText("+€4,040"));
  const stories = pulse.getAllByRole("article");
  assert.equal(stories.length, 3);
  assert.ok(
    within(stories[0]).getByText("Offshore wind auction draws record bids"),
  );
  assert.ok(within(stories[1]).getByText("Central bank cuts borrowing costs"));
  assert.ok(within(stories[2]).getByText("Medicine price controls tighten"));
  assert.ok(pulse.getByText("1–3 / 5"));
  fireEvent.click(pulse.getByRole("button", { name: "Older market news" }));
  assert.ok(pulse.getByText("4–5 / 5"));
  assert.ok(pulse.getByText("Hospital expansion receives funding"));
  assert.equal(pulse.queryByText("Central bank cuts borrowing costs"), null);
  assert.equal(pulse.queryByTitle("Portfolio impact"), null);
  assert.ok(pulse.getByText("+7.5 pp"));
  fireEvent.click(pulse.getByRole("button", { name: "Newer market news" }));
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.click(
    pulse.getByRole("button", { name: /sector impact of Central bank cuts/ }),
  );
  assert.ok(within(ui.getByRole("tooltip")).getByText("Real estate"));
  fireEvent.keyDown(document, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.click(pulse.getByRole("button", { name: /News effect .*Green/ }));
  const row = ui.getByRole("row", { name: /Green/ });
  assert.equal(window.document.activeElement, row);
  fireEvent.click(within(row).getByText("Green"));
  assert.equal(ui.queryByText("Base return"), null);
  assert.equal(ui.queryByText("Volatility"), null);
  assert.ok(ui.getByRole("columnheader", { name: "Reputation / yr" }));
  for (const [sector, reputation] of [
    [/Green/, "+1"],
    [/Defence/, "-2"],
    [/Bonds/, "0"],
    [/Health/, "+0.5"],
  ] as const) {
    const sectorRow = within(ui.getByRole("row", { name: sector }));
    assert.ok(sectorRow.getByRole("cell", { name: reputation }));
  }
  fireEvent.click(ui.getByRole("button", { name: "Show risk details" }));
  assert.ok(ui.getByRole("columnheader", { name: "Reputation / yr" }));
  assert.ok(within(row).getByRole("cell", { name: "+1" }));
  assert.equal(ui.queryByText(/investment risk. Each/), null);
  assert.equal(JSON.stringify(game.marketNews), before);
  // A second story on the same day has less impact than the first.
  game.stocks[4].short = { units: 100, entry: game.stocks[4].price };
  marketImpact(
    game,
    "Chip shortage delays factory orders",
    [0, 0, 0, 0, -0.04],
  );
  ui.rerender(createElement(MarketDesk));
  const updated = pulse.getAllByRole("article");
  assert.ok(within(updated[0]).getByText("+€4,040"));
  assert.ok(within(updated[1]).getByText("+€406"));
  setLanguage("nl");
  t.after(() => setLanguage("en"));
  ui.rerender(createElement(MarketDesk));
  assert.ok(ui.getByRole("columnheader", { name: "Reputatie / jr" }));
  const health = within(ui.getByRole("row", { name: /Zorg/ }));
  assert.ok(health.getByRole("cell", { name: "+0,5" }));
  assert.ok(pulse.getByText(/Veiling van windparken/));
  fireEvent.click(
    pulse.getByRole("button", { name: /sectoreffecten van Veiling/ }),
  );
  const tip = within(ui.getByRole("tooltip"));
  assert.ok(tip.getByText("Groen"));
  assert.ok(tip.getByText("+4,0%"));
  fireEvent.keyDown(document, { key: "Escape" });
  Object.assign(game, create(91), { period: 6, day: 2191 });
  const saved = JSON.stringify(game);
  ui.rerender(createElement(MarketDesk));
  fireEvent.click(pulse.getByRole("button", { name: /Sectorvooruitzichten/ }));
  assert.ok(pulse.getByText(/Beleidsrente verlaagd van 1,25% naar 0,75%/));
  assert.ok(pulse.getByText(/1,75% leenrente/));
  const table = within(
    pulse.getByRole("table", { name: "Opbouw van verwachte jaarrendementen" }),
  );
  assert.equal(table.getAllByRole("row").length, 9);
  assert.ok(table.getByText("Kredietschaarste"));
  setLanguage("en");
  ui.rerender(createElement(MarketDesk));
  assert.ok(pulse.getByText("Bank rate cut from 1.25% to 0.75%"));
  assert.ok(
    within(table.getByRole("row", { name: /Bonds/ })).getByText(
      "Credit squeeze",
    ),
  );
  assert.equal(JSON.stringify(game), saved);
});
