import test, { after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { schedule } from "../src/engine/coverage";
import { market, world, balance } from "../src/engine/model";

import { opportunity } from "../src/engine/underwriting";
import { costPressure } from "../src/engine/growth";
import { operatingBudget } from "../src/engine/review";

const dom = new JSDOM("<!doctype html><body></body>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const { window } = dom;
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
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
const { render, fireEvent, cleanup, within } =
  await import("@testing-library/react");
const { Products } = await import("../src/features/products/Products");
const { game } = await import("../src/stores/game");
const { money, pct, decimal, scoreMoney } = await import("../src/lib/format");
afterEach(cleanup);
after(() => window.close());

function editor() {
  const ui = render(createElement(Products));
  const input = ui.getByRole("slider", { name: "Annual base premium" });
  const change = (price: string) =>
    fireEvent.change(input, { target: { value: price } });
  const marker = () =>
    ui.container.querySelector(".draft-demand circle, circle.draft-demand");
  const path = () =>
    ui.container.querySelector(".recharts-area-curve")?.getAttribute("d");
  return { ...ui, change, marker, path };
}

test("premium edits move the demand marker and update the estimate before saving", () => {
  const ui = editor(),
    avg = market(game, 0);
  const preview = (price: number) => {
    ui.change(String(price));
    const x = { ...schedule(game.p, 0), base: price };
    const forecast = opportunity(game, 0, x);
    const expected = pct(100 * forecast.demandAt(price));
    const ratio = ui.getByText("Est. loss ratio").parentElement!;
    assert.ok(
      within(ratio).getByText(
        money(forecast.expectedLoss, true) + " expected claims",
      ),
    );
    assert.doesNotMatch(
      ui.container.textContent!,
      /Replacement costs|Cost pressure/,
    );
    const national = within(ui.getByRole("group", { name: "National market" }));
    const chart = (name: RegExp) =>
      national.getByRole("img", { name }).textContent!;
    assert.ok(
      chart(/^Market share 0%/).includes(
        forecast.total.toLocaleString("en-GB"),
      ),
    );
    assert.ok(
      chart(/^Reachable/).includes(forecast.reachable.toLocaleString("en-GB")),
    );
    const demand = chart(/^Country demand/);
    assert.ok(demand.includes(expected));
    assert.ok(
      demand.includes(
        Math.round(forecast.expectedQuotes).toLocaleString("en-GB"),
      ),
    );
    assert.ok(ui.container.textContent?.includes(pct(forecast.lossRatio!)));
    assert.ok(
      ui.container.textContent?.includes("Estimated demand " + expected),
    );
    const point = ui.marker();
    assert.ok(point, "draft demand should be marked on the curve");
    return {
      x: Number(point.getAttribute("cx")),
      y: Number(point.getAttribute("cy")),
    };
  };
  const cheap = preview(500),
    expensive = preview(800);
  assert.ok(cheap.x < expensive.x && cheap.y < expensive.y);
  assert.equal(game.products[0], null);
  assert.equal(market(game, 0), avg);
});

test("the price chart only labels insurers offering the selected product", () => {
  const prior = game.rivalMarket.sole[0];
  try {
    game.rivalMarket.sole[0] = 2;
    const ui = editor();
    const markers = ui.container.querySelectorAll(".chart .rivalRate");
    assert.equal(markers.length, 1);
    assert.match(markers[0].textContent!, /Harbour Mutual/);
    ui.getByText("Not offered");
  } finally {
    game.rivalMarket.sole[0] = prior;
  }
});

test("rival markers follow the price axis and separate matching rates", () => {
  const prior = game.rivals.map((rates) => rates[0]);
  try {
    game.rivals[0][0] = 900;
    game.rivals[1][0] = 400;
    const ui = editor();
    const labels = () => [
      ...ui.container.querySelectorAll(".chart .rivalRate"),
    ];
    const positions = () =>
      labels().map((g) => Number(g.querySelector("line")!.getAttribute("x1")));
    assert.equal(labels().length, game.rivals.length);
    for (const { rival, name } of world.partners.filter((p) => p.rival)) {
      const marker = labels()[rival - 1];
      assert.ok(marker.querySelector("title")?.textContent?.includes(name));
      assert.match(marker.textContent!, /Standard terms/);
      assert.equal(
        marker.querySelector("text")?.textContent,
        money(game.rivals[rival - 1][0]),
      );
      assert.equal(
        marker.querySelector("image")?.getAttribute("href"),
        rival === 1 ? "/partners/veritas.svg" : "/partners/harbour-mutual.svg",
      );
    }
    assert.ok(positions()[0] > positions()[1]);
    ui.change("900");
    assert.equal(positions()[0], Number(ui.marker()!.getAttribute("cx")));
    game.rivals[1][0] = 900;
    ui.change("2000");
    assert.equal(positions()[0], positions()[1]);
    const icons = labels().map((g) =>
      Number(g.querySelector("image")!.getAttribute("x")),
    );
    assert.ok(Math.abs(icons[0] - icons[1]) >= 22);
  } finally {
    game.rivals.forEach((rates, i) => (rates[0] = prior[i]));
  }
});

test("curve extends to include exact premiums outside the default market range", () => {
  const ui = editor();
  for (const price of [150, 2000]) {
    ui.change(String(price));
    const point = ui.marker();
    assert.ok(point);
    const x = Number(point.getAttribute("cx"));
    assert.ok(x > 47 && x < 622, "marker must remain inside the plot");
    const path = ui.path();
    assert.ok(path && !path.includes("NaN"));
    const coordinates = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    assert.ok(
      coordinates[0] < x && coordinates.at(-2)! > x,
      "curve must span the draft price",
    );
  }
});

test("all eight editors open at the current market with the configured deductible and whole-euro limits", () => {
  const ui = editor();
  const specs: Record<string, { min: number; max: number; start: number }> =
    balance.values;
  world.lines.forEach((name, i) => {
    fireEvent.click(ui.getByRole("button", { name }));
    for (const [label, key] of [
      ["Annual base premium", "rate"],
      ["Deductible", "excess"],
    ]) {
      const slider = ui.getByRole("slider", {
        name: label,
      }) as HTMLInputElement;
      const { min, max, start } = specs[key + i];
      assert.equal(slider.min, String(min));
      assert.equal(slider.max, String(max));
      assert.equal(slider.step, "1");
      const expected = key === "rate" ? Math.round(market(game, i)) : start;
      assert.equal(slider.value, String(expected));
      if (key === "rate") {
        const forecast = opportunity(game, i, {
          ...schedule(game.p, i),
          base: expected,
        });
        assert.ok(
          ui.container.textContent!.includes(
            "Estimated demand " + pct(100 * forecast.demandAt(expected)),
          ),
        );
      }
      for (const value of [min, min + 1, max]) {
        fireEvent.input(slider, { target: { value: String(value) } });
        const shown = "€" + value.toLocaleString("en-IE");
        assert.equal(slider.getAttribute("aria-valuetext"), shown);
        assert.equal(
          slider.parentElement?.querySelector("b")?.textContent,
          shown,
        );
      }
    }
    const launch = ui.getByRole("button", { name: "Launch product" });
    // Car glass tops out at the maximum deductible, so this combination is invalid.
    assert.equal(launch.hasAttribute("disabled"), i === 0);
    if (i === 0) {
      fireEvent.change(ui.getByLabelText("Glass limit"), {
        target: { value: "1200" },
      });
      assert.equal(launch.hasAttribute("disabled"), false);
    }
  });
});

test("new prices respect the slider limits and rival moves leave edits and saved prices alone", () => {
  const prior = game.rivals.map((rates) => rates[0]);
  const product = game.products[0];
  const { min, max } = balance.values.rate0;
  try {
    for (const [price, expected] of [
      [min - 10, min],
      [max + 10, max],
      [654.5, 655],
    ]) {
      game.rivals[0][0] = price + 5;
      game.rivals[1][0] = price - 5;
      const ui = editor();
      const slider = ui.getByLabelText(
        "Annual base premium",
      ) as HTMLInputElement;
      assert.equal(+slider.value, expected);
      ui.change("730");
      game.rivals[0][0] += 50;
      ui.rerender(createElement(Products));
      assert.equal(+slider.value, 730);
      assert.equal(game.products[0], null);
      ui.unmount();
    }
    game.products[0] = { ...schedule(game.p, 0), base: 831 };
    const ui = editor();
    assert.equal(
      (ui.getByLabelText("Annual base premium") as HTMLInputElement).value,
      "831",
    );
  } finally {
    game.rivals.forEach((rates, i) => (rates[0] = prior[i]));
    game.products[0] = product;
  }
});

test("module sliders scale to the peril and show the draft in euros", () => {
  const ui = editor();
  const glass = ui.getByRole("slider", {
    name: "Glass limit",
  }) as HTMLInputElement;
  const theft = ui.getByRole("slider", {
    name: "Theft limit",
  }) as HTMLInputElement;
  assert.ok(+glass.min > 0 && +glass.min < 1000);
  assert.ok(+glass.max >= 1200 && +glass.max < +theft.max);
  assert.equal(+glass.max % 100, 0);
  fireEvent.input(glass, { target: { value: "1200" } });
  assert.equal(glass.getAttribute("aria-valuetext"), "€1,200");
  fireEvent.click(ui.getByRole("button", { name: "Add Theft Plus" }));
  const plus = ui.getByRole("slider", {
    name: "Theft Plus limit",
  }) as HTMLInputElement;
  assert.equal(+plus.value, 35000);
  assert.ok(+plus.max > +plus.value);
  const premium = ui.getByRole("slider", {
    name: "Theft Plus extra premium",
  }) as HTMLInputElement;
  fireEvent.input(plus, { target: { value: "30000" } });
  fireEvent.input(premium, { target: { value: "42" } });
  fireEvent.click(
    ui.getByRole("button", { name: "Reset Theft Plus limit to default" }),
  );
  assert.equal(plus.value, "35000");
  assert.equal(premium.value, "42");
  fireEvent.click(
    ui.getByRole("button", {
      name: "Reset Theft Plus extra premium to default",
    }),
  );
  assert.equal(premium.value, "30");
  assert.equal(glass.value, "1200");
});

test("reset discards the whole pricing draft and uses the latest saved premium", () => {
  const prior = game.products[0];
  const office = game.office;
  game.office = 0;
  game.products[0] = null;
  try {
    const ui = editor();
    const reset = () => ui.queryByTitle("Reset to saved pricing");
    ui.change("700");
    assert.equal(reset(), null);
    fireEvent.click(ui.getByRole("button", { name: "Launch product" }));
    assert.equal(reset(), null);
    ui.change("800");
    fireEvent.click(ui.getByRole("button", { name: "Save pricing" }));
    assert.equal(reset(), null);
    const saved = game.products[0];
    ui.change("900");
    fireEvent.click(ui.getByRole("button", { name: "Add Theft Plus" }));
    const button = ui.getByRole("button", { name: "Reset to saved pricing" });
    assert.ok(button.querySelector("svg"));
    fireEvent.click(button);
    assert.equal(
      (ui.getByLabelText("Annual base premium") as HTMLInputElement).value,
      "800",
    );
    assert.ok(ui.getByRole("button", { name: "Add Theft Plus" }));
    assert.equal(reset(), null);
    assert.equal(game.products[0], saved);
  } finally {
    game.products[0] = prior;
    game.office = office;
  }
});

test("regional sliders move both local prices while separate edits preview, save and reset independently", () => {
  const unlocked = game.unlocked;
  const prior = game.products[0];
  const office = game.office;
  game.office = 0;
  const product = schedule(game.p, 0);
  product.base = 674.25;
  product.modules[1].mode = "optional";
  product.modules[1].byObject = [1, 2, 3, 4];
  game.products[0] = product;
  try {
    const ui = editor();
    assert.ok(ui.getByRole("button", { name: "Reset regional prices" }));
    assert.ok(ui.getByRole("slider", { name: "Aurel District" }));
    assert.equal(
      ui.queryByRole("slider", { name: "City in Aurel District" }),
      null,
    );
    game.unlocked = ["local-pricing"];
    ui.rerender(createElement(Products));
    const slider = (name: string) =>
      ui.getByRole("slider", { name }) as HTMLInputElement;
    const region = slider("Aurel District");
    const city = slider("City in Aurel District");
    const towns = slider("Outskirts in Aurel District");
    assert.equal(city.labels?.[0].textContent, "City");
    assert.equal(towns.labels?.[0].textContent, "Outskirts");
    const adjust = (input: HTMLInputElement, value: number) =>
      fireEvent.input(input, { target: { value } });
    const values = () => [region, city, towns].map((input) => +input.value);
    const before = ui.path();
    adjust(city, 10);
    assert.deepEqual(values(), [0, 10, 0]);
    assert.notEqual(ui.path(), before);
    assert.ok(ui.getByTitle("Reset to saved pricing"));
    adjust(towns, -5);
    adjust(region, 15);
    assert.deepEqual(values(), [15, 25, 10]);
    assert.equal(slider("City in Brennick").value, "0");
    assert.equal(game.products[0].localPrices, undefined);
    const expected = {
      ...product,
      regions: [1.15, 1, 1, 1],
      localPrices: { 0: { city: 1.25, towns: 1.1 } },
    };
    const demand = opportunity(game, 0, expected).demandAt(expected.base);
    assert.ok(
      ui.container.textContent?.includes(
        "Estimated demand " + pct(100 * demand),
      ),
    );
    fireEvent.click(ui.getByRole("button", { name: "Save pricing" }));
    assert.deepEqual(game.products[0], expected);
    assert.equal(ui.queryByTitle("Reset to saved pricing"), null);
    fireEvent.click(ui.getByRole("button", { name: "Reset regional prices" }));
    assert.deepEqual(values(), [0, 0, 0]);
    fireEvent.click(ui.getByTitle("Reset to saved pricing"));
    assert.deepEqual(values(), [15, 25, 10]);
  } finally {
    game.unlocked = unlocked;
    game.products[0] = prior;
    game.office = office;
  }
});

test("launch skips the renewal forecast and a later price change opens it", () => {
  const prior = game.products[0];
  const office = game.office;
  game.office = 0;
  game.products[0] = null;
  try {
    const ui = editor();
    fireEvent.click(ui.getByRole("button", { name: "Launch product" }));
    assert.ok(game.products[0]);
    assert.equal(ui.container.querySelector("dialog.repricing"), null);
    ui.change("700");
    fireEvent.click(ui.getByRole("button", { name: "Save pricing" }));
    assert.ok(ui.container.querySelector("dialog.repricing"));
  } finally {
    game.products[0] = prior;
    game.office = office;
  }
});

test("saving a legacy product replaces object prices with the displayed surcharge", () => {
  const prior = game.products[0];
  const office = game.office;
  game.office = 0;
  const product = schedule(game.p, 0);
  const glass = product.modules[1];
  glass.mode = "optional";
  glass.byObject = [1, 2, 3, 4];
  game.products[0] = product;
  try {
    const ui = editor();
    const slider = ui.getByRole("slider", {
      name: "Glass extra premium",
    }) as HTMLInputElement;
    assert.equal(slider.disabled, false);
    assert.equal(+slider.value, glass.price);
    fireEvent.input(slider, { target: { value: "25" } });
    assert.deepEqual(glass.byObject, [1, 2, 3, 4]);
    fireEvent.click(ui.getByRole("button", { name: "Save pricing" }));
    assert.ok(ui.getByText("No current policies are due for direct renewal."));
    const saved = game.products[0]?.modules?.[1];
    assert.equal(saved?.price, 25);
    assert.equal(saved?.byObject, undefined);
  } finally {
    game.products[0] = prior;
    game.office = office;
  }
});

test("pricing breaks down product contribution separately from company costs", () => {
  const ui = editor();
  ui.change("500");
  const draft = opportunity(game, 0, { ...schedule(game.p, 0), base: 500 });
  const budget = operatingBudget(game);
  assert.doesNotMatch(
    ui.container.textContent!,
    /Direct costs incl|Company payroll/,
  );
  const open = (label: string) => {
    fireEvent.click(ui.getByRole("button", { name: "About " + label }));
    return within(ui.getByRole("tooltip"));
  };
  const product = open("Annual contribution");
  assert.ok(product.getByText("Direct costs incl. processing"));
  assert.ok(product.getByText(money(-draft.expectedDirectCosts)));
  assert.ok(product.getByText(money(draft.contribution)));
  assert.equal(product.queryByText("Company payroll"), null);
  fireEvent.keyDown(document, { key: "Escape" });
  const company = open("Company running costs");
  assert.ok(company.getByText("Company payroll"));
  assert.ok(company.getByText("Rent, overhead and upkeep"));
  assert.ok(company.getAllByText(money(budget.total)).length);
  assert.equal(company.queryByText("Direct costs incl. processing"), null);
});

test("the inflation callout only appears for new products", () => {
  const { period, seed, office } = game;
  const prior = game.products[0];
  try {
    game.seed = 91;
    game.period = 6;
    game.office = 0;
    game.products[0] = null;
    const ui = editor();
    assert.ok(ui.getByText("Inflation in 2031 · 0.67% year on year"));
    assert.ok(ui.getByText("5.4% since launch"));
    assert.ok(ui.getByText("Temporary costs"));
    assert.ok(ui.getByText("+27 pp"));
    fireEvent.click(ui.getByRole("button", { name: "Launch product" }));
    assert.ok(ui.getByText(/Active product/));
    assert.equal(ui.queryByText(/Inflation in/), null);
    assert.equal(ui.queryByText("Temporary costs"), null);
    ui.change("750");
    assert.equal(ui.queryByText(/Inflation in/), null);
  } finally {
    Object.assign(game, { period, seed, office });
    game.products[0] = prior;
  }
});

test("the selected market cycle sits beside country demand in the forecast", () => {
  const ui = editor();
  const market = within(ui.getByRole("group", { name: "National market" }));
  const demand = market.getByRole("img", { name: /^Country demand/ });
  const cycle = market.getByRole("group", { name: "Market cycle" });
  assert.equal(demand.nextElementSibling, cycle);
  assert.ok(
    within(cycle).getByRole("img", { name: /market, (rising|falling)/ }),
  );
});

test("retirement confirms the actual reputation loss and can be cancelled", () => {
  const { office, rep } = game;
  const prior = game.products[0];
  try {
    game.office = 0;
    game.rep = game.p.reputationMin + 1;
    const product = (game.products[0] = schedule(game.p, 0));
    const ui = editor();
    const retire = ui.getByRole("button", { name: "Retire" });
    assert.ok(retire.closest(".productBar"));
    fireEvent.click(retire);
    const prompt = within(
      ui.getByRole("dialog", { name: `Retire ${world.lines[0]}?` }),
    );
    assert.ok(prompt.getByText("Reputation loss · 1"));
    fireEvent.click(prompt.getByRole("button", { name: "Cancel" }));
    assert.equal(ui.queryByRole("dialog"), null);
    assert.equal(game.products[0], product);
    assert.equal(game.rep, game.p.reputationMin + 1);
    fireEvent.click(retire);
    fireEvent.click(prompt.getByRole("button", { name: "Retire" }));
    assert.equal(game.products[0], null);
    assert.equal(game.rep, game.p.reputationMin);
    assert.equal(ui.queryByRole("button", { name: "Retire" }), null);
  } finally {
    Object.assign(game, { office, rep });
    game.products[0] = prior;
  }
});

test("positive replacement cost pressure appears beside the loss ratio", () => {
  const period = game.period;
  try {
    game.period = 5;
    const ui = editor();
    const ratio = ui.getByText("Est. loss ratio").parentElement!;
    assert.ok(
      within(ratio).getByText(
        `Replacement costs +${pct(costPressure(game, 0))}`,
      ),
    );
  } finally {
    game.period = period;
  }
});

test("each pricing control has explanatory help that can be dismissed", () => {
  const ui = editor();
  for (const title of ["Annual base premium", "Cover", "Deductible"]) {
    const button = ui.getByRole("button", { name: "About " + title });
    const slider = ui.getByRole("slider", { name: title });
    fireEvent.click(button);
    const help = ui.getByRole("tooltip");
    assert.equal(help.id, slider.getAttribute("aria-describedby"));
    assert.ok(help.textContent);
    if (title === "Annual base premium") {
      assert.match(help.textContent, /claim-free/i);
      assert.ok(help.textContent.includes(pct(game.p.noClaim * 100)));
    }
    fireEvent.keyDown(button, { key: "Escape" });
    assert.equal(ui.queryByRole("tooltip"), null);
  }
});
test("product comparison provides a loyalty drill-down and returns to pricing", () => {
  const ui = editor();
  fireEvent.click(ui.getByRole("button", { name: "Performance & loyalty" }));
  const header = ui.getByRole("columnheader", { name: "Combined ratio" });
  const comparison = within(header.closest("table")!);
  fireEvent.click(comparison.getByRole("button", { name: "Liability" }));
  assert.ok(ui.getByRole("heading", { name: /Liability · Customer loyalty/ }));
  fireEvent.click(ui.getByRole("button", { name: "Pricing" }));
  assert.ok(ui.getByRole("heading", { name: /Liability · New product/ }));
});

test("the €180, 10% cover, €500 deductible draft shifts the actual curve and warns about low protection", () => {
  const ui = editor();
  ui.change("180");
  fireEvent.change(ui.getByRole("slider", { name: "Cover" }), {
    target: { value: "10" },
  });
  const before = ui.path();
  fireEvent.change(ui.getByRole("slider", { name: "Deductible" }), {
    target: { value: "500" },
  });
  assert.notEqual(ui.path(), before);
  const x = { ...schedule(game.p, 0), base: 180, cover: 0.1, excess: 500 };
  const expected = pct(100 * opportunity(game, 0, x).demandAt(180));
  assert.ok(ui.container.textContent!.includes("Estimated demand " + expected));
  assert.match(ui.container.textContent!, /Low protection .*reimbursement/);
});

test("the pricing preview explains why an uncompetitive quote has no premium", () => {
  const ui = editor();
  ui.change(String(1.5 * market(game, 0)));
  const text = ui.container.textContent!;
  assert.match(text, /Estimated demand 0.0%/);
  assert.match(text, /Projected annual direct premium €0/);
  assert.match(text, /50% above market/);
});

test("the demand curve unmounts while hidden and returns with the unsaved premium", () => {
  const ui = editor();
  ui.change("810");
  const marker = ui.marker()!.getAttribute("cx");
  fireEvent.click(ui.getByRole("button", { name: "Launch research" }));
  assert.equal(ui.marker(), null);
  fireEvent.click(ui.getByRole("button", { name: "Pricing" }));
  const premium = ui.getByRole("slider", {
    name: "Annual base premium",
  }) as HTMLInputElement;
  assert.equal(premium.value, "810");
  assert.equal(ui.marker()!.getAttribute("cx"), marker);
});

test("comparing other products leaves the original price draft intact", () => {
  const ui = editor();
  ui.change("810");
  fireEvent.click(ui.getByRole("button", { name: "Launch research" }));
  const research = within(ui.getAllByRole("table")[0]);
  fireEvent.click(research.getByRole("button", { name: "Travel" }));
  fireEvent.click(ui.getByRole("button", { name: "Performance & loyalty" }));
  assert.ok(ui.getByRole("heading", { name: /Travel · Customer loyalty/ }));
  fireEvent.click(
    within(ui.getByRole("table")).getByRole("button", { name: "Car" }),
  );
  fireEvent.click(ui.getByRole("button", { name: "Pricing" }));
  assert.equal(
    (ui.getByLabelText("Annual base premium") as HTMLInputElement).value,
    "810",
  );
});

test("launch research shows forecast costs and paid claim rates without history", (t) => {
  const office = game.office;
  game.office = 0;
  t.after(() => {
    game.office = office;
  });
  const ui = editor();
  fireEvent.click(ui.getByRole("button", { name: "Launch research" }));
  assert.ok(ui.getByText("Annual forecast by peril"));
  assert.ok(ui.getByRole("button", { name: "Data room ↗" }));
  const table = within(
    ui.getByRole("rowheader", { name: "Collision" }).closest("table")!,
  );
  assert.equal(table.queryByText("Reports"), null);
  assert.equal(table.queryByText("Policy-years"), null);
  const offer = opportunity(game, 0, {
    ...schedule(game.p, 0),
    base: Math.round(market(game, 0)),
  });
  const cells = (name: string) =>
    within(table.getByText(name).closest("tr")!)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
  for (const p of offer.perilForecast) {
    assert.deepEqual(cells(p.name), [
      decimal((100 * p.claims) / offer.expectedPolicies, 2),
      money(p.cost / p.claims),
      scoreMoney(p.cost / offer.expectedPolicies),
      pct((100 * p.cost) / offer.expectedLoss),
    ]);
  }
  assert.deepEqual(cells("Total").slice(2), [
    scoreMoney(offer.expectedLoss / offer.expectedPolicies),
    pct(100),
  ]);
});

test("launch research, module controls, regional prices and forecast stay connected", () => {
  const ui = editor();
  fireEvent.click(ui.getByRole("button", { name: "Launch research" }));
  assert.match(ui.container.textContent!, /Published through 2024/);
  fireEvent.click(
    ui.container.querySelector(".launchResearch tbody tr:nth-child(4) button")!,
  );
  const base = Math.round(market(game, 3));
  const offer = opportunity(game, 3, { ...schedule(game.p, 3), base });
  assert.ok(
    ui.getByText(
      "Opening terms · " + money(offer.contribution, true) + "/yr contribution",
    ),
  );
  fireEvent.click(ui.getByRole("button", { name: "Price Travel" }));
  assert.equal(
    +(ui.getByLabelText("Annual base premium") as HTMLInputElement).value,
    base,
  );
  assert.match(ui.container.textContent!, /Company running costs/);
  assert.match(ui.container.textContent!, /Annual contribution/);
  const before = ui.path();
  fireEvent.change(ui.getByLabelText("Baggage cover"), {
    target: { value: "optional" },
  });
  const extra = ui.getByRole("slider", {
    name: "Baggage extra premium",
  }) as HTMLInputElement;
  assert.equal(extra.min, "1");
  assert.ok(+extra.max >= 20 && +extra.max % 10 === 0);
  fireEvent.input(extra, { target: { value: "17" } });
  assert.doesNotMatch(
    ui.container.textContent!,
    /Vary by object|Object prices active/,
  );
  assert.equal(extra.disabled, false);
  assert.equal(extra.value, "17");
  fireEvent.change(ui.getByLabelText("Baggage limit"), {
    target: { value: 2000 },
  });
  fireEvent.click(ui.getByRole("button", { name: "Add Electronics" }));
  assert.equal(
    (ui.getByLabelText("Electronics cover") as HTMLSelectElement).value,
    "optional",
  );
  fireEvent.change(ui.getByLabelText("Saltmere Coast"), {
    target: { value: 20 },
  });
  assert.notEqual(ui.path(), before);
  const reset = ui.getByRole("button", { name: "Reset regional prices" });
  assert.ok(reset.querySelector("svg"));
  fireEvent.click(reset);
  assert.equal(
    (ui.getByLabelText("Saltmere Coast") as HTMLInputElement).value,
    "0",
  );
  assert.equal(extra.value, "17");
  assert.ok(ui.getByRole("heading", { name: "Risk measures" }));
  assert.equal(ui.queryByText("Test a claim"), null);
  assert.equal(game.products[3], null);
});

test("coverage interview keeps private facts hidden until asked and supports an itemised signed decision", async () => {
  const { AssessmentFile } =
    await import("../src/features/claims/AssessmentFile");
  const { assessment, sample } = await import("../src/engine/assessment");
  const { act, resolveReview } = await import("../src/engine/actions");
  const { changeReserve } = await import("../src/engine/performance");
  if (game.office < 0) act(game, { kind: "office", city: 0 });
  game.day = 10;
  const a = game.agents.find(
    (a) => a.line === 3 && sample(game, a.id, 2, 4) >= 0.5,
  )!;
  game.contracts[a.id] = schedule(game.p, 3);
  const file = assessment(
    game,
    {
      id: 5,
      line: 3,
      day: 10,
      agent: a.id,
      area: a.area,
      amount: 950,
      peril: 2,
      fraud: "",
      shop: 0,
      score: 0,
      status: "Pending",
    },
    {
      gross: 2200,
      item: undefined,
      excluded: false,
      condition: undefined,
      amount: 950,
    },
  );
  game.interviews!.unshift(file);
  changeReserve(game, a, 950);
  const ui = render(createElement(AssessmentFile, { file }));
  const breakdown = () => ui.getByRole("table", { name: "Claim breakdown" });
  const decision = (name: string) =>
    ui.getByText(name).nextElementSibling?.textContent;
  assert.ok(ui.getByRole("table", { name: "Policy cover" }));
  assert.ok(ui.getByRole("region", { name: "Submitted claim" }));
  assert.ok(ui.getByText("3 of 3 turns left"));
  assert.doesNotMatch(
    ui.container.textContent!,
    /The employer owns|Well investigated|Verified payment/,
  );
  fireEvent.click(ui.getByRole("button", { name: /Trace the camera/ }));
  assert.match(
    ui.getByRole("region", { name: "Collected evidence" }).textContent!,
    /The employer owns/,
  );
  fireEvent.click(ui.getByRole("button", { name: "Claim form" }));
  assert.doesNotMatch(ui.container.textContent!, /The employer owns/);
  fireEvent.click(ui.getByRole("button", { name: "Evidence · 1" }));
  assert.ok(ui.getByText("2 of 3 turns left"));
  fireEvent.click(ui.getByRole("button", { name: /Match the storage/ }));
  fireEvent.click(ui.getByRole("button", { name: /Obtain proof/ }));
  assert.match(ui.container.textContent!, /The employer owns/);
  assert.ok(ui.getByText("0 of 3 turns left"));
  assert.equal(ui.queryByRole("button", { name: /Ask when/ }), null);
  const choose = (name: string, value: string) =>
    fireEvent.change(ui.getByLabelText(name), { target: { value } });
  choose("Incident finding", "exclude");
  assert.ok(ui.getByRole("button", { name: "Sign decision · Decline" }));
  assert.equal(decision("Payment"), money(0));
  assert.equal(decision("Excluded by findings"), money(2200));
  choose("Incident finding", "pay");
  choose("Incident evidence", "check");
  choose("Camera finding", "1");
  choose("Camera evidence", "value");
  choose("Phone finding", "1");
  choose("Phone evidence", "proof");
  const camera = within(breakdown()).getByRole("row", { name: /Camera/ });
  assert.deepEqual(
    within(camera)
      .getAllByRole("cell")
      .map((cell) => cell.textContent),
    [money(600), money(0)],
  );
  assert.equal(decision("Payment"), money(750));
  assert.equal(decision("Excluded by findings"), money(1400));
  const { setLanguage } = await import("../src/lib/i18n");
  try {
    setLanguage("nl");
    ui.rerender(createElement(AssessmentFile, { file }));
    assert.ok(ui.getByText("Nog 0 van 3 beurten"));
    assert.ok(ui.getByRole("table", { name: "Specificatie van de claim" }));
    assert.equal(decision("Uitkering"), money(750));
    assert.ok(
      ui.getByRole("button", { name: /Besluit ondertekenen · Betaal €\s750/ }),
    );
  } finally {
    setLanguage("en");
    ui.rerender(createElement(AssessmentFile, { file }));
  }
  fireEvent.click(ui.getByRole("button", { name: "Claim form" }));
  assert.equal(
    (ui.getByLabelText("Camera evidence") as HTMLSelectElement).value,
    "value",
  );
  fireEvent.click(ui.getByRole("button", { name: /Sign decision · Pay €750/ }));
  assert.equal(file.claim.paid, 750);
  assert.match(ui.container.textContent!, /Independent review due/);
  assert.equal(ui.queryByRole("region", { name: "Decision review" }), null);
  game.day = file.reviewDay;
  resolveReview(game);
  ui.rerender(createElement(AssessmentFile, { file }));
  assert.match(ui.container.textContent!, /Well investigated/);
  const review = ui.getByRole("region", { name: "Decision review" });
  assert.match(review.textContent!, /Paid €750/);
  assert.doesNotMatch(
    review.textContent!,
    /Fine|Your decision ·|Correct decision ·/,
  );
  const payment = within(review).getByText("Payment breakdown");
  assert.equal(payment.closest("details")!.open, false);
  fireEvent.click(payment);
  assert.equal(payment.closest("details")!.open, true);
  assert.match(
    payment.closest("details")!.textContent!,
    /Settle under issued terms €750/,
  );
  fireEvent.click(within(review).getByText("Findings"));
  assert.equal(review.querySelector("li"), null);

  const { evaluate } = await import("../src/engine/assessment");
  const disputed = structuredClone(file);
  const d = disputed.assessment!;
  const signed = d.signed!;
  disputed.terms.proof = true;
  disputed.asked = ["value"];
  signed.source = "form";
  signed.lines[0].source = "form";
  signed.lines[2].source = "form";
  Object.assign(d, evaluate(disputed, signed));
  assert.equal(d.grade, "uncited");
  ui.rerender(createElement(AssessmentFile, { file: disputed }));
  assert.equal(review.querySelectorAll("li").length, 3);
  assert.match(
    review.textContent!,
    /Incident finding · You cited “Claim form”. You needed “Incident report” but did not collect it/,
  );
  assert.match(review.textContent!, /policy required receipts/);
  assert.match(
    review.textContent!,
    /Camera · You cited “Claim form” instead of “Asset register”/,
  );
  try {
    setLanguage("nl");
    ui.rerender(createElement(AssessmentFile, { file: disputed }));
    assert.match(review.textContent!, /Je had ‘Incidentrapport’ nodig/);
    assert.match(
      review.textContent!,
      /in plaats van ‘Bedrijfsmiddelenregister’/,
    );
  } finally {
    setLanguage("en");
  }

  // A low limit masks an incorrect finding in the final payment.
  d.limit = 200;
  signed.lines[2].option = 0;
  Object.assign(d, evaluate(disputed, signed));
  assert.equal(d.grade, "uncited");
  ui.rerender(createElement(AssessmentFile, { file: disputed }));
  assert.match(
    review.textContent!,
    /Camera · You chose “Personal camera”. The evidence supports “B1 · Employer asset”/,
  );
});

test("the invoice review groups identical findings and shows a corrected payout", async () => {
  const { AssessmentFile } =
    await import("../src/features/claims/AssessmentFile");
  const { assessment, attachRecords, solution } =
    await import("../src/engine/assessment");
  const { act, resolveReview } = await import("../src/engine/actions");
  const { changeReserve } = await import("../src/engine/performance");
  const { create, defaults } = await import("../src/engine/model");
  const { surveys } = await import("../src/config/invoices");
  const g = create(41, { ...defaults, samples: 500, sigma: 0 });
  act(g, { kind: "office", city: 0 });
  g.day = 73;
  const a = g.agents.find((a) => a.line === 1)!;
  const x = (g.contracts[a.id] = schedule(g.p, 1));
  const gross = 10927,
    amount = gross - x.excess;
  const file = assessment(
    g,
    {
      id: 8,
      line: 1,
      day: g.day,
      agent: a.id,
      area: a.area,
      amount,
      filed: gross,
      peril: 0,
      fraud: "",
      shop: 0,
      score: 0,
      status: "Pending",
    },
    { gross, amount, excluded: false, item: undefined, condition: undefined },
  );
  changeReserve(g, a, amount);
  file.appeal = true;
  g.interviews!.unshift(file);
  const d = file.assessment!;
  const ruling = solution(d);
  ruling.lines[d.lines.findIndex((line) => line.answer === 0)].option = 3;
  act(g, {
    kind: "assess",
    id: 8,
    ruling: attachRecords(file, ruling),
  });
  g.day = file.reviewDay;
  resolveReview(g);
  const ui = render(createElement(AssessmentFile, { file }));
  const review = within(ui.getByRole("region", { name: "Decision review" }));
  assert.equal(
    review.getByText("Fine").nextElementSibling!.textContent,
    money(file.result!.fine),
  );
  assert.equal(
    review.getByText("Paid").nextElementSibling!.textContent,
    money(d.total!),
  );
  fireEvent.click(review.getByText("Payment breakdown"));
  assert.equal(
    review.getByText("Original payment").nextElementSibling!.textContent,
    money(d.initial!),
  );
  assert.equal(
    review.getByText("Owed").nextElementSibling!.textContent,
    money(d.due!),
  );
  const findings = review.getByText("Findings");
  fireEvent.click(findings);
  const report = findings.closest("details")!.textContent!;
  assert.equal(report.split(surveys.repair.clean).length, 2);
  for (let i = 1; i <= d.lines.length; i++) assert.ok(report.includes("#" + i));
});
