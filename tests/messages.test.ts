import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { create, defaults, events } from "../src/engine/model";
import { act as decide } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { saveKey, serializeGame } from "../src/stores/save";
import { replay } from "../src/engine/replay";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("muting affects future messages by type and replays the no-cost emergency response", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let now = 0;
  t.mock.method(performance, "now", () => now);
  let advance!: () => void;
  w.setInterval = ((fn: () => void) => {
    advance = fn;
    return 1;
  }) as typeof w.setInterval;
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  const { render, fireEvent, cleanup, act } =
    await import("@testing-library/react");
  t.after(cleanup);
  const messages = await import("../src/stores/messages");
  const saved = create(173, { ...defaults, oil: 365, climate: 0 });
  decide(saved, { kind: "office", city: 0 });
  tick(saved);
  assert.ok(saved.cards.some((c) => c.title === "Oil supply shock"));
  localStorage.setItem(saveKey, serializeGame(saved));
  messages.setMuted("oil", true);
  const store = await import("../src/stores/game");
  assert.equal(store.editionDue(store.game), false);
  assert.equal(store.game.cards.length, 0);
  messages.setMuted("oil", false);
  const { App } = await import("../src/app/App");
  const { Screen } = await import("../src/lib/screens");
  store.restart(173, {
    ...defaults,
    oil: 365,
    climate: 365,
    conflict: 0,
    crash: 0,
  });
  store.dispatch({ kind: "office", city: 0 });
  store.go(Screen.Products);
  store.changeSpeed(4);
  const g = store.game;
  const ui = render(createElement(App));
  const day = () =>
    act(() => {
      now += 411;
      advance();
    });
  const click = (text: string) => fireEvent.click(ui.getByText(text));
  const mute = (name: string) =>
    fireEvent.click(
      ui.getByLabelText("Mute “" + name + "” messages from now on"),
    );
  day();
  mute("Oil supply shock");
  ui.getByText(/2 emergency responses required/);
  click("Offer advice");
  click("Offer advice");
  assert.equal(ui.queryByText("Continue at 4×"), null);
  mute("Partner offers");
  assert.ok(messages.mutedHeadline("LexAid · Partnership renewal due"));
  click("Dismiss");
  assert.equal(g.offers[0].state, "pending");
  assert.deepEqual(messages.readMutedMessages(), new Set(["oil", "offer"]));
  day();
  assert.equal(g.day, 2);
  ui.getByText(/1 emergency response required/);
  assert.equal(ui.queryByText("Oil supply shock"), null);
  const feed = () => ui.container.querySelector(".feed")!.textContent!;
  assert.doesNotMatch(feed(), /Oil supply shock/);
  assert.match(feed(), /Climate deal/);
  assert.deepEqual(
    store.emergencyCards(g).map((c) => c.title),
    ["Climate deal"],
  );
  assert.equal(
    g.journal?.entries.filter(
      (e) => e.day === 2 && e.label === "Oil supply shock · Offer advice",
    ).length,
    1,
  );
  mute("Climate deal");
  click("Offer advice");
  assert.equal(ui.queryByRole("dialog"), null);
  day();
  assert.equal(store.editionDue(g), false);
  day();
  assert.equal(g.day, 4);
  const played = replay(JSON.parse(store.telemetry()));
  assert.equal(played.rep, g.rep);
  assert.equal(played.cash, g.cash);
  assert.deepEqual(played.cards, g.cards);
  assert.deepEqual(played.newsArchive, g.newsArchive);
  act(() => setLanguage("nl"));
  fireEvent.click(ui.getByRole("button", { name: "Spelinstellingen" }));
  fireEvent.click(
    ui.getByLabelText("Berichten over ‘Olieaanvoer verstoord’ weer tonen"),
  );
  assert.deepEqual(messages.readMutedMessages(), new Set(["offer", "climate"]));
  act(() => setLanguage("en"));
  fireEvent.click(ui.getByLabelText("Close"));
  day();
  ui.getByLabelText("Mute “Oil supply shock” messages from now on");
  assert.equal(ui.queryByText("Climate deal"), null);

  // Muted requests keep their deadline without blocking another type.
  const requests = [0, 1].map((type) => ({
    id: ++g.serial,
    type,
    title: events.cards[type].title,
    day: g.day,
    due: g.day + 5,
  }));
  g.cards.push(...requests);
  mute("Oil supply shock");
  click("Offer advice");
  assert.equal(ui.queryByRole("dialog"), null);
  click(requests[0].title);
  mute(requests[0].title);
  ui.getByText("Hand out callbacks");
  fireEvent.click(
    ui.getByRole("button", { name: /A queue at the branch, 5 days left/ }),
  );
  ui.getByRole("button", { name: /Consumer survey, 5 days left, 1 pending/ });
  assert.equal(store.reviewing, null);
  assert.deepEqual(g.standing, {});
  g.offers[1].arrives = g.day + 1;
  day();
  assert.equal(store.opportunity, -1);
  assert.equal(g.offers[1].state, "pending");
  for (let i = 0; i < 4; i++) day();
  assert.equal(
    g.cards.some((c) => c.id === requests[0].id),
    false,
  );
  assert.ok(
    g.newsArchive.some((n) => n.headline.endsWith(" — Hand out callbacks")),
  );
  assert.doesNotMatch(feed(), /Hand out callbacks|new portfolio offer/);
});

test("weather, incidents and shocks keep separate mute keys in the paper and ticker", async () => {
  const { mutedHeadline, setMuted, storyKind } =
    await import("../src/stores/messages");
  const titles = [
    ["storm", "Extreme · Storm Iris · Aurel, Brennick"],
    ["fire", "Severe · Wildfire near Aurel"],
    ["flood", "The Aster floods · Aurel"],
    ["theft", "Theft wave · Aurel"],
    ["spree", "Coordinated theft spree · Aurel"],
    ["pileup", "Motorway pile-up · Aurel"],
    ["epidemic", "Epidemic · Mass travel cancellations"],
    ...events.shocks,
  ];
  for (const [kind, title] of titles) {
    setMuted(kind, true);
    assert.equal(storyKind(title), kind);
    assert.ok(mutedHeadline(title + " · Response requested"));
    assert.ok(mutedHeadline(title + " — Offer advice"));
    setMuted(kind, false);
    assert.ok(!mutedHeadline(title + " · Response requested"));
  }
});
