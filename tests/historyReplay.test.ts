import test from "node:test";
import assert from "node:assert/strict";
import { createElement, useState } from "react";
import { create, standard } from "../src/engine/model";
import { HISTORY, republic, type Family } from "../src/engine/republic";
import { createChartWindow } from "./chartWindow";

test("History opens on relevant figures, separates periods and keeps the selected era in focus", async (ctx) => {
  const win = createChartWindow();
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  const { Timeline } = await import("../src/features/map/Timeline");
  ctx.after(() => {
    cleanup();
    win.close();
  });
  for (const [seed, headline, statistic, result] of [
    [924579, "Compensation boom", "personalAccident", "+9.6%"],
    [427997, "Rush to the cities", "theft", "+16.8%"],
    [589681, "Prolonged drought", "fire", "+12.9%"],
    [782500, "Credit squeeze", "crime", "+12.2%"],
    [233388, "Loss of trust", "fraud", "-15.2%"],
  ] as const) {
    const g = create(seed);
    Object.assign(g.teams[3], { count: 1, skill: 2 });
    const rep = republic(seed);
    g.book = [0, 1];
    g.products[2] = standard(g.p, 2);
    Object.assign(g.agents[0], { line: 2, area: 0, count: 8, premium: 70 });
    Object.assign(g.agents[1], { line: 5, area: 0, count: 3, premium: 100 });
    function MapView() {
      const [stat, setStat] = useState<Family | "population">("theft");
      const [t, setT] = useState(HISTORY - 1);
      return createElement(Timeline, {
        g,
        rep,
        stat,
        t,
        pub: HISTORY,
        area: -1,
        mode: "year",
        setStat,
        setPick: (y) => setT(y ?? HISTORY - 1),
        setMode() {},
      });
    }
    const ui = render(createElement(MapView));
    const click = (name: RegExp | string) => fireEvent.click(ui.getByRole("button", { name }));
    click("History");
    const brief = () => ui.getByLabelText("Historical interpretation").textContent!;
    assert.ok(ui.getByRole("heading", { name: headline }));
    assert.equal((ui.getByLabelText("History statistic") as HTMLSelectElement).value, statistic);
    assert.ok(brief().startsWith(headline) && brief().includes(result), brief());
    assert.equal(ui.container.querySelector("details.rollingStudy")?.hasAttribute("open"), false);
    if (seed === 427997) {
      click(/Only Aurel District/);
      assert.match(brief(), /Aurel District.*36.9%.*55.23 → 75.63/);
      fireEvent.click(ui.getByText("Compare regions"));
      assert.match(
        ui.getByRole("button", { name: "Aurel District" }).closest("tr")!.textContent!,
        /55.23.*75.63.*36.9%/,
      );
      fireEvent.click(ui.getByText(/Inspect portfolio exposure.*8 of 11/));
      assert.ok(ui.getByText(/€560 annual premiums/));
      assert.ok(ui.getByRole("button", { name: /Review pricing and risk measures for Bike/ }));
      assert.ok(ui.getByRole("button", { name: /Check claims for Bike .*Aurel District/ }));
      assert.equal(ui.queryByRole("button", { name: /Check claims for Home/ }), null);
    }
    if (seed === 589681) {
      click("Floods");
      assert.match(brief(), /-17.3%.*Without 2024, the change is \+8.0%/);
      click("Fires");
      assert.doesNotMatch(brief(), /Without 2024/);
    }
    if (seed === 782500) {
      assert.match(brief(), /Only one year/);
      click("Collisions");
      assert.match(brief(), /^Credit squeeze.*-6.6%/);
    }
    if (seed === 233388) assert.match(brief(), /Potential reporting bias/);
    ui.unmount();
  }
});
