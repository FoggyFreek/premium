import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";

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
    const store = await import("../src/store");
    const { DailyPaper } = await import("../src/DailyPaper");
    const { paperDue } = await import("../src/engine/marketNews");
    store.restart(173);
    const g = store.game;
    store.dispatch({ kind: "office", city: 0 });
    store.changeSpeed(8);
    g.p.oil = g.p.climate = 365;
    g.p.minutes = 0.00001;
    advance();
    assert.equal(g.day, 1);
    advance();
    assert.equal(g.day, 1);
    const Edition = () =>
      paperDue(store.useGame()) ? createElement(DailyPaper) : null;
    const ui = render(createElement(Edition));
    assert.equal(ui.getAllByRole("dialog").length, 1);
    ui.getByText("Oil supply shock");
    ui.getByText("Climate deal");
    fireEvent.click(ui.getByText(/Continue at/));
    assert.equal(store.speed, 8);
    assert.equal(ui.queryByRole("dialog"), null);
    await new Promise((resolve) => setTimeout(resolve, 5));
    advance();
    assert.equal(g.day, 2);
    fireEvent.click(await ui.findByText("Stay paused"));
    assert.equal(store.speed, 0);
    assert.equal(paperDue(g), false);
    cleanup();
  } finally {
    window.close();
  }
});
