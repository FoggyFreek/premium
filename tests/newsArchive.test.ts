import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { publicEras } from "../src/engine/eraResearch";
import { create } from "../src/engine/model";
import { HISTORY, republic } from "../src/engine/republic";
import { earlySignals } from "../src/engine/risk";

test("the news archive shows two years of claim reports in Dutch and English", async (t) => {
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
  const { render, cleanup, within } = await import("@testing-library/react");
  t.after(cleanup);
  t.after(() => window.close());
  const { HistoryArchive } = await import("../src/features/map/HistoryArchive");
  const { setLanguage, translator } = await import("../src/lib/i18n");
  t.after(() => setLanguage("en"));
  const g = create(36489);
  const before = JSON.stringify(g);
  const rep = republic(g.seed);
  const archive = (year: number) =>
    createElement(HistoryArchive, {
      g,
      rep,
      eras: publicEras(rep, g),
      stat: "crime",
      setStat() {},
      t: year,
      pub: HISTORY,
      initialArea: -1,
      setPick() {},
      close() {},
    });
  const [signal] = earlySignals(g);
  const percent = (n: number) => (n > 0 ? "+" : "−") + Math.abs(n) + "%";
  for (const [language, unit] of [
    ["en", "in one year"],
    ["nl", "in één jaar"],
  ] as const) {
    setLanguage(language);
    const title = translator("map")(signal.title);
    assert.equal(title === signal.title, language === "en");
    const ui = render(archive(HISTORY - 1));
    const clippings = ui
      .getAllByText(title)
      .map((b) => within(b.closest("article")!));
    assert.equal(clippings.length, 2);
    for (const [i, year] of [2024, 2023].entries()) {
      assert.ok(clippings[i].getByText(String(year)));
      const change = percent(signal.changes[1 - i]);
      assert.ok(clippings[i].getByText(change + " " + unit));
    }
    // Earlier years show only what was in the papers by then.
    ui.rerender(archive(HISTORY - 2));
    assert.equal(ui.getAllByText(title).length, 1);
    ui.rerender(archive(HISTORY - 3));
    assert.equal(ui.queryByText(title), null);
    ui.unmount();
  }
  assert.equal(JSON.stringify(g), before);
});
