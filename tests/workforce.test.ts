import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";

test("workforce explains department effects and professional development on hover or activation", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Workforce } = await import("../src/features/workforce/Workforce");
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  const ui = render(createElement(Workforce));
  const select = (name: string) => {
    fireEvent.click(ui.getByRole("button", { name }));
    ui.getByRole("button", { name, pressed: true });
    ui.getByRole("heading", { name: new RegExp("^" + name) });
    assert.equal(ui.container.querySelectorAll(".box").length, 1);
  };
  ui.getByRole("button", { name: "Departments", pressed: true });
  for (const [label, expected] of [
    ["recruitment and dismissal costs", /7 days.*30 days.*one-time.*payroll/],
    ["Base hiring skill", /Talent 4 across all teams/],
    ["Output", /100%.*skill 3\/5.*sick leave/],
    ["Investment team", /After 30 days.*advice.*forecasts/],
    ["Underwriting", /reducing claim frequency by 10%/],
    [
      "Customer service",
      /complaints.*every month.*reputation.*broker fees.*renew/,
    ],
    ["Compliance", /partner commissions.*complaints.*regulatory action/],
  ] as const) {
    const button = ui.getByRole("button", { name: "About " + label });
    fireEvent.click(button);
    assert.match(ui.getByRole("tooltip").textContent!, expected);
    fireEvent.click(button);
  }
  ui.getByRole("columnheader", { name: "Effects" });
  const rows = ui.container.querySelectorAll(".departmentEffects");
  assert.equal(rows.length, store.game.teams.length);
  for (const row of rows) {
    assert.ok(row.querySelector("button"));
    for (const effect of row.querySelectorAll("button"))
      assert.doesNotMatch(effect.getAttribute("aria-label")!, /[0-9%€]/);
  }
  assert.equal(rows[4].querySelectorAll(".bad").length, 4);
  const outputs = ui.container.querySelectorAll('td[data-label="Output"]');
  assert.equal(outputs[4].textContent, "—");
  assert.ok(!outputs[4].classList.contains("bad"));
  const complaints = ui.getByRole("button", { name: "About More complaints" });
  fireEvent.pointerOver(complaints, { pointerType: "mouse" });
  assert.equal(ui.getByRole("tooltip").textContent, "More complaints");
  fireEvent.pointerOut(complaints, { pointerType: "mouse" });
  fireEvent.click(ui.getByTitle("Hire for Customer service"));
  // Skill 4 and first-day onboarding, relative to the department's own base.
  assert.equal(outputs[4].textContent, "90%");
  const service = store.game.teams[4];
  service.onboarding[0] = 0;
  service.sick = 0.1;
  ui.rerender(createElement(Workforce));
  assert.equal(outputs[4].textContent, "108%");
  assert.equal(rows[4].querySelectorAll(".good").length, 4);
  for (const detail of [
    "Reduces complaints",
    "Encourages direct renewals",
    "Reduces broker fees",
    "Gains reputation",
  ])
    ui.getByRole("button", { name: "About " + detail });
  fireEvent.click(ui.getByTitle("Dismiss an employee from Customer service"));
  assert.equal(outputs[4].textContent, "—");
  assert.equal(rows[4].querySelectorAll(".bad").length, 4);
  select("Legal handling");
  const legalHelp = ui.getByRole("button", { name: "About Legal handling" });
  fireEvent.click(legalHelp);
  assert.match(
    ui.getByRole("tooltip").textContent!,
    /External jurists take any overflow/,
  );
  fireEvent.click(legalHelp);
  fireEvent.click(ui.getByRole("button", { name: "In-house" }));
  assert.equal(store.game.rules.legal, 2);
  assert.match(ui.container.textContent!, /Hire a jurist or switch/);
  select("Departments");
  fireEvent.click(ui.getByTitle("Hire for Jurists"));
  assert.equal(store.game.teams[9].count, 1);
  assert.equal(
    ui.container
      .querySelectorAll(".departmentEffects")[9]
      .querySelectorAll(".good").length,
    2,
  );
  select("Legal handling");
  fireEvent.click(ui.getByRole("button", { name: "Outsourced" }));
  select("Departments");
  assert.equal(
    ui.container
      .querySelectorAll(".departmentEffects")[9]
      .querySelectorAll(".good").length,
    0,
  );
  select("Legal handling");
  assert.doesNotMatch(ui.container.textContent!, /Hire a jurist or switch/);
  fireEvent.click(ui.getByRole("button", { name: "Hybrid" }));
  assert.equal(store.game.rules.legal, 1);
  select("Departments");
  const label = "Alert on high sick leave (>10%)";
  const workloadLabel = "Alert on high workload for 2 consecutive weeks";
  const workload = ui.getByRole("button", { name: workloadLabel });
  assert.equal(workload.closest("th")?.textContent, "Workload");
  assert.equal(workload.title, workloadLabel);
  assert.equal(workload.getAttribute("aria-pressed"), "false");
  fireEvent.click(workload);
  assert.equal(workload.getAttribute("aria-pressed"), "true");
  const bell = ui.getByRole("button", { name: label });
  assert.equal(bell.closest("th")?.textContent, "Sick leave");
  assert.equal(bell.title, label);
  assert.equal(bell.getAttribute("aria-pressed"), "true");
  fireEvent.click(bell);
  assert.equal(bell.getAttribute("aria-pressed"), "false");
  fireEvent.click(bell);
  select("Professional development");
  const help = ui.getByRole("button", {
    name: "About Professional development",
  });
  assert.equal(ui.queryByRole("tooltip"), null);
  assert.ok(ui.getByRole("slider", { name: "Annual training per employee" }));
  assert.match(ui.container.textContent!, /€15,000/);
  const maintain = ui.getByRole("button", { name: /Maintain skill/ });
  fireEvent.click(maintain);
  assert.equal(store.game.rules.training, 15000);
  assert.equal(maintain.hasAttribute("disabled"), true);
  assert.match(ui.container.textContent!, /0\.00 \/ year/);
  fireEvent.pointerOver(help, { pointerType: "mouse" });
  const tip = ui.getByRole("tooltip");
  assert.equal(help.getAttribute("aria-describedby"), tip.id);
  assert.match(tip.textContent!, /1 point per year/);
  assert.match(tip.textContent!, /skill 5/);
  fireEvent.pointerOut(help, { pointerType: "mouse" });
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.click(help);
  assert.ok(ui.getByRole("tooltip"));
  fireEvent.keyDown(help, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
});
