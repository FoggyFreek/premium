import LZ from "lz-string";
import test, { after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { create, standard } from "../src/engine/model";

import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";

const dom = new JSDOM("<!doctype html><body></body>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const { window } = dom;
Object.assign(globalThis, {
  window,
  document: window.document,
  HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement,
  Element: window.Element,
  localStorage: window.localStorage,
  sessionStorage: window.sessionStorage,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  ResizeObserver: class {
    observe() {}
    disconnect() {}
    unobserve() {}
  },
});
// jsdom has no layout. Give the real Recharts container a measurable box.
Object.defineProperties(window.HTMLElement.prototype, {
  clientWidth: { value: 640 },
  clientHeight: { value: 180 },
  offsetWidth: { value: 640 },
  offsetHeight: { value: 180 },
});
const { render, fireEvent, cleanup } = await import("@testing-library/react");
const { DataRoom } = await import("../src/DataRoom");
const { game } = await import("../src/store");
afterEach(cleanup);
after(() => window.close());

test("Data Room multi-select, split, analyst focus, register and clear stay in sync", () => {
  Object.assign(game, create(211));
  game.p.rdIncident = -1;
  game.p.turnover = 0;
  act(game, { kind: "office", city: 0 });
  act(game, { kind: "staff", team: 3, delta: 1 });
  act(game, { kind: "product", line: 0, value: standard(game.p, 0) });
  for (let i = 0; i < 60; i++) tick(game);
  const ui = render(createElement(DataRoom));
  const buttons = () =>
    ui.container.querySelectorAll<HTMLButtonElement>(".pickerValue");
  assert.ok(buttons()[2].disabled);
  game.rd.done.segments = 0;
  ui.rerender(createElement(DataRoom));
  function pick(i: number, ...names: string[]) {
    const trigger = buttons()[i];
    fireEvent.click(trigger);
    for (const name of names)
      fireEvent.click(ui.getByRole("checkbox", { name }));
    fireEvent.click(trigger);
  }
  pick(0, "Car");
  pick(1, "Aurel", "Brennick");
  pick(2, "Direct");
  pick(3, "25–39", "40–59");
  pick(4, "Own book");
  const count = game.book.reduce((n, id) => {
    const a = game.agents[id];
    return (
      n +
      (a.area < 2 && a.channel === 0 && a.age >= 25 && a.age < 60 ? a.count : 0)
    );
  }, 0);
  assert.ok(count > 0);
  assert.ok(
    ui.container
      .querySelector(".regHeading")
      ?.textContent?.includes(count.toLocaleString() + " policies"),
  );
  assert.match(
    ui.container.querySelector(".focusLabel")!.textContent!,
    /Car.*Aurel.*Brennick.*Direct.*25–39.*40–59.*Own book/,
  );
  fireEvent.click(ui.getByRole("button", { name: "Province" }));
  const bar = ui.container.querySelector(".recharts-bar-rectangle path");
  assert.ok(bar);
  fireEvent.click(bar);
  const study = ui.container.querySelector(".focusLabel b")!.textContent!;
  assert.match(study, /Car.*Direct.*25–39.*40–59.*Own book/);
  assert.ok(study.includes("Aurel") !== study.includes("Brennick"));
  fireEvent.click(ui.getByRole("button", { name: "Show table" }));
  const headers = () =>
    Array.from(
      ui.container.querySelectorAll(".vizTable th"),
      (n) => n.textContent,
    );
  assert.deepEqual(headers(), ["Month", "Aurel", "Brennick"]);
  fireEvent.click(ui.getByRole("button", { name: "Clear filters" }));
  assert.equal(headers().length, 5);
  assert.equal(
    ui.container.querySelector(".focusLabel b")?.textContent,
    "All products",
  );
});

test("quota fallback saves a readable game including the monthly groups", () => {
  const storage = window.localStorage;
  const setItem = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = function (key, value) {
    if (key.startsWith("premium:save") && !value.startsWith("lz:"))
      throw new window.DOMException("Quota", "QuotaExceededError");
    setItem.call(this, key, value);
  };
  try {
    window.dispatchEvent(new window.Event("pagehide"));
    const raw = storage.getItem("premium:save:5")!;
    assert.ok(raw.startsWith("lz:"));
    const restored = JSON.parse(LZ.decompressFromUTF16(raw.slice(3)));
    assert.equal(restored.day, game.day);
    assert.deepEqual(restored.months, game.months);
    assert.deepEqual(restored.cube.groups, game.cube.groups);
  } finally {
    window.Storage.prototype.setItem = setItem;
  }
});

test("the first analyst review leads to usable terms without a statistical alert", () => {
  Object.assign(game,create(211));
  game.p.rdIncident=-1;
  game.p.turnover=0;
  act(game,{kind:"office",city:1});
  act(game,{kind:"staff",team:3,delta:1});
  act(game,{kind:"product",line:0,value:standard(game.p,0)});
  for(let i=0;i<42;i++)tick(game);
  const ui=render(createElement(DataRoom));
  const cash=game.cash;
  fireEvent.click(ui.getByRole("button",{name:/Start review/}));
  assert.equal(game.cash,cash-game.p.studyFee);
  assert.equal(game.studies.length,1);
  const due = game.studies[0].due;
  act(game,{kind:"staff",team:3,delta:-1});
  for(let i=0;i<7;i++)tick(game);
  assert.equal(game.studies[0].due,due+7);
  act(game,{kind:"staff",team:3,delta:1});
  while(game.day<due+7 && !game.ending)tick(game);
  ui.rerender(createElement(DataRoom));
  assert.ok(ui.getByText("First review complete"));
  fireEvent.click(ui.getByRole("button",{name:/Review measures/}));
  fireEvent.click(ui.getByRole("button",{name:"Add to terms"}));
  assert.equal(game.products[0]?.proof,true);
  assert.equal(ui.queryByRole("button",{name:/Start review/}),null);
});
