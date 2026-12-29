import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create } from "../src/engine/model";
import { Trend } from "../src/features/investments/Trend";

test("ticker slides shared closes, handles another tick and respects reduced motion", async (t) => {
  const { window } = new JSDOM("<body></body>");
  Object.assign(globalThis, { window, document: window.document });
  const { render, cleanup, act } = await import("@testing-library/react");
  t.after(() => {
    cleanup();
    window.close();
  });
  let frame: FrameRequestCallback | undefined;
  window.requestAnimationFrame = (cb) => {
    frame = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    frame = undefined;
  };
  let now = 0;
  window.performance.now = () => now;
  function advance(ms: number) {
    now += ms;
    const cb = frame;
    frame = undefined;
    assert.ok(cb);
    act(() => cb(now));
  }
  const stock = create(25).stocks[0];
  stock.history = [90, 100, 101, 102, 103, 104, 105];
  stock.price = 106;
  let day = 7;
  const view = () => createElement(Trend, { stock, day, children: "Bonds" });
  const ui = render(view());
  const points = () =>
    ui.container.querySelector("polyline")!.getAttribute("points")!;
  function tick(price = stock.price + 1) {
    stock.history.shift();
    stock.history.push(stock.price);
    stock.price = price;
    day++;
    ui.rerender(view());
  }
  const start = points();
  tick();
  assert.equal(points(), start);
  advance(160);
  const middle = points();
  assert.equal(Number(middle.split(" ")[1].split(",")[0]), 8);
  tick();
  assert.equal(points(), middle);
  advance(400);
  assert.equal(points().split(" ").length, 8);
  assert.ok(points().endsWith("112,3"));
  Object.assign(window, { matchMedia: () => ({ matches: true }) });
  tick(80);
  assert.equal(frame, undefined);
  assert.ok(points().endsWith("112,37"));
});
