import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create } from "../src/engine/model";
import { report } from "../src/engine/tick";

test("reports navigate closed years and the live ledger, including legacy claims", async (t) => {
  const { window } = new JSDOM("<body></body>", { url: "http://localhost/" });
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
  });
  t.after(() => window.close());
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { AnnualReports } = await import("../src/features/finance/AnnualReports");
  const { Statement } = await import("../src/features/finance/Statement");
  const { game } = await import("../src/stores/game");
  const { money } = await import("../src/lib/format");
  Object.assign(game, create(70));
  const ui = render(createElement(AnnualReports, { game }));
  assert.ok(ui.getByText("Annual report due 31 Dec 2025"));
  assert.ok(ui.getByText("—"));
  game.reports.push(
    { ...report(game), paid: undefined, profit: 1000 },
    { ...report(game), year: 2, profit: 1500 },
  );
  game.period = 2;
  ui.rerender(createElement(AnnualReports, { game }));
  assert.ok(ui.getByText("+" + money(500)));
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.ok(ui.getByText("Claims paid (legacy)"));
  fireEvent.change(ui.getByLabelText("Report year"), {
    target: { value: "2" },
  });
  assert.ok(ui.getByText("Annual report due 31 Dec 2027"));
  assert.ok(!ui.queryByText(/vs 2026/));
  game.lineHistory.push({
    year: 2,
    lines: game.lines,
    premium: 1000,
    costs: 250,
    items: {},
    estimated: false,
  });
  game.y.premium = 500;
  game.y.costs = 100;
  ui.rerender(createElement(Statement, { focus: "costs" }));
  assert.ok(ui.getByText("Recorded before itemisation"));
  fireEvent.click(ui.getByText("Collapse all"));
  assert.ok(!ui.queryByText("Recorded before itemisation"));
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.ok(ui.getByText("2026 · Full year", { selector: "small" }));
  assert.ok(ui.getAllByText("25.0%").length >= 2);
  fireEvent.click(ui.getByText("Expand all"));
  assert.ok(ui.getByText("Recorded before itemisation"));
  fireEvent.click(ui.getByLabelText("Next year"));
  assert.ok(ui.getAllByText("20.0%").length >= 2);
});
