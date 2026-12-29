import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import { startCompany } from "../src/engine/campaign";
import { events } from "../src/engine/model";
import { saveKey, serializeGame } from "../src/stores/save";
import { createChartWindow } from "./chartWindow";

test("a restored emergency waits for the previous balance notice", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const saved = startCompany(
    { mode: "ranked", years: 3, name: "Example" },
    173,
    "storm",
  );
  act(saved, { kind: "office", city: 0 });
  saved.balanceVersion = "0.88.0";
  saved.cards.push({
    id: ++saved.serial,
    type: events.cards.findIndex((card) => card.emergency),
    title: "Storm Greta",
    day: saved.day,
    due: saved.day + 5,
  });
  localStorage.setItem(saveKey, serializeGame(saved));
  const store = await import("../src/stores/game");
  const { App } = await import("../src/app/App");
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const ui = render(createElement(App));
  assert.ok(store.editionDue(store.game));
  assert.equal(ui.getAllByRole("dialog").length, 1);
  fireEvent.click(ui.getByText("Continue unranked"));
  ui.getByRole("dialog", { name: "The Daily Paper" });
  fireEvent.click(ui.getByText("Offer advice"));
  assert.equal(store.editionDue(store.game), false);
  assert.equal(store.game.cards.length, 0);
  assert.equal(store.speed, 0);
});
