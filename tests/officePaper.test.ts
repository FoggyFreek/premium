import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { openCompletedOffices } from "../src/engine/offices";
import { setLanguage } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

test("the paper pairs each completed office with its city until read", async (t) => {
  const w = createChartWindow();
  t.after(() => {
    setLanguage("en");
    w.close();
  });
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  store.restart(41);
  store.dispatch({ kind: "office", city: 2 });
  store.changeSpeed(0);
  const g = store.game;
  g.y.premium = 500000;
  for (const area of [1, 3])
    assert.ok(store.dispatch({ kind: "branch", area, level: 1 }));
  assert.equal(store.editionDue(g), false);
  g.day = g.offices[1].opens;
  openCompletedOffices(g);
  assert.ok(store.editionDue(g));
  assert.ok(store.newsDue(deserializeGame(serializeGame(g))));

  const paper = render(createElement(DailyPaper));
  const photos = (container: HTMLElement) =>
    Array.from(container.querySelectorAll("article"), (article) => [
      article.querySelector("h2")?.textContent,
      article.querySelector("img")?.getAttribute("src"),
    ]);
  assert.deepEqual(photos(paper.container), [
    ["Sales office opened in Brennick", "/valdoria/brennick.webp"],
    ["Sales office opened in Saltmere", "/valdoria/saltmere.webp"],
  ]);
  setLanguage("nl");
  paper.rerender(createElement(DailyPaper));
  assert.deepEqual(photos(paper.container), [
    ["Verkoopkantoor geopend in Brennick", "/valdoria/brennick.webp"],
    ["Verkoopkantoor geopend in Saltmere", "/valdoria/saltmere.webp"],
  ]);
  setLanguage("en");
  paper.rerender(createElement(DailyPaper));
  fireEvent.click(paper.getByText("Close edition"));
  paper.unmount();
  assert.equal(store.editionDue(g), false);
  assert.equal(store.newsDue(deserializeGame(serializeGame(g))), false);

  assert.ok(store.dispatch({ kind: "branch", area: 1, level: 2 }));
  g.day = g.offices[1].opens;
  openCompletedOffices(g);
  assert.ok(store.editionDue(g));
  const upgrade = render(createElement(DailyPaper));
  assert.deepEqual(photos(upgrade.container), [
    ["Regional branch opened in Brennick", "/valdoria/brennick.webp"],
  ]);
});
