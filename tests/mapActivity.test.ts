import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import {
  activityByProduct,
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
      day: g.day,
      site: a.site,
      items: [
        { kind: "new", line: a.line, count: 7 },
        { kind: "claim", line: a.line, count: 1 },
      ],
    },
    {
      day: g.day,
      site: a.site + 1,
      items: [{ kind: "new", line: a.line, count: 2 }],
    },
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
  assert.deepEqual(provinceActivity(resumed, 0)[0], {
    ...empty,
    new: 12,
    renewal: 24,
  });
  assert.equal(activityByProduct(resumed, 0)[2], 3);
  resumed.day = 368;
  assert.equal(activityByProduct(resumed, 0)[0], 24);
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

test("activity without product detail stays in the overall total only", () => {
  const g = create(51, { ...defaults, samples: 100 });
  const a = { area: 0, site: 0, line: 0 };
  recordActivity(g, a, "new", 10);
  delete g.activityDays![0].byLine;
  recordActivity(g, a, "new", 4);
  assert.equal(provinceActivity(g)[0].new, 14);
  assert.equal(provinceActivity(g, 0)[0].new, 4);
  assert.equal(activityByProduct(g, 0)[world.lines.length], 10);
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
  g.day = 1;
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
  assert.equal(arrivals, 0, "rising above the pin does not pulse the segment");
  assert.equal(markers().length, 2);
  g.day = 7;
  ui.rerender(createElement(Country));
  assert.equal(flights[1].hasAttribute("data-flying"), false);
  g.day = 8;
  ui.rerender(createElement(Country));
  assert.equal(flights[1].hasAttribute("data-flying"), true);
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
  g.day = 15;
  ui.rerender(createElement(Country));
  fireEvent.animationEnd(markers()[0]);
  assert.equal(
    markers().length,
    0,
    "the last fade clears the batch even without travel",
  );
  assert.ok(panel());
  fireEvent.click(ui.getByRole("button", { name: "Layers + 1" }));
  fireEvent.click(ui.getByRole("checkbox", { name: "Your policies" }));
  assert.equal(ui.queryByRole("region", { name: "Portfolio activity" }), null);
  ui.rerender(createElement(Country, { portfolio: true }));
  assert.ok(
    panel().querySelector('.activityBreakdown [data-activity="lapse"]'),
  );
  assert.ok(ui.getByRole("button", { name: "Demographics", pressed: false }));
});

test("province blips merge by product and kind and leave independently after seven quiet days", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { ProvinceActivity } =
    await import("../src/features/map/ActivityBlips");
  const { republic } = await import("../src/engine/republic");
  const g = create(51, { ...defaults, samples: 100 });
  const a = { area: 0, site: 0, line: 0 };
  const layer = () =>
    createElement(ProvinceActivity, {
      g,
      sites: republic(g.seed).sites,
      line: -1,
      setLine: () => {},
    });
  const ui = render(layer());
  const markers = () =>
    Array.from(ui.container.querySelectorAll<HTMLElement>(".activityBlip"));
  g.day = 1;
  recordActivity(g, a, "new", 3);
  ui.rerender(layer());
  const [sale] = markers();
  const pin = sale.parentElement!;
  let bumps = 0;
  Object.assign(sale, {
    animate: () => {
      bumps++;
      return { cancel() {} };
    },
  });
  const lift = (flight: HTMLElement) =>
    Number(flight.style.getPropertyValue("--lift"));
  assert.equal(lift(pin), 0);
  for (g.day = 2; g.day <= 6; g.day++) {
    const before = sale.textContent;
    const previousLift = lift(pin);
    if (g.day === 3) recordActivity(g, a, "claim", 1);
    if (g.day !== 4) recordActivity(g, a, "new", 2);
    ui.rerender(layer());
    assert.equal(markers()[0], sale);
    assert.equal(
      sale.textContent,
      before,
      "the running count waits for contact",
    );
    assert.equal(
      lift(pin),
      previousLift,
      "no tick until a drop reaches the blip",
    );
    const drops = ui.container.querySelectorAll(".activityDrop");
    assert.equal(drops.length, g.day === 4 ? 0 : 1);
    if (g.day !== 4) {
      const drop = drops[0];
      assert.equal(drop.textContent, "2");
      assert.equal(drop.closest(".activityFlight"), pin);
      ui.rerender(layer());
      assert.equal(
        pin.querySelector(".activityDrop"),
        drop,
        "same drop while paused",
      );
      fireEvent.animationEnd(drop.parentElement!);
      assert.equal(pin.querySelector(".activityDrop"), null);
      assert.equal(sale.textContent, String(Number(before) + 2));
    }
    assert.equal(pin.hasAttribute("data-flying"), false);
    if (g.day === 4)
      assert.equal(lift(pin), previousLift, "quiet days hold still");
    else assert.ok(lift(pin) > previousLift);
    if (g.day >= 3)
      assert.equal(
        lift(markers()[1].parentElement!),
        0,
        "sales do not lift claims",
      );
  }
  const lastLift = lift(pin);
  assert.equal(sale.textContent, "11");
  assert.equal(bumps, 4, "only increases bump the existing marker");
  ui.rerender(layer());
  assert.equal(bumps, 4, "no repeat when paused");

  // Locations in one province contribute distinct drops to a single counter.
  const easton = { ...a, site: 15 };
  const venn = { ...a, site: 11 };
  const wick = { ...a, area: 1, site: 7 };
  g.day = 8;
  recordActivity(g, easton, "new", 4);
  recordActivity(g, easton, "new", 3);
  recordActivity(g, venn, "new", 2);
  recordActivity(g, wick, "new", 5);
  recordActivity(g, { ...a, line: 3 }, "new", 8);
  ui.rerender(layer());
  const [same, claim, travel, other] = markers();
  assert.equal(markers().length, 4);
  assert.equal(same, sale);
  assert.equal(sale.textContent, "11");
  assert.equal(travel.textContent, "8");
  assert.equal(pin.hasAttribute("data-flying"), false);
  assert.equal(other.closest(".activityRow")?.getAttribute("data-area"), "1");
  const incoming = Array.from(
    pin.querySelectorAll<HTMLElement>(".activityDropPath"),
  );
  assert.deepEqual(
    incoming.map((d) => [d.dataset.site, d.textContent]),
    [
      ["15", "7"],
      ["11", "2"],
    ],
  );
  assert.equal(
    other.parentElement!.querySelector(".activityDrop")?.textContent,
    "5",
  );
  fireEvent.animationEnd(incoming[1]);
  assert.equal(sale.textContent, "13");
  const small = lift(pin) - lastLift;
  fireEvent.animationEnd(incoming[0]);
  assert.equal(sale.textContent, "20");
  assert.ok(lift(pin) - lastLift - small > small && small > 0);
  fireEvent.animationEnd(
    other.parentElement!.querySelector(".activityDropPath")!,
  );
  assert.equal(other.textContent, "5");
  assert.equal(ui.container.querySelector(".activityDrop"), null);

  g.day = 9;
  ui.rerender(layer());
  const flying = (m: HTMLElement) =>
    m.parentElement!.hasAttribute("data-flying");
  assert.equal(flying(claim), false);
  g.day = 10;
  ui.rerender(layer());
  assert.deepEqual(
    markers().filter(flying),
    [claim],
    "a sale does not keep a claim alive",
  );
  fireEvent.animationEnd(claim);
  assert.deepEqual(markers(), [sale, travel, other]);

  g.day = 14;
  recordActivity(g, easton, "new", 2);
  ui.rerender(layer());
  fireEvent.animationEnd(pin.querySelector(".activityDropPath")!);
  g.day = 15;
  ui.rerender(layer());
  assert.deepEqual(
    markers().filter(flying),
    [travel, other],
    "product and province timers are independent",
  );
  fireEvent.animationEnd(travel);
  fireEvent.animationEnd(other);
  assert.deepEqual(markers(), [sale]);
  g.day = 20;
  ui.rerender(layer());
  assert.equal(flying(sale), false);
  g.day = 21;
  ui.rerender(layer());
  assert.equal(flying(sale), true);
  assert.equal(sale.textContent, "22");
  g.day = 22;
  recordActivity(g, a, "new", 9);
  ui.rerender(layer());
  const fresh = markers()[1];
  assert.equal(sale.textContent, "22");
  assert.equal(fresh.textContent, "9");
  assert.equal(lift(fresh.parentElement!), 0);
  fireEvent.animationEnd(sale);
  assert.deepEqual(markers(), [fresh]);
});

test("fast-forward preserves arrivals on the seventh day and splits totals after seven empty days", async () => {
  const { advanceBlips } = await import("../src/features/map/provinceBlips");
  const { republic } = await import("../src/engine/republic");
  const g = create(51, { ...defaults, samples: 100 });
  const a = { area: 0, site: 0, line: 0 };
  const watch = watchActivity(g);
  for (const [day, site, count] of [
    [1, 0, 3],
    [8, 15, 4],
    [16, 11, 7],
  ]) {
    g.day = day;
    recordActivity(g, { ...a, site }, "new", count);
  }
  const blips = advanceBlips(
    [],
    watch.take(Infinity),
    republic(g.seed).sites,
    g.day,
    850,
  );
  assert.deepEqual(
    blips.map((b) => [b.count, b.last, b.duration, b.drops.length]),
    [
      [7, 8, 850, 0],
      [7, 16, undefined, 1],
    ],
  );
  watch.disconnect();
});

test("one product filter updates the map, activity and flights while tooltips compare all products", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { Country } = await import("../src/features/map/Country");
  const store = await import("../src/stores/game");
  store.restart(51);
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  const g = store.game;
  const [car, travel] = g.agents;
  Object.assign(car, { area: 0, site: 0, line: 0, count: 15 });
  Object.assign(travel, { area: 0, site: 0, line: 3, count: 7 });
  g.book.push(car.id, travel.id);
  recordActivity(g, car, "new", 15);
  recordActivity(g, travel, "renewal", 7);
  const ui = render(createElement(Country));
  const filter = ui.getByRole("combobox", { name: "Policy product" });
  const city = ui.container.querySelector(".site.city")!;
  const province = ui.container.querySelector('[data-province="Aurel"]')!;
  const count = () => city.querySelector(".policyCount")?.textContent;
  assert.equal(count(), "22");
  fireEvent.pointerEnter(province.querySelector(".activityBar")!);
  const tip = ui.getByRole("tooltip");
  assert.ok(tip.querySelector(".policyPie"));
  assert.match(tip.textContent!, /Car.*15.*68%.*Travel.*7.*32%/);
  fireEvent.pointerLeave(province);
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.click(province);
  assert.ok(ui.getByRole("tooltip"));
  fireEvent.blur(province);
  fireEvent.change(filter, { target: { value: "3" } });
  assert.equal(province.getAttribute("aria-pressed"), "true");
  assert.equal(province.querySelector(".activityVolume")?.textContent, "7");
  assert.equal(count(), "7");
  fireEvent.focus(province);
  assert.match(
    ui.getByRole("tooltip").querySelector("[aria-current]")!.textContent!,
    /Travel.*7/,
  );
  fireEvent.keyDown(province, { key: "Escape" });
  assert.equal(ui.queryByRole("tooltip"), null);
  fireEvent.pointerEnter(city.querySelector(".policyBar")!);
  assert.match(ui.getByRole("tooltip").textContent!, /Car.*15.*Travel.*7/);
  fireEvent.pointerLeave(city);
  recordActivity(g, car, "claim", 3);
  recordActivity(g, travel, "lapse", 2);
  ui.rerender(createElement(Country));
  assert.equal(ui.container.querySelectorAll(".activityBlip").length, 1);
  assert.equal(
    ui.container.querySelector(".activityNet.loss")?.textContent,
    "-2",
  );
  fireEvent.change(filter, { target: { value: "1" } });
  assert.equal(count(), undefined);
  assert.equal(ui.container.querySelector(".activityBlip"), null);
  fireEvent.change(filter, { target: { value: "-1" } });
  assert.equal(count(), "22");
  assert.equal(province.querySelector(".activityVolume")?.textContent, "27");
});
