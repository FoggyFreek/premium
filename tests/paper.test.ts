import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("the Daily Paper freezes fast play and bundles shocks into one edition", async () => {
  const { window } = new JSDOM("<!doctype html><body></body>", {
    url: "http://localhost/",
  });
  try {
    Object.assign(globalThis, {
      window,
      document: window.document,
      localStorage: window.localStorage,
      sessionStorage: window.sessionStorage,
    });
    let advance = () => {};
    window.setInterval = (callback: () => void) => {
      advance = callback;
      return 1;
    };
    window.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    window.HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    const { render, fireEvent, cleanup } =
      await import("@testing-library/react");
    const store = await import("../src/stores/game");
    const { DailyPaper } = await import("../src/features/news/DailyPaper");
    const { paperDue } = await import("../src/engine/marketNews");
    const { RoutineDecision } = await import("../src/features/news/Decisions");
    store.restart(173);
    const g = store.game;
    store.dispatch({ kind: "office", city: 0 });
    store.changeSpeed(8);
    g.offers[0].arrives = 1;
    g.p.oil = g.p.climate = 365;
    g.nextCard = 1;
    g.p.minutes = 0.00001;
    advance();
    assert.equal(g.day, 1);
    advance();
    assert.equal(g.day, 1);
    const Edition = () => {
      const state = store.useGame();
      if (store.editionDue(state)) return createElement(DailyPaper);
      if (state.cards.length)
        return createElement(RoutineDecision, { card: state.cards[0] });
      return null;
    };
    const ui = render(createElement(Edition));
    assert.equal(ui.getAllByRole("dialog").length, 1);
    ui.getByText(/2 emergency responses required/);
    assert.equal(ui.queryByText(/Continue at/), null);
    fireEvent(
      ui.getByRole("dialog"),
      new window.Event("cancel", { cancelable: true }),
    );
    fireEvent.click(ui.getByText("Offer advice"));
    ui.getByText(/1 emergency response required/);
    assert.equal(ui.queryByText("Oil supply shock"), null);
    assert.deepEqual(
      store
        .paperContent(deserializeGame(serializeGame(g)))
        .stories.map(({ item }) => item.title),
      ["Climate deal"],
    );
    advance();
    assert.equal(g.day, 1);
    fireEvent.click(ui.getByText("Fund a relief team"));
    assert.equal(g.cards.length, 1);
    assert.equal(paperDue(g), false);
    assert.equal(ui.queryByText(/Continue at/), null);
    assert.equal(store.speed, 8);
    ui.getByText(/LexAid/);
    advance();
    assert.equal(g.day, 1);
    fireEvent.click(ui.getByText("Dismiss"));
    assert.equal(g.offers[0].state, "pending");
    assert.equal(store.speed, 8);
    assert.equal(ui.queryByRole("dialog"), null);
    assert.equal(ui.queryByText("Default"), null);
    fireEvent.click(ui.getByRole("button", { name: /days left/ }));
    ui.getByText("Default");
    advance();
    assert.equal(g.day, 1);
    fireEvent.click(ui.getByRole("button", { name: /days left/ }));
    await new Promise((resolve) => setTimeout(resolve, 5));
    advance();
    assert.equal(g.day, 2);
    fireEvent.click(await ui.findByText("Offer advice"));
    fireEvent.click(ui.getByText("Offer advice"));
    assert.equal(ui.queryByRole("dialog"), null);
    assert.equal(store.speed, 8);
    assert.equal(paperDue(g), false);
    cleanup();

    // A theft wave has a response card but no market article.
    const { events } = await import("../src/engine/model");
    g.cards.push({
      type: events.cards.findIndex((spec) => spec.emergency),
      id: ++g.serial,
      day: g.day,
      due: g.day + 5,
      title: "Theft wave",
    });
    store.changeSpeed(4);
    const standalone = render(createElement(Edition));
    standalone.getByText("Theft wave");
    assert.ok(
      standalone.container.querySelector('.emergency [data-kind="theft"]'),
    );
    advance();
    assert.equal(g.day, 2);
    fireEvent.click(standalone.getByText("Offer advice"));
    assert.equal(standalone.queryByRole("dialog"), null);
    assert.equal(store.speed, 4);
    assert.equal(store.editionDue(g), false);
    cleanup();

    // Two storms share an edition with an unrelated story. Reinforcement
    // and ordinary choices each clear just the matching storm.
    g.day++;
    const type = events.cards.findIndex((spec) => spec.emergency);
    g.book = [0];
    Object.assign(g.agents[0], { site: 0, line: 4, count: 1 });
    for (const [hazard, title] of ["Storm Iris", "Storm Jules"].entries()) {
      g.active.push({
        hazard,
        kind: "storm",
        end: g.day + 3,
        area: hazard,
        sites: [hazard],
      });
      g.cards.push({
        type,
        hazard,
        id: ++g.serial,
        day: g.day,
        due: g.day + 5,
        title: "Severe · " + title + " · Aurel, Brennick",
      });
      g.marketNews.headlines.unshift({
        day: g.day,
        title,
        moves: "",
        gain: 0,
        article: title + " damage",
      });
    }
    g.marketNews.headlines.unshift({
      day: g.day,
      title: "Community campaign",
      moves: "",
      gain: 0,
      article: "Completed",
    });
    const mixed = render(createElement(Edition));
    mixed.getByText("Storm Iris");
    const editionHazard = () =>
      mixed.getByRole("dialog").getAttribute("data-disaster");
    assert.equal(editionHazard(), "0");
    assert.equal(
      mixed.container.querySelectorAll(".responseOptions > button:enabled")
        .length,
      4,
    );
    fireEvent.click(mixed.getByText(/Add a handler/));
    assert.equal(mixed.queryByText("Storm Iris"), null);
    mixed.getByText("Storm Jules");
    assert.equal(editionHazard(), "1");
    assert.deepEqual(
      Array.from(
        mixed.container.querySelectorAll(".responseOptions > button:enabled"),
        (button) => button.firstChild?.textContent,
      ),
      ["Offer advice"],
    );
    fireEvent.click(mixed.getByText("Charge emergency rates"));
    assert.equal(editionHazard(), "1");
    fireEvent.click(mixed.getByText("Offer advice"));
    assert.equal(editionHazard(), null);
    g.book = [];
    assert.equal(mixed.queryByText("Storm Jules"), null);
    mixed.getByText("Community campaign");
    fireEvent.click(mixed.getByText("Stay paused"));
    assert.equal(store.speed, 0);
    assert.equal(store.editionDue(g), false);
    cleanup();

    // A delivery still needs acknowledgement after an emergency response.
    const { ictTeam, develop } = await import("../src/engine/systems");
    g.p.rdSuccess = 5;
    g.teams[ictTeam].count = 4;
    store.dispatch({ kind: "backlog", projects: ["mart", "archive"] });
    for (let i = 0; i < 60 && !g.rd.done.mart; i++) {
      g.day++;
      develop(g);
    }
    const delivered = g.day;
    assert.ok(paperDue(g));
    g.cards.push({
      type,
      id: ++g.serial,
      day: g.day,
      due: g.day + 5,
      title: "Oil supply shock",
    });
    g.marketNews.headlines.unshift({
      day: g.day,
      title: "Oil supply shock",
      moves: "",
      gain: 0,
      article: "Oil supply",
    });
    store.changeSpeed(4);
    const delivery = render(createElement(Edition));
    fireEvent.click(delivery.getByText("Offer advice"));
    assert.equal(delivery.queryByText("Oil supply shock"), null);
    delivery.getByText("Claims data mart delivered");
    delivery.getByText(/Data room.*object type and peril/);
    delivery.getByText(/Historical archive · Campaign analytics/);
    advance();
    assert.equal(g.day, delivered);
    fireEvent.click(delivery.getByText("Continue at 4×"));
    assert.equal(store.editionDue(g), false);
    assert.equal(store.speed, 4);
    cleanup();

    // A new introduction links directly to the right portfolio even when
    // another partner was already selected on the same screen.
    const { Screen } = await import("../src/lib/screens");
    const { Partners } = await import("../src/features/partners/Partners");
    g.p.oil = g.p.climate = 0;
    store.go(Screen.Partners);
    store.selectPartner(0);
    g.offers[1].arrives = g.day + 1;
    advance();
    const offers = render(createElement(Edition));
    const partners = render(createElement(Partners));
    offers.getByText(/Sam Meijer/);
    fireEvent.click(offers.getByText("View offer"));
    assert.equal(store.screen, Screen.Partners);
    assert.equal(store.speed, 0);
    assert.equal(offers.queryByRole("dialog"), null);
    partners.getByRole("button", { name: /StudyGo/, pressed: true });
    cleanup();
  } finally {
    window.close();
  }
});
