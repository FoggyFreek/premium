import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";

test("the atlas selects a province only on a land click, including after panning and zooming", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  // Keep the Pixi canvas unmounted while exercising the real atlas controls.
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  Object.assign(w.document, { fonts: { load: () => new Promise(() => {}) } });
  Object.assign(w, { matchMedia: () => new w.EventTarget() });
  Object.assign(w.HTMLElement.prototype, {
    setPointerCapture() {},
    getBoundingClientRect: () => new w.DOMRect(80, 60, 1200, 800),
  });
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { Country } = await import("../src/features/map/Country");
  const ui = render(createElement(Country));
  assert.equal(
    ui.container.querySelector(".layerButtons [aria-expanded]")?.textContent,
    "Population + 1",
    "a new game starts with Population and one overlay",
  );
  let terrain = ui.container.querySelector(".terrain")!;
  const selection = () =>
    w.document.querySelector(".sitePanel h2")?.textContent?.trim();
  const pointer = (x: number, y: number) => ({
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientX: x + 80,
    clientY: y + 60,
  });
  function clickLand(x: number, y: number) {
    fireEvent.pointerDown(terrain, pointer(x, y));
    fireEvent.pointerUp(terrain, pointer(x, y));
  }
  clickLand(620, 440);
  assert.equal(selection(), "Aurel District");
  clickLand(940, 235);
  assert.equal(
    selection(),
    "Aurel District",
    "the map opens fully zoomed out, leaving this point offshore",
  );

  // At 1x, pull Brennick (842, 235) clear of the right panel.
  fireEvent.click(ui.getByTitle("Zoom in"));
  clickLand(940, 235);
  assert.equal(selection(), "Brennick");
  clickLand(620, 440);
  fireEvent.pointerDown(terrain, pointer(700, 400));
  fireEvent.pointerMove(terrain, { ...pointer(400, 400), buttons: 1 });
  fireEvent.pointerUp(terrain, pointer(400, 400));
  assert.equal(selection(), "Aurel District", "panning keeps the panel open");
  clickLand(542, 235);
  assert.equal(selection(), "Brennick");
  fireEvent.click(ui.getByTitle("Fit country"));
  clickLand(620, 440);
  assert.equal(selection(), "Aurel District", "fit resets the horizontal pan");

  clickLand(940, 235);
  assert.equal(selection(), "Aurel District", "fit returns to the widest view");
  fireEvent.click(ui.getByTitle("Zoom out"));
  clickLand(862, 273);
  assert.equal(selection(), "Brennick", "the wider view is capped");
  fireEvent.click(ui.getByTitle("Fit country"));
  clickLand(620, 440);
  assert.equal(selection(), "Aurel District");

  assert.equal(ui.queryByRole("group", { name: "Statistics area" }), null);
  const city = ui.getByRole("button", { name: "Aurel" });
  fireEvent.click(city);
  assert.equal(selection(), "Aurel");
  clickLand(620, 440);
  assert.equal(selection(), "Aurel District");

  const town = ui.container.querySelector(".site.town")!;
  fireEvent.pointerDown(town, pointer(400, 200));
  fireEvent.pointerUp(town, pointer(400, 200));
  assert.equal(
    selection(),
    "Aurel District",
    "marker presses bypass province selection",
  );
  fireEvent.click(town);
  assert.equal(selection(), town.getAttribute("aria-label"));

  fireEvent.click(ui.getByTitle("Zoom in"));
  fireEvent.click(ui.getByTitle("Zoom in"));
  fireEvent.pointerDown(terrain, pointer(400, 200));
  fireEvent.pointerMove(terrain, { ...pointer(700, 200), buttons: 1 });
  fireEvent.pointerUp(terrain, pointer(700, 200));
  assert.equal(
    selection(),
    town.getAttribute("aria-label"),
    "dragging only pans",
  );
  // At 1.3x with a 300px pan, the point (400, 200) is now at (640, 140).
  clickLand(640, 140);
  assert.equal(selection(), "Highfold");

  const layers = () =>
    w.document.querySelector(".layerButtons [aria-expanded]")!;
  fireEvent.click(layers());
  fireEvent.click(
    ui.getByRole("checkbox", { name: "Your policies", checked: true }),
  );
  fireEvent.click(ui.getByRole("radio", { name: "Burglary" }));
  fireEvent.click(ui.getByRole("checkbox", { name: "Flood plains" }));
  ui.unmount();
  const returned = render(createElement(Country));
  assert.equal(layers().textContent, "Burglary + 1");
  fireEvent.click(layers());
  assert.ok(
    returned.getByRole("checkbox", { name: "Flood plains", checked: true }),
  );
  assert.ok(
    returned.getByRole("checkbox", { name: "Your policies", checked: false }),
  );
  returned.unmount();

  const store = await import("../src/stores/game");
  store.restart(store.game.seed);
  const fresh = render(createElement(Country));
  assert.equal(layers().textContent, "Population + 1");
  fireEvent.click(layers());
  assert.ok(
    fresh.getByRole("checkbox", { name: "Your policies", checked: true }),
  );

  // Each response moves the centre to the next disaster, including incident IDs.
  terrain = fresh.container.querySelector(".terrain")!;
  const { events } = await import("../src/engine/model");
  const g = store.game;
  g.office = 0;
  for (const [area, hazard] of [
    [1, 0],
    [2, -1],
  ]) {
    g.active.push({
      hazard,
      area,
      sites: [area],
      kind: hazard === 0 ? "fire" : "pileup",
      end: 7,
    });
    g.cards.push({
      id: ++g.serial,
      hazard,
      type: events.cards.findIndex((c) => c.emergency),
      day: 0,
      due: 3,
      title: "Emergency",
    });
  }
  fresh.rerender(createElement(Country));
  assert.equal(layers().getAttribute("aria-expanded"), "false");
  const affected = () =>
    fresh.container
      .querySelector("[data-affected]")
      ?.getAttribute("aria-label");
  assert.equal(affected(), "Brennick");
  clickLand(600, 400);
  assert.equal(selection(), "Brennick");
  g.cards.shift();
  fresh.rerender(createElement(Country));
  assert.equal(selection(), undefined);
  assert.equal(affected(), "Highfold");
  clickLand(600, 400);
  assert.equal(selection(), "Highfold");
  g.cards.shift();
  fresh.rerender(createElement(Country));
  assert.equal(affected(), undefined);
  // Answering the last card leaves the animation running for the active days.
  const ink = fresh.container.querySelector("canvas.disasterInk");
  assert.ok(ink);
  clickLand(600, 400);
  assert.equal(selection(), "Highfold");

  // A muted event has already taken the default answer on arrival.
  g.active = [
    ...g.active,
    { hazard: 2, area: 3, sites: [3], kind: "storm", end: 7 },
  ];
  fresh.rerender(createElement(Country));
  clickLand(600, 400);
  assert.equal(selection(), "Saltmere Coast");
  fireEvent.click(fresh.getByTitle("Fit country"));
  g.active = [...g.active];
  fresh.rerender(createElement(Country));
  clickLand(620, 440);
  assert.equal(selection(), "Aurel District");
  g.active = [];
  fresh.rerender(createElement(Country));
  // Keep the same canvas for the final frames after the event expires.
  assert.equal(fresh.container.querySelector("canvas.disasterInk"), ink);
});
