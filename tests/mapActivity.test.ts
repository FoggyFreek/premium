import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import { recordActivity, watchActivity } from "../src/engine/activity";
import { lineTotal, M, period, timeline } from "../src/engine/analytics";
import { create, defaults, standard, world } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { serializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

test("activity counts agree with the book and reported claims, including delegated business", () => {
  const g = create(211);
  const watch = watchActivity(g);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  act(g, { kind: "staff", team: 1, delta: 4 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  tick(g);
  assert.ok(
    act(g, { kind: "accept", id: 0, services: { accept: true, claims: true } }),
  );
  for (let day = 1; day < 400; day++) tick(g);
  const counts = world.lines.map(() => ({
    new: 0,
    renewal: 0,
    lapse: 0,
    claim: 0,
  }));
  for (const { items } of watch.take(Infinity))
    for (const { kind, line, count } of items) counts[line][kind] += count;
  const months = timeline(g);
  assert.ok(counts.some((c) => c.new && c.renewal && c.lapse && c.claim));
  counts.forEach((row, line) => {
    const totals = period(months, (m) => lineTotal(m, line));
    assert.deepEqual(row, {
      new: totals[M.added],
      renewal: g.lineHistory[0].lines[line].renewals + g.lines[line].renewals,
      lapse: totals[M.lapsed],
      claim: totals[M.claims],
    });
  });
  watch.disconnect();
});

test("only pending events with the same settlement, product and kind combine", () => {
  const g = create(51, { ...defaults, samples: 100 });
  const a = { site: 0, line: 0 };
  const before = serializeGame(g);
  recordActivity(g, a, "new", 10);
  const watch = watchActivity(g);
  assert.deepEqual(watch.take(3), [], "no earlier activity on opening the map");
  recordActivity(g, a, "new", 3);
  recordActivity(g, a, "new", 4);
  recordActivity(g, a, "claim", 1);
  recordActivity(g, { ...a, line: 1 }, "claim", 1);
  recordActivity(g, { ...a, site: a.site + 1 }, "new", 2);
  const first = watch.take(2);
  assert.deepEqual(first, [
    {
      site: a.site,
      items: [
        { kind: "new", line: a.line, count: 7 },
        { kind: "claim", line: a.line, count: 1 },
      ],
    },
    { site: a.site + 1, items: [{ kind: "new", line: a.line, count: 2 }] },
  ]);
  recordActivity(g, a, "claim", 1);
  assert.deepEqual(
    watch.take(2)[0].items.map((e) => e.line),
    [1, a.line],
  );
  assert.deepEqual(watch.take(2), []);
  watch.disconnect();
  recordActivity(g, a, "lapse", 7);
  assert.deepEqual(watch.take(2), []);
  assert.equal(serializeGame(g), before);
});

test("Your policies controls live blips across statistics without replaying missed events", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  Object.assign(w.document, { fonts: { load: () => new Promise(() => {}) } });
  Object.assign(w, { innerWidth: 1440, matchMedia: () => new w.EventTarget() });
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { Country } = await import("../src/features/map/Country");
  const store = await import("../src/stores/game");
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  const g = store.game;
  const ui = render(createElement(Country));
  const markers = () =>
    ui.container.querySelectorAll<HTMLElement>(".activityBlip");
  const a = { site: 0, line: 0 };
  assert.ok(ui.getByText("Live activity"));
  assert.equal(markers().length, 0);
  recordActivity(g, a, "new", 12);
  recordActivity(g, a, "claim", 1);
  ui.rerender(createElement(Country));
  const [sale, claim] = markers();
  assert.equal(
    sale.getAttribute("aria-label"),
    "Aurel · Car · New policies · 12",
  );
  assert.equal(claim.getAttribute("aria-label"), "Aurel · Car · Claims · 1");
  assert.ok(sale.querySelector("svg.lucide-car-front"));
  assert.notEqual(sale.style.fontSize, claim.style.fontSize);
  fireEvent.click(ui.getByRole("button", { name: "Population + 1" }));
  const overlay = ui.getByRole("checkbox", {
    name: "Your policies",
    checked: true,
  });
  fireEvent.click(ui.getByRole("radio", { name: "Burglary" }));
  assert.equal(markers().length, 2);
  assert.ok(ui.getByText("Live activity"));
  fireEvent.click(overlay);
  assert.equal(markers().length, 0);
  assert.equal(ui.queryByText("Live activity"), null);
  fireEvent.click(ui.getByRole("radio", { name: "Population" }));
  recordActivity(g, a, "lapse", 12);
  ui.rerender(createElement(Country));
  assert.equal(markers().length, 0);
  fireEvent.click(overlay);
  assert.equal(markers().length, 0);
  fireEvent.click(ui.getByRole("button", { name: "Demographics" }));
  recordActivity(g, a, "claim", 1);
  ui.rerender(createElement(Country));
  assert.equal(markers().length, 1);
  assert.ok(ui.getByText("Live activity"));
});
