import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { defaultPlan, quotePlan } from "../src/engine/prevention";
import { campaignBenefit } from "../src/lib/campaignBenefit";
import { money } from "../src/lib/format";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("net claims forecasts use the unrounded amount and translate at render time", (t) => {
  t.after(() => setLanguage("en"));
  const amounts = [-0.01, 0, 2499.99, 2500, 14999.99, 15000];
  const labels = () => amounts.map((n) => campaignBenefit(n).label);
  setLanguage("en");
  assert.deepEqual(labels(), [
    "Negative",
    "Minimal",
    "Minimal",
    "Significant",
    "Significant",
    "Large",
  ]);
  setLanguage("nl");
  assert.deepEqual(labels(), [
    "Negatief",
    "Minimaal",
    "Minimaal",
    "Aanzienlijk",
    "Aanzienlijk",
    "Groot",
  ]);
});

test("planner and launch summary show cost and a rating without revealing projected savings", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  const { render, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Planner } = await import("../src/features/prevention/Planner");
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  const initial = defaultPlan(store.game, "road");
  const quote = quotePlan(store.game, initial);
  const ui = render(
    createElement(Planner, {
      initial,
      close: () => {},
      launched: () => {},
    }),
  );
  for (const selector of [".pvFinancial", ".pvLaunch"]) {
    const text = ui.container.querySelector(selector)!.textContent!;
    assert.match(text, /Negative/);
    assert.ok(text.includes(money(quote.total)));
    assert.equal(text.match(/€/g)?.length, 1);
  }
  assert.ok(ui.getByText("365 days"));
});
