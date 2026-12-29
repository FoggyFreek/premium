import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { hazardImpact } from "../src/engine/impact";
import { events } from "../src/engine/model";
import { bind } from "../src/engine/reinsurance";
import { grouped, money } from "../src/lib/format";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("disaster stats use reported losses and only the cover in force at onset", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  t.after(() => setLanguage("en"));
  const { game: g } = await import("../src/stores/game");
  const { ResponseOptions } = await import("../src/features/news/Decisions");
  const card = {
    type: events.cards.findIndex((spec) => spec.emergency),
    id: 1,
    title: "Motorway pile-up",
    day: 365,
    due: 370,
    hazard: -1,
  };
  g.day = card.day;
  g.active.push({
    kind: "pileup",
    incident: card.title,
    hazard: card.hazard,
    area: 0,
    end: 372,
    sites: [0],
  });
  g.book = [0, 1, 2];
  Object.assign(g.agents[0], { line: 4, site: 0, count: 1234 });
  Object.assign(g.agents[1], { line: 4, site: 1, count: 50 });
  Object.assign(g.agents[2], { line: 5, site: 0, count: 50 });
  g.impact.current.hazards[-1] = {
    ...hazardImpact(card.title),
    claims: 7,
    gross: 12345,
  };
  g.annual = 100000;
  g.reinsurance.next = { xl: 6, stop: 95 };
  const response = () => createElement(ResponseOptions, { card });
  const ui = render(response());
  const stats = () =>
    Array.from(ui.container.querySelectorAll("dt"), (term) => [
      term.textContent,
      term.nextElementSibling?.textContent,
    ]);
  assert.deepEqual(stats(), [
    ["Exposed policies", grouped(1234)],
    ["Claims in queue", "0"],
    ["Claims reported", "7"],
    ["Gross claims", money(12345)],
  ]);
  assert.doesNotMatch(ui.container.textContent!, /XL|stop-loss|retention/i);

  g.day++;
  g.period++;
  bind(g);
  ui.rerender(response());
  assert.equal(stats().length, 4);
  card.day = g.day;
  ui.rerender(response());
  assert.deepEqual(stats().slice(4), [
    ["Event XL retention", money(6000)],
    ["Stop-loss retention", money(95000)],
  ]);
  fireEvent.click(ui.getByRole("button", { name: "About Event XL retention" }));
  assert.match(ui.getByRole("tooltip").textContent!, /share one retention/);

  g.reinsurance.next = { xl: 0, stop: 95 };
  bind(g);
  setLanguage("nl");
  ui.rerender(response());
  assert.doesNotMatch(ui.container.textContent!, /XL/);
  assert.deepEqual(stats(), [
    ["Blootgestelde polissen", grouped(1234)],
    ["Claims in wachtrij", "0"],
    ["Gemelde claims", "7"],
    ["Bruto claims", money(12345)],
    ["Eigen behoud stop-loss", money(95000)],
  ]);

  // The remaining policies are at another site or in an unaffected line.
  g.book = [1, 2];
  ui.rerender(response());
  assert.equal(stats()[0][1], "0");
  assert.deepEqual(
    Array.from(
      ui.container.querySelectorAll(".responseOptions > button:enabled"),
      (button) => button.firstChild?.textContent,
    ),
    ["Advies geven"],
  );
  assert.equal(
    ui.container.querySelectorAll(".responseOptions > button:disabled").length,
    3,
  );
});
