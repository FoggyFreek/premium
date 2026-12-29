import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { createElement } from "react";
import { standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { Screen } from "../src/lib/screens";
import { createChartWindow } from "./chartWindow";

async function setup(t: TestContext) {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, cleanup, act, fireEvent } =
    await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Country } = await import("../src/features/map/Country");
  const { setLanguage } = await import("../src/lib/i18n");
  t.after(() => setLanguage("en"));
  await store.launch({ name: "Oak Mutual", mode: "sandbox", years: 5 }, 52);
  const ui = render(createElement(Country));
  return { ui, store, act, fireEvent, render, setLanguage };
}

test("opening HQ closes city stats and announces the company before its first sale", async (t) => {
  const { ui, store, act, fireEvent, render, setLanguage } = await setup(t);
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const prompt = () => ui.queryByText("Launch your first product");
  fireEvent.click(ui.getByRole("button", { name: "Aurel" }));
  assert.equal(prompt(), null);
  const g = store.game;
  const { rng } = g;
  const { readDay } = g.marketNews;
  fireEvent.click(ui.getByRole("button", { name: /^Open office/ }));
  assert.equal(ui.container.querySelector(".sitePanel"), null);
  assert.equal(store.editionDue(g), true);
  const paper = render(createElement(DailyPaper));
  assert.ok(paper.getByText("Oak Mutual opens brand new HQ in Aurel"));
  assert.equal(
    paper.container.querySelector(".paperCity")?.getAttribute("src"),
    "/valdoria/aurel.webp",
  );
  assert.ok(paper.getByText("CEO of Oak Mutual"));
  const quote = paper.getByText(/^“.+”$/).textContent;
  setLanguage("nl");
  paper.rerender(createElement(DailyPaper));
  assert.ok(
    paper.getByText("Oak Mutual opent gloednieuw hoofdkantoor in Aurel"),
  );
  assert.ok(paper.getByText("CEO van Oak Mutual"));
  assert.notEqual(paper.getByText(/^“.+”$/).textContent, quote);
  setLanguage("en");
  paper.rerender(createElement(DailyPaper));
  assert.equal(paper.getByText(/^“.+”$/).textContent, quote);
  fireEvent.click(paper.getByRole("button", { name: "Stay paused" }));
  paper.unmount();
  assert.equal(store.editionDue(g), false);
  assert.equal(store.speed, 0);
  assert.equal(g.rng, rng);
  assert.equal(g.marketNews.readDay, readDay);
  assert.ok(prompt());
  fireEvent.click(ui.getByRole("button", { name: "Aurel" }));
  assert.equal(store.editionDue(g), false);
  fireEvent.click(ui.getByRole("button", { name: "Collapse statistics" }));
  assert.ok(prompt());
  fireEvent.click(ui.getByRole("button", { name: "Statistics" }));
  fireEvent.click(ui.getByRole("button", { name: "Close" }));
  assert.ok(prompt());
  g.offers[0].arrives = 1;
  tick(g);
  const id = g.offers.findIndex((offer) => offer.arrives <= g.day);
  act(() => {
    store.dispatch({ kind: "accept", id });
  });
  assert.equal(g.offers[id].state, "signed");
  assert.equal(g.products.some(Boolean), false);
  assert.equal(prompt(), null);
  fireEvent.click(
    ui.getByRole("button", { name: "Hire staff to run your business" }),
  );
  assert.equal(store.screen, Screen.Workforce);
  act(() => {
    store.dispatch({ kind: "staff", team: 1, delta: 1 });
    store.go(Screen.Country);
  });
  assert.equal(ui.container.querySelector(".prompt"), null);
});

test("launching a product prompts for staff only when every team is empty", async (t) => {
  const { ui, store, act, fireEvent, setLanguage } = await setup(t);
  const value = standard(store.game.p, 0);
  act(() => {
    store.dispatch({ kind: "office", city: 0 });
  });
  fireEvent.click(
    ui.getByRole("button", { name: "Launch your first product" }),
  );
  assert.equal(store.screen, Screen.Products);
  act(() => {
    setLanguage("nl");
    store.dispatch({ kind: "product", line: 0, value });
    store.go(Screen.Country);
  });
  fireEvent.click(
    ui.getByRole("button", { name: "Neem personeel aan voor je bedrijf" }),
  );
  assert.equal(store.screen, Screen.Workforce);
  act(() => {
    store.dispatch({ kind: "product", line: 0, value: null });
    store.dispatch({ kind: "staff", team: 0, delta: 1 });
    store.go(Screen.Country);
  });
  assert.ok(ui.getByText("Lanceer je eerste product"));
  act(() => {
    store.dispatch({ kind: "product", line: 0, value });
  });
  assert.equal(ui.container.querySelector(".prompt"), null);
});
