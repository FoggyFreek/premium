import test from "node:test";
import assert from "node:assert/strict";
import { createElement, Fragment } from "react";
import { createChartWindow } from "./chartWindow";
import { provinceWeather } from "../src/engine/weather";
import { republic } from "../src/engine/republic";
import { setLanguage } from "../src/lib/i18n";

test("map readings stay on today as the forecast changes day and province", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  t.after(() => setLanguage("en"));
  const store = await import("../src/stores/game");
  const { useWeather, WeatherControls, WeatherLayer } =
    await import("../src/features/map/Weather");
  store.restart(8);
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game,
    rep = republic(g.seed);
  g.day = 14;
  function Preview() {
    const forecast = useWeather(g);
    const props = { forecast, closeOthers: () => {} };
    return createElement(
      Fragment,
      null,
      createElement(WeatherLayer, props),
      createElement(WeatherControls, { ...props, g, busy: false }),
    );
  }
  const ui = render(createElement(Preview));
  fireEvent.click(ui.getByTitle("Toggle weather overlay"));
  const readings = () =>
    ui.getAllByTitle(/^Today in/).map((x) => x.textContent);
  const today = readings();
  assert.equal(today.length, 4);
  const days = () =>
    ui.container.querySelectorAll<HTMLButtonElement>(".wx-days button");
  assert.equal(days().length, 7);
  fireEvent.click(days()[4]);
  assert.deepEqual(readings(), today);
  assert.match(ui.container.textContent!, /Frozen pipes/);
  fireEvent.click(ui.getByTitle(/^Today in Aurel/));
  const { high, low } = provinceWeather(rep, 19)[0];
  assert.ok(days()[4].title.includes(`High ${high} °C, low ${low} °C`));
  assert.ok(ui.getByText("Elsewhere · Cold snap"));
  assert.deepEqual(readings(), today);

  setLanguage("nl");
  g.day = g.p.years * 365 - 2;
  ui.rerender(createElement(Preview));
  assert.equal(days().length, 2);
  assert.equal(ui.getAllByTitle(/^Vandaag in/).length, 4);
  assert.match(days()[1].title, /Maximaal .* °C, minimaal .* °C/);
});
