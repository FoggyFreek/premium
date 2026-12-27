import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { create, events, world } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { paperDue, regulatorNews } from "../src/engine/marketNews";
import { reviewConduct } from "../src/engine/regulation";
import { setLanguage } from "../src/lib/i18n";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

test("each regulator intervention makes the paper even without an audit", () => {
  for (let step = 1; step < world.steps.length; step++) {
    const g = create(22);
    act(g, { kind: "office", city: 0 });
    g.day = 31;
    g.p.investigate = 100;
    g.step = step - 1;
    g.annual = 50000;
    g.rules.deny = 1;
    // A recent inspection keeps the audit on cooldown.
    g.audit.reports.push({
      from: 1,
      day: 30,
      complaints: 0,
      evidence: { ...g.audit.evidence },
      outcome: "Clear",
    });
    reviewConduct(g);
    assert.ok(paperDue(g));
    const edition = regulatorNews(deserializeGame(serializeGame(g)))!;
    assert.equal(edition.audit, undefined);
    assert.equal(edition.intervention?.outcome, world.steps[step]);
    assert.equal(edition.intervention?.fine, g.y.items.fines ?? 0);
    if (!g.ending) {
      act(g, { kind: "readPaper" });
      assert.equal(paperDue(g), false);
      g.day++;
      assert.equal(paperDue(g), false);
    }
  }
});

test("the paper handles clear audits, mandatory warnings and the closing audit", async (t) => {
  const window = createChartWindow();
  let advance!: () => void;
  window.setInterval = (callback: () => void) => {
    advance = callback;
    return 1;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  t.after(() => {
    setLanguage("en");
    window.close();
  });
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const Edition = () =>
    store.editionDue(store.useGame()) ? createElement(DailyPaper) : null;
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  g.p.investigate = 100;
  g.day = 31;
  reviewConduct(g);
  assert.ok(store.newsDue(deserializeGame(serializeGame(g))));
  store.changeSpeed(4);
  const clear = render(createElement(Edition));
  clear.getByText("No new violations found.");
  now += 1000;
  advance();
  assert.equal(g.day, 31);
  fireEvent.click(clear.getByText("Continue at 4×"));
  assert.equal(store.newsDue(g), false);
  clear.unmount();

  g.day = 305;
  g.rules.deny = 1;
  g.audit.evidence.refused = 2;
  g.complaints = 120;
  reviewConduct(g);
  g.cards.push({
    type: events.cards.findIndex((spec) => spec.emergency),
    id: ++g.serial,
    day: g.day,
    due: g.day + 5,
    title: "Theft wave",
  });
  const warning = render(createElement(Edition));
  warning.getByText("Warning letter");
  warning.getByText("Formal warning");
  warning.getByText("Valid claims wrongfully refused");
  warning.getByText("Excessive complaint volume");
  warning.getByText("120");
  fireEvent.click(warning.getByText("Offer advice"));
  fireEvent(
    warning.getByRole("dialog"),
    new window.Event("cancel", { cancelable: true }),
  );
  assert.equal(g.audit.pending, true);
  assert.equal(warning.queryByText(/Continue at/), null);
  setLanguage("nl");
  warning.rerender(createElement(Edition));
  warning.getByText("Waarschuwingsbrief");
  warning.getByText("Officiële waarschuwing");
  warning.getByText("Buitensporig aantal klachten");
  fireEvent.click(warning.getByText("Compliance bekijken"));
  assert.equal(store.underwritingView, "Compliance");
  assert.equal(store.speed, 0);
  assert.equal(g.audit.pending, false);
  assert.equal(store.newsDue(deserializeGame(serializeGame(g))), false);
  warning.unmount();

  g.rules.deny = 0;
  g.p.years = 1;
  g.day = 364;
  g.audit.evidence.insider = 2;
  store.changeSpeed(4);
  now += 1000;
  advance();
  assert.equal(g.ending, "Licence revoked");
  store.closeAnnualReport();
  const closing = render(createElement(Edition));
  closing.getByText("Eindcontrole");
  closing.getByText("Vergunning ingetrokken");
  closing.getByText("Boete");
  assert.equal(closing.queryByText("Compliance bekijken"), null);
  const saved = serializeGame(g);
  fireEvent.click(closing.getByText("Resultaten bekijken"));
  assert.equal(store.editionDue(g), false);
  assert.equal(serializeGame(g), saved);
});
