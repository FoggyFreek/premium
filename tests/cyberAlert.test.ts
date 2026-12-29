import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import {
  ARCHITECTURE,
  cyberOutage,
  disrupt,
  operationsResume,
} from "../src/engine/systems";
import { tick } from "../src/engine/tick";
import { date, decimal, grouped, money } from "../src/lib/format";
import { setLanguage } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("a cyber incident stops fast play, shows actual losses and updates recovery after help", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  t.after(() => setLanguage("en"));
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let advance!: () => void;
  window.setInterval = (callback: () => void) => {
    advance = callback;
    return 1;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const { render, fireEvent } = await import("@testing-library/react");
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const { setMuted, mutedHeadline } = await import("../src/stores/messages");
  store.restart(173);
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  g.offers[0].arrives = 1;
  tick(g);
  store.dispatch({ kind: "accept", id: 0 });
  g.marketNews.readDay = g.day;
  g.rd.systems[ARCHITECTURE].debt = 100;
  g.p.rdIncident = 1;
  g.rd.rng = 1499; // Breach on day two, with time for a second tick in this frame.
  store.changeSpeed(4);
  now += 1000;
  advance();
  assert.equal(g.day, 2);
  const outage = cyberOutage(g)!;
  assert.equal(outage.kind, "breach");
  assert.ok(store.newsDue(deserializeGame(serializeGame(g))));
  now += 1000;
  advance();
  assert.equal(g.day, 2);

  const ui = render(createElement(DailyPaper));
  const alert = ui.getByRole("dialog", { name: "The Daily Paper" });
  ui.getByRole("heading", { name: /Data breach/ });
  const impact = outage.impact!;
  assert.ok(alert.textContent.includes(decimal(impact.reputation, 1)));
  assert.ok(alert.textContent.includes(grouped(impact.customers)));
  assert.ok(alert.textContent.includes(money(impact.cost)));
  function checkDates() {
    assert.ok(alert.textContent.includes(date(operationsResume(g) - 1)));
    assert.ok(alert.textContent.includes(date(outage.end - 1)));
  }
  checkDates();
  assert.ok(operationsResume(g) < outage.end);
  fireEvent.click(ui.getByRole("button", { name: /Call specialists/ }));
  assert.ok(outage.helped);
  checkDates();
  assert.ok(store.newsDue(g));
  fireEvent.click(ui.getByText("Continue at 4×"));
  ui.unmount();
  assert.ok(!store.newsDue(deserializeGame(serializeGame(g))));
  now += 420;
  advance();
  assert.equal(g.day, 3);

  disrupt(g, ARCHITECTURE, "workplace");
  assert.equal(store.newsDue(g), false);
  g.rep = g.p.reputationMin + 1;
  disrupt(g, ARCHITECTURE, "ransomware");
  assert.ok(store.newsDue(g));
  const locked = cyberOutage(g)!;
  assert.equal(locked.impact?.reputation, -1);
  assert.equal(operationsResume(g), locked.end);
  setLanguage("nl");
  const nl = render(createElement(DailyPaper));
  nl.getByRole("heading", { name: /Ransomware · Systemen geblokkeerd/ });
  nl.getByText("Reputatieverandering");
  nl.getByText("-1,0");
  assert.equal(nl.container.textContent.split(date(locked.end - 1)).length, 3);
  fireEvent.click(nl.getByRole("checkbox", { name: /Cyberincidenten/ }));
  assert.ok(store.newsDue(g));
  assert.ok(mutedHeadline(g.news[0]) && mutedHeadline(g.news[1]));
  assert.equal(store.newsDue(deserializeGame(serializeGame(g))), false);
  fireEvent.click(nl.getByText("Gepauzeerd blijven"));
  assert.equal(store.newsDue(g), false);
  assert.equal(store.speed, 0);
  nl.unmount();
  setMuted("cyber", false);
});
