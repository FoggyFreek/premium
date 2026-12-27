import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import {
  provinceActivity,
  recordActivity,
  watchActivity,
} from "../src/engine/activity";
import { lineTotal, M, period, timeline } from "../src/engine/analytics";
import { create, defaults, standard, world } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";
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
  const a = { area: 0, site: 0, line: 0 };
  recordActivity(g, a, "new", 10);
  const watch = watchActivity(g);
  assert.deepEqual(watch.take(3), [], "no earlier activity on opening the map");
  recordActivity(g, a, "new", 3);
  recordActivity(g, a, "new", 4);
  recordActivity(g, a, "claim", 1);
  recordActivity(g, { ...a, line: 1 }, "claim", 1);
  recordActivity(g, { ...a, area: 1, site: a.site + 1 }, "new", 2);
  const before = serializeGame(g);
  const first = watch.take(2);
  assert.equal(
    serializeGame(g),
    before,
    "displaying blips leaves the game untouched",
  );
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
});

test("province totals cover today and 30 previous days across year-end, saves and quiet days", () => {
  const g = create(51, { ...defaults, samples: 100 });
  const a = { area: 0, site: 0, line: 0 };
  const empty = { new: 0, claim: 0, renewal: 0, lapse: 0 };
  assert.deepEqual(
    provinceActivity(g),
    world.cities.map(() => empty),
  );
  for (g.day = 301; g.day <= 337; g.day++) recordActivity(g, a, "new", 12);
  assert.equal(g.activityDays!.length, 31);
  g.day = 365;
  recordActivity(g, { ...a, site: 4, line: 2 }, "new", 3);
  recordActivity(g, a, "renewal", 24);
  recordActivity(g, { ...a, area: 1, site: 1 }, "claim", 1);
  const resumed = deserializeGame(serializeGame(g));
  const watch = watchActivity(resumed);
  assert.deepEqual(watch.take(3), []);
  resumed.day = 367;
  recordActivity(resumed, { ...a, area: 3, site: 3 }, "lapse", 9);
  assert.deepEqual(provinceActivity(resumed), [
    { ...empty, new: 15, renewal: 24 },
    { ...empty, claim: 1 },
    empty,
    { ...empty, lapse: 9 },
  ]);
  assert.equal(resumed.activityDays![0].day, 337);
  resumed.day = 368;
  assert.equal(provinceActivity(resumed)[0].new, 3);
  resumed.day = 397;
  assert.equal(provinceActivity(resumed)[3].lapse, 9);
  resumed.day = 398;
  assert.deepEqual(
    provinceActivity(resumed),
    world.cities.map(() => empty),
  );
  watch.disconnect();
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
  const a = { area: 0, site: 0, line: 0 };
  assert.equal(ui.queryByText("Live activity"), null);
  assert.ok(ui.getByText("No active policies in towns or cities"));
  assert.equal(ui.container.querySelector(".legend [data-activity]"), null);
  assert.ok(ui.getByText("Last 31 days"));
  const panel = () => ui.getByRole("region", { name: "Portfolio activity" });
  const aurel = () =>
    ui.getByRole("button", { name: /^Aurel District · Events/ });
  const weights = () =>
    Array.from(
      aurel().querySelectorAll<HTMLElement>(".activityBar [data-activity]"),
      (segment) => Number(segment.style.flexGrow),
    );
  const total = () => panel().querySelector(".activityHeading b")!.textContent;
  const net = () => panel().querySelector(".activitySummary b")!.textContent;
  assert.equal(panel().querySelectorAll(".activityBar").length, 4);
  assert.deepEqual(
    Array.from(
      panel().querySelectorAll<HTMLElement>("[data-province]"),
      (node) => node.dataset.province,
    ),
    ["Saltmere", "Highfold", "Aurel", "Brennick"],
  );
  const midpoint = (kind: string) =>
    Number(
      ui.container
        .querySelector<HTMLElement>(".activityFlights")!
        .style.getPropertyValue(`--midpoint-0-${kind}`),
    );
  assert.equal(total(), "0");
  assert.deepEqual(weights(), [0, 0, 0, 0]);
  assert.equal(midpoint("claim"), 0);
  assert.equal(markers().length, 0);
  recordActivity(g, a, "new", 12);
  recordActivity(g, a, "claim", 1);
  ui.rerender(createElement(Country));
  const [sale, claim] = markers();
  assert.equal(total(), "13");
  assert.equal(net(), "+12");
  assert.deepEqual(weights(), [12, 1, 0, 0]);
  assert.deepEqual(
    Array.from(panel().querySelectorAll(".activityBreakdown > span"), (item) =>
      item.textContent?.replace(/^!/, ""),
    ),
    ["New policies 12", "Claims 1", "Renewals 0", "Customers leaving 0"],
  );
  assert.equal(
    sale.getAttribute("aria-label"),
    "Aurel · Car · New policies · 12",
  );
  assert.equal(claim.getAttribute("aria-label"), "Aurel · Car · Claims · 1");
  assert.ok(sale.querySelector("svg.lucide-car-front"));
  assert.notEqual(sale.style.fontSize, claim.style.fontSize);
  const flights = [sale, claim].map((item) => item.parentElement!);
  assert.equal(midpoint("new"), 6 / 13);
  assert.equal(midpoint("claim"), 12.5 / 13);
  assert.match(
    flights[0].style.getPropertyValue("--target-y"),
    /--midpoint-0-new/,
  );
  assert.match(
    flights[1].style.getPropertyValue("--target-y"),
    /--midpoint-0-claim/,
  );
  assert.deepEqual(
    flights.map((item) => item.style.getPropertyValue("--center")),
    ["50%", "-50%"],
  );
  let arrivals = 0;
  const segment = aurel().querySelector(
    '.activityBar [data-activity="claim"]',
  )!;
  Object.assign(segment, {
    getAnimations: () => (arrivals ? [{}] : []),
    animate: () => arrivals++,
  });
  fireEvent.animationEnd(sale);
  assert.equal(arrivals, 0, "the product's fade does not pulse the segment");
  assert.equal(markers().length, 2, "the first fade leaves the row intact");
  fireEvent.animationEnd(flights[1]);
  fireEvent.animationEnd(flights[1]);
  assert.equal(arrivals, 1, "simultaneous arrivals share a pulse");
  fireEvent.click(ui.getByRole("button", { name: "Population + 1" }));
  const overlay = ui.getByRole("checkbox", {
    name: "Your policies",
    checked: true,
  });
  fireEvent.click(ui.getByRole("radio", { name: "Burglary" }));
  assert.equal(markers().length, 2);
  assert.ok(panel());
  fireEvent.click(overlay);
  assert.equal(markers().length, 0);
  assert.equal(ui.queryByRole("region", { name: "Portfolio activity" }), null);
  assert.equal(ui.queryByText("Last 31 days"), null);
  fireEvent.click(ui.getByRole("radio", { name: "Population" }));
  recordActivity(g, a, "renewal", 24);
  recordActivity(g, a, "lapse", 12);
  ui.rerender(createElement(Country));
  assert.equal(markers().length, 0);
  fireEvent.click(overlay);
  assert.equal(markers().length, 0);
  assert.equal(total(), "49");
  assert.deepEqual(weights(), [12, 1, 24, 12]);
  assert.equal(midpoint("renewal"), 25 / 49);
  assert.equal(net(), "0");
  assert.match(panel().textContent!, /Customers leaving 12/);
  fireEvent.click(ui.getByRole("button", { name: "Demographics" }));
  recordActivity(g, { ...a, site: 3, area: 3 }, "claim", 98);
  ui.rerender(createElement(Country));
  assert.equal(markers().length, 1);
  assert.equal(total(), "147");
  assert.equal(midpoint("renewal"), 25 / 98);
  assert.equal(
    aurel().querySelector<HTMLElement>(".activityBar")!.style.height,
    "50%",
  );
  const claims = () =>
    panel().querySelector('.activityBreakdown [data-activity="claim"] b')!
      .textContent;
  fireEvent.click(aurel());
  assert.equal(aurel().getAttribute("aria-pressed"), "true");
  assert.equal(claims(), "1");
  fireEvent.click(aurel());
  assert.equal(claims(), "99");
  assert.equal(
    markers()[0].parentElement!.style.getPropertyValue("--target-x"),
    "var(--bar-3-x)",
  );
  assert.match(
    markers()[0].parentElement!.style.getPropertyValue("--target-y"),
    /--midpoint-3-claim/,
  );
  fireEvent.animationEnd(markers()[0]);
  assert.equal(
    markers().length,
    0,
    "the last fade clears the batch even without travel",
  );
  assert.ok(panel());
});
