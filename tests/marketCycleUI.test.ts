import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { act } from "../src/engine/actions";
import { create } from "../src/engine/model";

test("the market cycle shows direction, forecast and spread, and analysts narrow it", async (t) => {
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
  const panel = (line: number) => createElement(MarketCycle, { line });
  const ui = render(panel(0));
  const chart = () => ui.getByRole("img", { name: /market, (rising|falling)/ });
  const label = () => chart().getAttribute("aria-label")!;
  const band = () => chart().querySelector("polygon")?.getAttribute("points");
  const first = label(),
    shape = band();
  assert.match(first, /Next year: [+−]\d+% expected, likely between/);
  assert.ok(shape);
  assert.ok(chart().querySelector("polyline.future"));
  assert.ok(ui.getByText(/^(Hard|Flat|Soft) market, (rising|falling)$/));
  assert.ok(ui.getByText(/^Next year [+−]\d+% ± \d+%$/));
  ui.rerender(panel(7));
  assert.notEqual(label(), first);
  ui.rerender(panel(0));
  fireEvent.click(ui.getByRole("button", { name: "About Market cycle" }));
  assert.ok(ui.getByText(/Hire an analyst to narrow the band/));
  const chances = ui
    .getByRole("rowheader", { name: "In 2 years" })
    .closest("tr")!
    .querySelectorAll("td");
  assert.equal(chances.length, 3);
  const sum = [...chances].reduce((n, x) => n + parseInt(x.textContent!), 0);
  assert.ok(Math.abs(sum - 100) <= 1, String(sum));
  assert.equal(JSON.stringify(game), before);
  ui.unmount();

  // The forecast stops when the term does.
  const { day } = game;
  game.day = game.p.years * 365 - 200;
  const late = render(panel(0));
  assert.ok(late.getByText(/^Until finish/));
  late.unmount();
  game.day = game.p.years * 365;
  const closed = render(panel(0));
  assert.equal(closed.container.querySelector("polygon"), null);
  assert.equal(closed.queryByText(/Until finish|Next year/), null);
  closed.unmount();
  game.day = day;

  Object.assign(game.teams[3], { count: 1, skill: 3, sick: 0, load: 0 });
  setLanguage("nl");
  const dutch = render(panel(0));
  assert.ok(dutch.getByText("Marktcyclus"));
  assert.ok(
    dutch.getByText(/^(Harde|Vlakke|Zachte) markt, (stijgend|dalend)$/),
  );
  assert.ok(dutch.getByText(/^Komend jaar/));
  assert.notEqual(
    dutch.container.querySelector("polygon")!.getAttribute("points"),
    shape,
  );
  fireEvent.click(dutch.getByRole("button", { name: "Over Marktcyclus" }));
  const tip = dutch.getByRole("tooltip").textContent!;
  assert.match(tip, /KansHardVlakZacht/);
  assert.match(tip, /Je analisten maken de band smaller/);
  assert.doesNotMatch(tip, /Neem een analist aan/);
});
