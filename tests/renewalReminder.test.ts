import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act as decide } from "../src/engine/actions";
import { create, defaults, events } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { schedule } from "../src/engine/coverage";
import { setLanguage } from "../src/lib/i18n";
import { Screen } from "../src/lib/screens";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

test("renewal reminders follow each product's first renewal month and count policies", async () => {
  const { upcomingRenewals } = await import("../src/stores/messages");
  const g = create(173, { ...defaults, products: 1, years: 2 });
  decide(g, { kind: "office", city: 0 });
  decide(g, { kind: "staff", team: 0, delta: 1 });
  decide(g, { kind: "staff", team: 1, delta: 4 });
  for (let i = 0; i < 31; i++) tick(g);
  const january = g.lines[0].active;
  assert.ok(january > 0);
  decide(g, { kind: "product", line: 3, value: schedule(g.p, 3) });
  for (let i = 0; i < 28; i++) tick(g);
  const february = g.lines[3].active;
  assert.ok(february > 0);
  while (g.day < 334 && !g.ending) tick(g);
  assert.deepEqual(upcomingRenewals(g), []);
  tick(g);
  const before = serializeGame(g);
  const rows = upcomingRenewals(g);
  assert.equal(serializeGame(g), before);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].line, 0);
  assert.equal(rows[0].count, january);
  while (g.day < rows[0].first && !g.ending) tick(g);
  assert.ok(g.lines[0].eligible > 0);
  const next = deserializeGame(before);
  while (next.day < 366 && !next.ending) tick(next);
  assert.deepEqual(
    upcomingRenewals(next).map(({ line, count }) => [line, count]),
    [[3, february]],
  );
  next.day = 700;
  assert.deepEqual(upcomingRenewals(next), []);
});

test("a grouped renewal edition stops fast play, waits for emergencies and opens the selected product", async (t) => {
  const w = createChartWindow();
  t.after(() => {
    setLanguage("en");
    w.close();
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  let advance!: () => void;
  w.setInterval = ((fn: () => void) => {
    advance = fn;
    return 1;
  }) as typeof w.setInterval;
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const { Products } = await import("../src/features/products/Products");
  const { render, fireEvent, cleanup, act } =
    await import("@testing-library/react");
  t.after(cleanup);
  store.restart(173, { ...defaults, products: 2 });
  store.dispatch({ kind: "office", city: 0 });
  store.dispatch({ kind: "staff", team: 0, delta: 1 });
  store.dispatch({ kind: "staff", team: 1, delta: 4 });
  const g = store.game;
  while (g.day < 334 && !g.ending) tick(g);
  store.go(Screen.Products);
  store.changeSpeed(4);
  const second = () =>
    act(() => {
      now += 1000;
      advance();
    });
  second();
  second();
  assert.equal(g.day, 335);
  assert.equal(store.renewalReminders(g).length, 2);
  assert.ok(store.newsDue(deserializeGame(serializeGame(g))));
  g.cards.push({
    type: events.cards.findIndex((spec) => spec.emergency),
    id: ++g.serial,
    day: g.day,
    due: g.day + 5,
    title: "Theft wave",
  });
  function Edition() {
    return store.editionDue(store.useGame()) ? createElement(DailyPaper) : null;
  }
  const products = render(createElement(Products));
  fireEvent.click(products.getByText("Performance & loyalty"));
  const ui = render(createElement(Edition));
  assert.equal(ui.queryByLabelText(/Review prices and coverage for/), null);
  fireEvent.click(ui.getByText("Offer advice"));
  ui.getByText("Policy renewals are coming up");
  ui.getByLabelText("Review prices and coverage for Car");
  setLanguage("nl");
  ui.rerender(createElement(Edition));
  ui.getByText(/Controleer nu je premies en dekkingen/);
  fireEvent.click(
    ui.getByLabelText("Berichten over ‘Polisverlengingen’ voortaan dempen"),
  );
  fireEvent.click(
    ui.getByLabelText("Premies en dekkingen voor Motor / bromfiets bekijken"),
  );
  assert.equal(store.speed, 0);
  assert.equal(store.screen, Screen.Products);
  assert.match(
    products.container.querySelector(".pickLine summary")!.textContent!,
    /Motor/,
  );
  assert.equal(
    products.container
      .querySelector(".viewSwitch button")!
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(store.editionDue(g), false);
  assert.equal(store.newsDue(deserializeGame(serializeGame(g))), false);
  const next = deserializeGame(serializeGame(g));
  next.marketNews.readDay = -1;
  assert.deepEqual(store.renewalReminders(next), []);
});
