import assert from "node:assert/strict";
import test from "node:test";
import { createElement, useState } from "react";
import { countryStatistics } from "../src/engine/awareness";
import { create } from "../src/engine/model";
import { published, type Family } from "../src/engine/republic";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("Country shares the year and public era between records and the bilingual economy chart", async (ctx) => {
  const win = createChartWindow();
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  const { Timeline } = await import("../src/features/map/Timeline");
  ctx.after(() => {
    cleanup();
    setLanguage("en");
    win.close();
  });
  const g = create(91);
  const before = JSON.stringify(g);
  function MapView() {
    const [stat, setStat] = useState<Family | "population">("theft");
    const [pick, setPick] = useState<number | null>(null);
    const pub = published(g.period);
    return createElement(Timeline, {
      g,
      rep: countryStatistics(g),
      stat,
      setStat,
      pub,
      t: pick ?? pub - 1,
      setPick,
      area: 2,
      mode: "year",
      setMode() {},
    });
  }
  const ui = render(createElement(MapView));
  const click = (name: string | RegExp) =>
    fireEvent.click(ui.getByRole("button", { name }));
  click("History");
  click("Economy");
  const slider = ui.getByRole("slider", {
    name: "Economic year",
  }) as HTMLInputElement;
  assert.deepEqual(
    [slider.min, slider.max, slider.value],
    ["1995", "2024", "2024"],
  );
  assert.match(slider.getAttribute("aria-valuetext")!, /Weak demand.*1.46%/);
  click(/2006–2007.*Credit squeeze/);
  assert.equal(slider.value, "2007");
  const comparison = ui.getByRole("table", {
    name: "Before and during the era",
  });
  assert.match(comparison.textContent!, /2003–2005.*3.4%.*2006–2007.*1.8%/);
  click(/^Bank rate /);
  assert.match(slider.getAttribute("aria-valuetext")!, /2007.*1.50%/);
  assert.ok(ui.getByText("Bank rate cut from 2.75% to 1.50%"));
  click(/^Sector effect/);
  const sector = ui.getByLabelText("Investment sector");
  assert.ok(ui.getByText("Credit squeeze +0.50 pp"));
  fireEvent.change(sector, { target: { value: "7" } });
  assert.match(slider.getAttribute("aria-valuetext")!, /Real estate/);
  assert.ok(ui.getByText("Bank rate +1.60 pp"));
  assert.ok(ui.getByText(/Credit squeeze.*eased price pressure/));
  assert.ok(
    ui.getByText(/Reports from this era eased price pressure in 2007, 2008/),
  );
  click(/Prices and wages/);
  assert.equal(
    ui.container.querySelectorAll(".economyPlot polyline").length,
    2,
  );
  click(/New business demand/);
  assert.match(slider.getAttribute("aria-valuetext")!, /-11.6%/);
  click(/Extra claims costs/);
  click("Next year");
  assert.match(slider.getAttribute("aria-valuetext")!, /2008.*15 pp/);
  assert.ok(ui.getByText(/Hard winters.*higher claims costs/));
  fireEvent.change(slider, { target: { value: "1995" } });
  assert.ok(
    ui.getByRole("button", { name: "Previous year" }).hasAttribute("disabled"),
  );
  assert.doesNotMatch(
    ui.container.querySelector(".economyNotes")!.textContent!,
    /unemployment/,
  );
  click("Records");
  assert.equal(
    (ui.getByLabelText("History region") as HTMLSelectElement).value,
    "2",
  );
  assert.ok(ui.getByRole("button", { name: /^1995 ·/, pressed: true }));
  assert.equal(JSON.stringify(g), before);

  g.period = 20;
  g.day = g.period * 365;
  setLanguage("nl");
  ui.rerender(createElement(MapView));
  click("Economie");
  const dutch = ui.getByRole("slider", {
    name: "Economisch jaar",
  }) as HTMLInputElement;
  assert.equal(dutch.max, "2044");
  fireEvent.change(dutch, { target: { value: "2025" } });
  assert.match(
    dutch.getAttribute("aria-valuetext")!,
    /Start.*Jaarinflatie.*0,00%/,
  );
  click(/Prijzen en lonen/);
  assert.ok(ui.getByText("100,0 / 100,0"));
  fireEvent.change(dutch, { target: { value: "2031" } });
  assert.ok(ui.getByText(/remde de prijsstijging/));
  assert.doesNotMatch(
    ui.container.textContent!,
    /2045|Extra claims costs|Strong demand/,
  );
});
