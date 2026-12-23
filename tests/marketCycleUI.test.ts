import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { benchmark } from "../src/engine/marketOutlook";
import { create } from "../src/engine/model";

test("the market cycle follows the selected product and unlocks the outlook with an analyst", async (t) => {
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
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  t.after(() => window.close());
  const { MarketCycle } = await import("../src/features/products/MarketCycle");
  const { game } = await import("../src/stores/game");
  const { setLanguage } = await import("../src/lib/i18n");
  t.after(() => setLanguage("en"));
  setLanguage("en");
  Object.assign(game, create(42));
  act(game, { kind: "office", city: 2 });
  const before = JSON.stringify(game);
  const { money } = await import("../src/lib/format");
  const panel = (line: number) => createElement(MarketCycle, { line });
  const ui = render(panel(0));
  const graph = () =>
    ui.getByRole("img", { name: /Benchmark rate over three years/ });
  assert.ok(
    graph()
      .getAttribute("aria-label")!
      .endsWith(money(benchmark(game, 0))),
  );
  assert.equal(
    ui.queryByRole("group", { name: "Compare product markets" }),
    null,
  );
  ui.rerender(panel(7));
  assert.ok(
    graph()
      .getAttribute("aria-label")!
      .endsWith(money(benchmark(game, 7))),
  );
  assert.ok(ui.getByText("Past year", { exact: false }));
  fireEvent.click(ui.getByRole("button", { name: "About Market cycle" }));
  assert.ok(ui.getByText("Hire an analyst for a 12-month outlook."));
  assert.equal(JSON.stringify(game), before);
  ui.unmount();

  Object.assign(game.teams[3], { count: 1, skill: 3, sick: 0, load: 0 });
  setLanguage("nl");
  const dutch = render(panel(0));
  assert.ok(dutch.getByText("Marktcyclus"));
  assert.ok(dutch.getByRole("img", { name: /Richttarief over drie jaar/ }));
  fireEvent.click(dutch.getByRole("button", { name: "Over Marktcyclus" }));
  const outlook = dutch.getByRole("tooltip").textContent!;
  assert.match(outlook, /Verwachting analisten/);
  assert.doesNotMatch(outlook, /Neem een analist aan/);
});
