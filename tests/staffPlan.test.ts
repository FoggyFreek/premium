import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { annualSalary } from "../src/engine/markets";
import { create } from "../src/engine/model";
import { replay, type Playtest } from "../src/engine/replay";
import { validAction } from "../src/engine/validAction";
import { money } from "../src/lib/format";
import { setLanguage } from "../src/lib/i18n";
import { deserializeGame, saveKey } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

test("paused staffing is a reversible preview until the clock resumes", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  window.setInterval = () => 1;
  const store = await import("../src/stores/game");
  store.restart(537);
  store.dispatch({ kind: "office", city: 0 });
  const g = store.game;
  const staff = (team: number, delta: number) =>
    store.dispatch({ kind: "staff", team, delta });
  const run = (): Playtest => JSON.parse(store.telemetry());
  const decisions = () =>
    run()
      .logs.filter((e) => e.kind === "decision")
      .map((e) => e.action!);
  const initial = g.cash;
  const hire = (team: number) => (annualSalary(g, team) * 7) / 365;
  staff(4, 1);
  assert.equal(g.cash, initial - hire(4));
  store.changeSpeed(0);
  const before = structuredClone(g);
  assert.equal(staff(1, -1), false);
  staff(1, 20);
  staff(6, 1);
  staff(1, -18);
  staff(6, -1);
  staff(4, -1);
  const preview = store.plannedWorkforce(g);
  assert.equal(preview.teams[1].count, 2);
  assert.equal(preview.teams[4].count, 0);
  assert.equal(preview.teams[1].skill, 4);
  assert.equal(preview.y.items.severance, (annualSalary(g, 4) * 30) / 365);
  assert.equal(
    preview.cash,
    before.cash - hire(1) - hire(1) - preview.y.items.severance,
  );
  store.changeSpeed(0);
  assert.deepEqual(g, before);
  assert.equal(decisions().length, 2);

  // A lesson gets its own plan and cannot spend the parked company's cash.
  store.visitCompany(create(81), new Set());
  store.dispatch({ kind: "office", city: 1 });
  store.changeSpeed(0);
  staff(8, 1);
  store.leaveVisit();
  assert.equal(store.plannedWorkforce(g).cash, preview.cash);
  store.changeSpeed(4);
  assert.equal(g.day, before.day);
  assert.equal(g.cash, preview.cash);
  assert.deepEqual(g.teams, preview.teams);
  assert.deepEqual(g.y, preview.y);
  assert.deepEqual(g.month, preview.month);
  assert.deepEqual(decisions().slice(2), [
    { kind: "staff", team: 1, delta: 1 },
    { kind: "staff", team: 1, delta: 1 },
    { kind: "staff", team: 4, delta: -1 },
  ]);
  assert.ok(decisions().every(validAction));
  store.changeSpeed(2);
  assert.equal(g.cash, preview.cash);
  const played = replay(run(), { strict: true });
  assert.deepEqual(played.teams, g.teams);
  assert.deepEqual(played.y, g.y);
  assert.equal(played.cash, g.cash);

  store.changeSpeed(0);
  const settled = structuredClone(g);
  staff(1, -2);
  staff(1, 2);
  staff(7, 1);
  staff(8, 1);
  const temporary = store.plannedWorkforce(g);
  assert.deepEqual(temporary.consultantDays, [0]);
  assert.equal(temporary.rd.pendingSafeSprint, false);
  staff(7, -1);
  staff(8, -1);
  store.changeSpeed(1);
  assert.deepEqual(g, settled);
  assert.equal(decisions().length, 5);

  await t.test(
    "the paused fee follows edits in both languages and survives reload",
    async (t) => {
      const { render, fireEvent, cleanup } =
        await import("@testing-library/react");
      t.after(cleanup);
      const { Workforce } = await import("../src/features/workforce/Workforce");
      store.changeSpeed(0);
      const ui = render(createElement(Workforce));
      const fee = (annualSalary(g, 3) * 7) / 365;
      fireEvent.click(ui.getByTitle("Hire for Actuarial / data analyst"));
      assert.ok(ui.getByText("Due on resume " + money(fee)));
      fireEvent.click(
        ui.getByTitle("Dismiss an employee from Actuarial / data analyst"),
      );
      assert.equal(ui.queryByText(/Due on resume/), null);
      fireEvent.click(ui.getByTitle("Hire for Actuarial / data analyst"));
      setLanguage("nl");
      t.after(() => setLanguage("en"));
      ui.rerender(createElement(Workforce));
      assert.match(ui.getByRole("status").textContent!, /^Bij hervatten /);
      ui.unmount();
      window.dispatchEvent(new window.Event("pagehide"));
      assert.equal(
        deserializeGame(localStorage.getItem(saveKey)!).cash,
        g.cash,
      );
      const restored: typeof store = await import(
        new URL("../src/stores/game.ts?reload", import.meta.url).href
      );
      assert.equal(restored.game.teams[3].count, 0);
      assert.equal(restored.plannedWorkforce(restored.game).teams[3].count, 1);
      restored.changeSpeed(1);
      assert.equal(restored.game.cash, g.cash - fee);
      assert.equal(restored.game.teams[3].count, 1);
    },
  );
});
