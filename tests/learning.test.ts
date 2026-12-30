import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import { create, standard } from "../src/engine/model";
import { report, tick } from "../src/engine/tick";
import { defaultPlan } from "../src/engine/prevention";
import { ictTeam } from "../src/engine/systems";
import { indexedDB } from "fake-indexeddb";
import { observe, emptyProgress } from "../src/lib/achievements";
import { createChartWindow } from "./chartWindow";
import { lessonFor } from "../src/features/learning/lessons";

test("Country switches from choosing an HQ to regional expansion after opening", () => {
  const g = create(52);
  assert.equal(lessonFor(g, "office").title, "Find a home base");
  act(g, { kind: "office", city: 0 });
  assert.equal(lessonFor(g, "office").title, "Reach another province");
});

test("awards follow outcomes and ignore incomplete years and rejected actions", () => {
  const g = create(52);
  const progress = emptyProgress();
  act(g, { kind: "office", city: 0 });
  const product = {
    kind: "product" as const,
    line: 2,
    value: { ...standard(g.p, 2), measures: ["bike-lock"] },
  };
  act(g, product);
  const ids = observe(g, progress);
  assert.ok(ids.includes("product"));
  assert.ok(!ids.includes("measure"));
  g.unlocked.push("bike-lock");
  act(g, product);
  assert.ok(observe(g, progress).includes("measure"));
  act(g, { kind: "trade", sector: 99, amount: 1e5 });
  assert.ok(!observe(g, progress).includes("invest"));
  g.y.premium = 1e5;
  g.y.costs = 90_000;
  g.day = 120;
  g.ending = "Bankrupt";
  g.reports.push(report(g));
  const partial = observe(g, progress);
  assert.ok(partial.includes("bankrupt"));
  assert.ok(!partial.includes("profit") && !partial.includes("combined"));
  g.day = 365;
  g.period = 1;
  const full = observe(g, progress);
  assert.ok(full.includes("combined") && full.includes("profit"));
  g.reports[0].combined = null;
  assert.ok(!observe(g, progress).includes("combined"));
});

test("the first partnership and trade require a transfer and a real purchase", () => {
  const g = create(14),
    progress = emptyProgress();
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "accept", id: 0 });
  assert.ok(!observe(g, progress).includes("partner"));
  g.offers[0].arrives = 1;
  tick(g);
  act(g, { kind: "accept", id: 0 });
  assert.ok(observe(g, progress).includes("partner"));
  for (const sector of [0, 1, 2, 3]) {
    act(g, { kind: "trade", sector, amount: 10000 });
    const earned = observe(g, progress);
    assert.ok(earned.includes("invest"));
    assert.equal(earned.includes("basket"), sector === 3);
  }
});

test("campaign launch and ICT delivery wait for the actual start and delivery days", () => {
  const g = create(7);
  g.p.rdSuccess = 5;
  g.p.turnover = 0;
  const progress = emptyProgress();
  act(g, { kind: "office", city: 2 });
  act(g, { kind: "staff", team: ictTeam, delta: 3 });
  act(g, { kind: "backlog", projects: ["mart"] });
  act(g, { kind: "prevent", plan: { ...defaultPlan(g, "road"), start: 3 } });
  assert.deepEqual(g.rd.backlog, ["mart"]);
  assert.ok(g.prevention.length);
  for (let day = 1; day <= 93; day++) {
    tick(g);
    const rng = [g.rng, g.rd.rng];
    const awards = observe(g, progress, true);
    assert.deepEqual([g.rng, g.rd.rng], rng);
    assert.equal(awards.includes("campaign"), day >= 3);
    assert.equal(awards.includes("ship"), !!g.rd.done.mart);
  }
  assert.ok(g.rd.done.mart < 93);
});

test("solvency requires twelve distinct month ends in one company year", () => {
  const g = create(72);
  act(g, { kind: "office", city: 0 });
  g.cash = 1e7;
  let progress = emptyProgress();
  for (let i = 1; i <= 12; i++) {
    g.day = Math.ceil((i * 365) / 12);
    for (let j = 0; j < 2; j++)
      assert.equal(observe(g, progress, true).includes("buffer"), i === 12);
    progress = JSON.parse(JSON.stringify(progress));
  }
  const other = emptyProgress();
  assert.ok(!observe(g, other, true).includes("buffer"));
});

test("first visits can be hidden or replayed and career awards survive a new company", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    indexedDB,
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const {
    render,
    cleanup,
    fireEvent,
    within,
    act: refresh,
  } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { readCareer, checkCareer } = await import("../src/stores/career");
  const { App } = await import("../src/app/App");
  store.restart(42);
  store.dispatch({ kind: "office", city: 0 });
  store.game.unlocked.push("bike-lock");
  store.changeSpeed(0);
  store.go(1);
  let ui = render(createElement(App));
  await refresh(async () => {
    await import("../src/features/products/Products");
  });
  const click = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const guide = () => ui.queryByRole("region", { name: "Kit’s guide" });
  assert.ok(guide());
  assert.ok(guide()!.textContent!.includes("v" + store.game.balanceVersion));
  const editor = ui.container.querySelector(".sliderRow input");
  assert.ok(editor);
  click("Hide guide");
  assert.equal(guide(), null);
  assert.equal(ui.container.querySelector(".sliderRow input"), editor);
  assert.equal(ui.container.querySelector(".kitWorkspace")?.children.length, 1);
  fireEvent.click(
    within(ui.getByRole("navigation")).getByRole("button", {
      name: "Underwriting & compliance",
    }),
  );
  assert.ok(guide());
  click("Products & pricing");
  assert.equal(guide(), null);
  click("Campaigns");
  await refresh(async () => {
    fireEvent.click(
      ui.getByRole("button", { name: /Discover the Value of Insurance/ }),
    );
  });
  assert.ok(guide()?.textContent?.includes("Set your audience and budget."));
  assert.equal(store.game.prevention.length, 0);
  await refresh(async () => {
    click("Cancel");
  });
  assert.ok(guide()?.textContent?.includes("Open Catalogue."));
  click("Products & pricing");
  fireEvent.click(ui.container.querySelectorAll(".box.list button")[2]);
  fireEvent.click(ui.container.querySelector('[data-guide="measures"] input')!);
  assert.ok(guide()?.textContent?.includes("Turn evidence into action"));
  assert.equal(store.game.products[2], null);
  click("Hide guide");
  click("Game settings");
  click("Field guide");
  assert.ok(
    await ui.findByText("Balance version " + store.game.balanceVersion),
  );
  click("Game rules");
  const index = ui.getByRole("group", { name: "Choose an entry" });
  fireEvent.click(
    within(index).getByRole("button", { name: "Reputation and new customers" }),
  );
  assert.ok(ui.getByRole("article", { name: "Reputation and new customers" }));
  click("Kit replays");
  assert.ok(ui.getByText("Reach another province"));
  fireEvent.click(ui.getByLabelText("Show Kit on first visits"));
  click("Replay Products & pricing");
  assert.ok(guide());
  fireEvent.click(ui.container.querySelectorAll(".box.list button")[2]);
  assert.ok(ui.getByText("Set your terms").parentElement?.querySelector("p"));
  click("Next step");
  assert.ok(
    guide()?.querySelector("style")?.textContent?.includes(".tariffSubmit"),
  );
  assert.equal(
    ui.container.querySelector(".tariffSubmit"),
    ui.getByRole("button", { name: "Launch product" }),
  );
  click("Launch product");
  assert.equal(ui.container.querySelector(".tariffSubmit"), null);
  assert.ok(ui.getByText("Product launch"));
  assert.ok(ui.getByText("Fair premium for cyclists and e-bike riders"));
  assert.ok(
    ui.getByRole("heading", {
      name: "Aurel-based Sandbox launches their new bike and e-bike insurance",
    }),
  );
  click("Close edition");
  if (ui.queryByText("Home base")) click("Dismiss achievement");
  assert.ok(ui.getByText("Open for business"));
  click("Products & pricing");
  click("Launch product");
  assert.ok(ui.getByText("Product launch"));
  assert.ok(within(ui.getByRole("dialog")).getByText("Car"));
  assert.ok(ui.getByText("Fair premium for drivers"));
  assert.ok(
    ui.getByRole("heading", {
      name: "Aurel-based Sandbox launches their new car insurance",
    }),
  );
  click("Close edition");
  click("Workforce");
  assert.equal(guide(), null);
  const first = readCareer();
  assert.ok(first.earned.product);
  assert.equal(first.enabled, false);
  assert.ok(first.seen.includes("product"));
  ui.unmount();
  await store.launch({ name: "Second", mode: "sandbox", years: 5 }, 63);
  store.dispatch({ kind: "office", city: 1 });
  store.changeSpeed(0);
  store.go(2);
  ui = render(createElement(App));
  assert.deepEqual(readCareer().earned.product, first.earned.product);
  assert.equal(guide(), null);
  click("Compliance");
  click("Show guide");
  assert.ok(ui.getByText("Acceptance rules"));
  click("Hide guide");
  click("Game settings");
  click("Achievements");
  assert.ok(ui.getByRole("button", { name: /Open for business.*Earned/ }));
  click("Close");
  click("Game settings");
  click("Field guide");
  click("Kit replays");
  assert.equal(
    (ui.getByLabelText("Show Kit on first visits") as HTMLInputElement).checked,
    false,
  );
  click("Replay Solvency breakdown");
  assert.ok(ui.getByText("Know your buffer"));
  click("Hide guide");
  assert.equal(ui.queryByText("Know your buffer"), null);
  click("Close");
  click("Game settings");
  click("Field guide");
  click("Kit replays");
  click("Replay Products & pricing");
  assert.ok(guide());
  refresh(() => {
    store.changeSpeed(1);
    store.dispatch({ kind: "staff", team: 1, delta: 4200 });
    tick(store.game);
    assert.equal(store.game.solvencyReview?.outcome, "warning");
    while (!store.game.ending && store.game.day < 100) tick(store.game);
    checkCareer(store.game, "day");
  });
  assert.ok(readCareer().earned.bankrupt);
  assert.ok(ui.getByText("Short shelf life"));
  click("Review company");
  assert.equal(guide(), null);
  assert.equal(ui.queryByLabelText("Dismiss achievement"), null);
});
