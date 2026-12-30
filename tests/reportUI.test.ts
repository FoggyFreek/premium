import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create } from "../src/engine/model";
import { report } from "../src/engine/tick";

test("reports navigate closed years and the live ledger", async (t) => {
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
  const { AnnualReports } =
    await import("../src/features/finance/AnnualReports");
  const { Statement } = await import("../src/features/finance/Statement");
  const { Header } = await import("../src/app/Header");
  const { game } = await import("../src/stores/game");
  const { money } = await import("../src/lib/format");
  Object.assign(game, create(70));
  const ui = render(createElement(AnnualReports, { game }));
  assert.ok(ui.getByText("Annual report due 31 Dec 2025"));
  assert.ok(ui.getByText("Inflation 2025 · 0.00%"));
  assert.ok(ui.getByText("—"));
  game.reports.push(
    { ...report(game), profit: 1000 },
    { ...report(game), year: 2, profit: 1500 },
  );
  game.period = 2;
  ui.rerender(createElement(AnnualReports, { game }));
  assert.ok(ui.getByText("+" + money(500)));
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.ok(ui.getByText("Written premium"));
  assert.ok(ui.getByText("Underwriting result before reinsurance"));
  assert.ok(ui.getByText("Underwriting result after reinsurance"));
  fireEvent.change(ui.getByLabelText("Report year"), {
    target: { value: "2" },
  });
  assert.ok(ui.getByText("Annual report due 31 Dec 2027"));
  assert.ok(!ui.queryByText(/vs 2026/));
  game.office = 1;
  let visits = 0;
  const reviewOffices = () => visits++;
  ui.rerender(createElement(AnnualReports, { game, reviewOffices }));
  assert.equal(ui.queryByText("Compare locations"), null);
  game.y.premium = 100000;
  ui.rerender(createElement(AnnualReports, { game, reviewOffices }));
  fireEvent.click(ui.getByText("Compare locations"));
  assert.equal(visits, 1);
  assert.equal(game.offices[0].opens, 0);
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.ok(ui.getByText("Compare locations"));
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.equal(ui.queryByText("Compare locations"), null);
  game.lineHistory.push({
    year: 2,
    lines: game.lines,
    premium: 1000,
    costs: 250,
    items: {},
  });
  game.y.premium = 500;
  game.y.costs = 100;
  ui.rerender(createElement(Header, { show: () => {}, statement: () => {} }));
  assert.equal(
    ui.getByText("Cumulative COR").querySelector("strong")?.textContent,
    "23.3%",
  );
  ui.rerender(createElement(Statement, { focus: "costs" }));
  const cumulative = () =>
    ui.getByText("Cumulative COR").querySelector("strong")?.textContent;
  assert.equal(cumulative(), "23.3%");
  fireEvent.click(ui.getByRole("button", { name: "About Cumulative COR" }));
  assert.match(
    ui.getByRole("tooltip").textContent ?? "",
    /Reinsurance and investments are excluded/,
  );
  assert.ok(ui.getByText("Unallocated costs"));
  fireEvent.click(ui.getByText("Collapse all"));
  assert.ok(!ui.queryByText("Unallocated costs"));
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.ok(ui.getByText("2026 · Full year", { selector: "small" }));
  assert.equal(cumulative(), "25.0%");
  assert.ok(ui.getAllByText("25.0%").length >= 2);
  fireEvent.click(ui.getByText("Expand all"));
  assert.ok(ui.getByText("Unallocated costs"));
  fireEvent.click(ui.getByLabelText("Next year"));
  assert.equal(cumulative(), "23.3%");
  assert.ok(ui.getAllByText("20.0%").length >= 2);
  const later = create(72);
  while (later.period < 6) {
    later.reports.push(report(later));
    later.period++;
    later.day += 365;
  }
  ui.rerender(createElement(AnnualReports, { game: later }));
  assert.ok(ui.getByText("Inflation 2031 · 2.86%"));
  assert.ok(ui.getByText("18.4% since launch"));
  assert.ok(ui.getByText(/Bank rate cut from 3.50% to 3.00%/));
  assert.ok(ui.getByText("Strong demand since 2029"));
  assert.ok(ui.getByText("Extra claims costs · Travel & Liability +32 pp"));
  fireEvent.click(ui.getByText("Compare economic periods"));
  assert.equal(
    ui
      .getByRole("table", { name: "Economic periods" })
      .querySelectorAll("tbody tr").length,
    7,
  );
  assert.ok(
    ui.getByText("Inflation target 2% · Avg. unemployment (2030) 5.4%"),
  );
  assert.ok(
    ui.getByText(
      "Impact on expected annual returns · Tech +3.45 pp · Defence -0.10 pp",
    ),
  );
  assert.equal(
    ui.queryByText(/Rivals factor inflation|Customers are less sensitive/),
    null,
  );
  fireEvent.click(ui.getByLabelText("Previous year"));
  assert.ok(ui.getByText("Inflation 2029 · 4.07%"));
  assert.equal(ui.queryByText("2.86%"), null);
});
