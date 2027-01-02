import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { startCompany } from "../src/engine/campaign";
import { provinceActivity } from "../src/engine/activity";
import { act as decide } from "../src/engine/actions";
import { lessons } from "../src/lib/tutorial/lessons";
import { Screen } from "../src/lib/screens";
import { logKey, saveKey, serializeGame } from "../src/stores/save";

test("lessons run on the browser clock and leave the player's company alone", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { localStorage: storage, sessionStorage } = window;
  const own = startCompany(
    { mode: "sandbox", name: "Mine", years: 5 },
    70,
    "mine",
  );
  decide(own, { kind: "office", city: 0 });
  storage.setItem(saveKey, serializeGame(own));
  let advance!: () => void;
  Object.assign(window, {
    setInterval: (callback: () => void) => ((advance = callback), 1),
  });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const store = await import("../src/stores/game");
  const tutorial = await import("../src/stores/tutorial");
  store.go(Screen.Workforce);
  const mine = store.game;
  const day = mine.day;
  window.dispatchEvent(new window.Event("pagehide"));
  const saved = storage.getItem(saveKey);
  const career = storage.getItem("premium:career:1");

  const longest: Record<string, number> = {};
  for (const lesson of lessons) {
    tutorial.startLesson(lesson.id);
    assert.notEqual(store.game, mine);
    let stops = 0;
    for (;;) {
      const session = tutorial.tutorialState().session!;
      assert.notEqual(session.state, "failed", lesson.id);
      if (session.state === "complete") break;
      const at = session.step,
        step = tutorial.currentStep(session),
        where = lesson.id + " step " + (at + 1);
      if (step.visit) {
        tutorial.showStep();
        assert.equal(session.step, at, where + " waits for inspection");
        tutorial.completeStep();
      } else if (step.click) {
        tutorial.showStep();
        tutorial.completeStep();
      } else {
        for (const a of step.solve?.(store.game) ?? []) {
          if (session.step !== at) break;
          if (a.kind === "claim") store.changeSpeed(1);
          assert.ok(store.dispatch(a), where);
        }
        if (step.confirm) tutorial.completeStep();
        if (session.step === at) {
          assert.notEqual(step.days ?? step.done, undefined, where);
          tutorial.playOn();
          for (let i = 0; i < 1000 && store.speed && session.step === at; i++) {
            now += 100;
            advance();
          }
          // The player reads the message and plays on.
          if (store.game.audit.pending) store.acknowledgeAudit();
          if (store.opportunity >= 0) store.closeOpportunity();
          if (store.newsDue(store.game)) store.dispatch({ kind: "readPaper" });
          if (session.step === at)
            assert.ok(++stops < 25, where + " keeps stopping");
        }
      }
    }
    longest[lesson.id] = stops;
  }
  assert.deepEqual(
    tutorial.tutorialState().done,
    lessons.map((l) => l.id),
  );
  t.diagnostic(JSON.stringify(longest));

  window.dispatchEvent(new window.Event("pagehide"));
  assert.equal(storage.getItem(saveKey), saved);
  assert.equal(storage.getItem("premium:career:1"), career);
  tutorial.leaveTutorial();
  assert.equal(store.game, mine);
  assert.equal(store.game.day, day);
  assert.equal(store.screen, Screen.Workforce);
  assert.equal(store.speed, 0);
  assert.equal(tutorial.tutorialState().session, undefined);
  assert.equal(
    sessionStorage.getItem("premium:panel"),
    String(Screen.Workforce),
  );
  assert.ok(storage.getItem(logKey) !== null);

  await t.test(
    "the tutorial wildfire causes losses and enables all responses",
    async () => {
      const { render, fireEvent, cleanup } =
        await import("@testing-library/react");
      const { ResponseOptions } =
        await import("../src/features/news/Decisions");
      tutorial.startLesson("events");
      const g = store.game;
      assert.ok(
        store.dispatch({ kind: "respond", id: g.cards[0].id, choice: 0 }),
      );
      tutorial.playOn();
      for (let i = 0; i < 20 && store.speed; i++) {
        now += 100;
        advance();
      }
      const card = g.cards[0];
      assert.ok(card?.hazard !== undefined);
      const loss = g.impact.current.hazards[card.hazard];
      assert.ok(loss.claims > 0 && loss.gross > 0);
      const ui = render(createElement(ResponseOptions, { card }));
      const buttons = ui.container.querySelectorAll<HTMLButtonElement>(
        ".responseOptions > button",
      );
      assert.equal(buttons.length, 4);
      assert.ok(Array.from(buttons).every((button) => !button.disabled));
      fireEvent.click(buttons[1]);
      assert.equal(tutorial.tutorialState().session!.state, "complete");
      cleanup();
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "reject unsuitable premiums before saving and allow nearby prices",
    () => {
      tutorial.startLesson("price");
      tutorial.showStep();
      const session = tutorial.tutorialState().session!;
      const save = (base: number) =>
        store.dispatch({
          kind: "product",
          line: 0,
          value: { ...structuredClone(store.game.products[0]!), base },
        });
      assert.equal(save(484), false);
      assert.equal(save(2500), false);
      assert.equal(store.game.products[0]!.base, 484);
      tutorial.completeStep();
      assert.equal(session.step, 0);
      assert.ok(session.retry);
      assert.ok(save(719));
      assert.equal(session.step, 1);
      assert.equal(tutorial.currentStep(session).target, ".rivalTerms");
      tutorial.completeStep();
      assert.equal(store.screen, Screen.Country);
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "check the final slider value and catch subsequent reversals",
    () => {
      tutorial.startLesson("instant");
      tutorial.showStep();
      const session = tutorial.tutorialState().session!;
      store.rule("stp6", 1250);
      assert.equal(session.step, 0);
      store.rule("stp6", 500);
      tutorial.completeStep();
      assert.equal(session.step, 0);
      assert.ok(session.retry);
      store.rule("stp6", 1500);
      tutorial.completeStep();
      assert.equal(session.step, 1);
      store.rule("stp6", 0);
      assert.equal(session.step, 0);
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "existing fraud work and investigating a low score cannot skip triage",
    () => {
      tutorial.startLesson("triage");
      tutorial.showStep();
      store.changeSpeed(1);
      const queue = store.game.queue;
      const lowest = queue.reduce((a, b) => (a.score < b.score ? a : b));
      assert.equal(
        store.dispatch({ kind: "claim", id: lowest.id, choice: "Investigate" }),
        false,
      );
      assert.ok(store.game.queue.includes(lowest));
      assert.equal(tutorial.tutorialState().session!.step, 0);
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "the higher premium reveals a full month of departures before continuing",
    () => {
      tutorial.startLesson("price");
      const session = tutorial.tutorialState().session!;
      const before = store.game.policies;
      tutorial.showStep();
      assert.equal(store.screen, Screen.Products);
      for (const action of tutorial.currentStep(session).solve!(store.game))
        assert.ok(store.dispatch(action));
      assert.equal(tutorial.currentStep(session).target, ".rivalTerms");
      tutorial.completeStep();
      assert.equal(store.screen, Screen.Country);
      assert.equal(tutorial.currentStep(session).activity, "lapse");
      assert.equal(store.speed, 0);
      tutorial.playOn();
      for (let i = 0; i < 200 && store.speed; i++) {
        now += 100;
        advance();
      }
      assert.equal(store.speed, 0);
      assert.equal(store.game.day - session.first, 31);
      const net = provinceActivity(store.game).reduce(
        (sum, area) => sum + area.new - area.lapse,
        0,
      );
      assert.ok(net < 0);
      assert.equal(store.game.policies - before, net);
      assert.equal(store.screen, Screen.Country);
      assert.equal(tutorial.currentStep(session).activity, "renewal");
      assert.equal(tutorial.currentStep(session).days, 149);
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "the launch lesson compares Travel without selling it before returning to Car",
    async () => {
      const { render, fireEvent, cleanup } =
        await import("@testing-library/react");
      const { Products } = await import("../src/features/products/Products");
      tutorial.startLesson("launch");
      tutorial.showStep();
      const session = tutorial.tutorialState().session!;
      const ui = render(createElement(Products));
      const click = (name: string) =>
        fireEvent.click(ui.getByRole("button", { name }));
      const pick = (name: string) => {
        fireEvent.click(ui.container.querySelector(".pickLine summary")!);
        click(name);
      };
      tutorial.completeStep();
      click("Launch research");
      tutorial.completeStep();
      click("Pricing");
      tutorial.completeStep();
      const compare = tutorial.currentStep(session);
      assert.ok(compare.visit && compare.requires);
      assert.equal(document.querySelector(compare.requires), null);
      pick("Travel");
      assert.equal(
        document.querySelector(compare.requires),
        ui.getByRole("group", { name: "Market cycle" }),
      );
      click("Launch product");
      assert.ok(session.retry);
      assert.equal(store.game.products.filter(Boolean).length, 0);
      tutorial.completeStep();
      const price = tutorial.currentStep(session);
      assert.equal(document.querySelector(price.requires!), null);
      pick("Car");
      assert.ok(document.querySelector(price.requires!));
      cleanup();
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "the bike study leads to the expanded requirement before the product edit",
    async () => {
      const { render, fireEvent, cleanup } =
        await import("@testing-library/react");
      const { DataRoom } = await import("../src/features/dataRoom/DataRoom");
      tutorial.startLesson("measure");
      tutorial.showStep();
      const session = tutorial.tutorialState().session!;
      tutorial.completeStep();
      const order = tutorial.currentStep(session).solve!(store.game)[0];
      assert.ok(store.dispatch(order));
      tutorial.playOn();
      for (let i = 0; i < 100 && store.speed; i++) {
        now += 100;
        advance();
      }
      assert.equal(store.speed, 0);
      const report = tutorial.currentStep(session);
      assert.equal(report.screen, Screen.DataRoom);
      const ui = render(createElement(DataRoom));
      fireEvent.click(ui.getByRole("tab", { name: /Studies/ }));
      const review = ui.getByRole("button", { name: "Review measures" });
      assert.ok(review.matches(report.click!));
      assert.ok(
        review
          .closest(".report")
          ?.textContent?.includes(store.game.studies[0].result!.text),
      );
      tutorial.completeStep();
      fireEvent.click(review);
      const inspect = tutorial.currentStep(session);
      assert.ok(inspect.visit && inspect.requires);
      assert.equal(document.querySelector(inspect.requires), null);
      fireEvent.click(
        ui.getByRole("button", { name: /Register frame numbers/ }),
      );
      assert.ok(document.querySelector(inspect.requires));
      fireEvent.click(ui.getByRole("button", { name: "Add to terms" }));
      assert.ok(session.retry);
      assert.equal(store.game.measureLog.length, 0);
      tutorial.completeStep();
      assert.equal(tutorial.currentStep(session).screen, Screen.Products);
      cleanup();
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "the province comparison unlocks city and outskirts prices in one study",
    async () => {
      const { render, fireEvent, cleanup } =
        await import("@testing-library/react");
      const { DataRoom } = await import("../src/features/dataRoom/DataRoom");
      tutorial.startLesson("regions");
      tutorial.showStep();
      const session = tutorial.tutorialState().session!;
      tutorial.completeStep();
      const ui = render(createElement(DataRoom));
      const products = ui.container.querySelector(".pickerValue")!;
      fireEvent.click(products);
      fireEvent.click(ui.getByRole("checkbox", { name: "Home contents" }));
      fireEvent.click(products);
      fireEvent.click(ui.getByRole("button", { name: /Compare provinces/ }));
      tutorial.playOn();
      for (let i = 0; i < 100 && store.speed; i++) {
        now += 100;
        advance();
      }
      assert.deepEqual(store.game.unlocked, ["local-pricing"]);
      ui.rerender(createElement(DataRoom));
      fireEvent.click(ui.getByRole("tab", { name: /Studies/ }));
      assert.ok(
        ui.getByText(
          /Claim frequency was .*% higher in Aurel than in Brennick/,
        ),
      );
      assert.ok(ui.getByText("City and outskirts prices"));
      const review = ui.getByRole("button", { name: "Review measures" });
      assert.ok(review.matches(tutorial.currentStep(session).click!));
      tutorial.completeStep();
      fireEvent.click(review);
      const inspect = tutorial.currentStep(session);
      assert.ok(inspect.visit && inspect.requires);
      assert.equal(document.querySelector(inspect.requires), null);
      fireEvent.click(
        ui.getByRole("button", {
          name: /All products.*City and outskirts prices/,
        }),
      );
      assert.match(
        document.querySelector(inspect.requires)!.textContent!,
        /province slider moves both rates together/,
      );
      assert.equal(
        store.dispatch({ kind: "region", line: 6, area: 0, value: 1.2 }),
        false,
      );
      tutorial.completeStep();
      assert.equal(tutorial.currentStep(session).screen, Screen.Products);
      cleanup();
      tutorial.leaveTutorial();
    },
  );

  await t.test(
    "Kit stays on screen and clear of the current control",
    async () => {
      const { position } =
        await import("../src/features/learning/useSpotlight");
      for (const box of [
        new window.DOMRect(12, 150, 48, 48),
        new window.DOMRect(900, 600, 300, 40),
        new window.DOMRect(180, 95, 925, 45),
        new window.DOMRect(180, 545, 925, 45),
        new window.DOMRect(12, 325, 1250, 50),
      ]) {
        const { x, y, side, maxHeight } = position(box, 336, 390, 1280, 720);
        const h = maxHeight ?? 390;
        assert.ok(side);
        assert.ok(x >= 0 && x + 336 <= 1280 && y >= 0 && y + h <= 720);
        assert.ok(
          x + 336 < box.left ||
            x > box.right ||
            y + h < box.top ||
            y > box.bottom,
        );
      }
      const save = new window.DOMRect(336, 492, 240, 44);
      const slider = new window.DOMRect(590, 465, 182, 54);
      const { x, y } = position(save, 336, 270, 1280, 720, [slider]);
      assert.ok(
        x + 336 <= slider.left ||
          x >= slider.right ||
          y + 270 <= slider.top ||
          y >= slider.bottom,
      );
    },
  );

  await t.test(
    "outcome comparisons start on the last day played, not the forecast horizon",
    async () => {
      const { render, cleanup } = await import("@testing-library/react");
      const { setLanguage } = await import("../src/lib/i18n");
      const { LessonChart } =
        await import("../src/features/learning/LessonChart");
      setLanguage("en");
      const lesson = lessons.find((l) => l.id === "launch")!;
      const page = render(
        createElement(LessonChart, {
          lesson,
          trace: Array.from({ length: 21 }, (_, i) => i * 25),
        }),
      );
      assert.ok(page.getByText("Day 60"));
      assert.ok(page.getByText("500"));
      cleanup();
    },
  );

  await t.test(
    "the coach shows failure, retry and the next lesson",
    async () => {
      const { act, render, fireEvent, cleanup } =
        await import("@testing-library/react");
      const { setLanguage } = await import("../src/lib/i18n");
      const { Coach } = await import("../src/features/learning/Coach");
      setLanguage("en");
      function View() {
        const { session } = tutorial.useTutorial();
        return (
          session &&
          createElement(Coach, {
            key: session.attempt,
            session,
            lessonList() {},
            found() {},
          })
        );
      }
      tutorial.startLesson("storm");
      const page = render(createElement(View));
      assert.ok(page.getByText("One storm puts your licence at risk"));
      const click = (name: string) =>
        fireEvent.click(page.getByRole("button", { name }));
      assert.ok(page.getByText("Goal"));
      assert.ok(page.getByText("The problem"));
      assert.ok(!document.querySelector(".kitRail"));
      click("Let’s begin");
      assert.ok(page.getByText("Buy Event XL"));
      click("Open Reinsurance");
      assert.equal(store.screen, Screen.Reinsurance);
      click("Minimize Kit");
      assert.ok(!document.querySelector(".coachBubble"));
      click("Show Kit");
      assert.ok(page.getByText("Buy Event XL"));
      // Ignore the advice and let the storm come.
      act(() => {
        store.changeSpeed(40);
        for (let i = 0; i < 500 && !store.game.ending; i++) {
          now += 100;
          advance();
          if (store.newsDue(store.game)) store.dismissPaper();
          if (!store.speed) store.changeSpeed(40);
        }
      });
      assert.equal(store.game.ending, "Licence revoked");
      assert.equal(store.game.solvencyReview?.outcome, "failedA");
      assert.ok(page.getByText(/Check A failed/));
      const session = tutorial.tutorialState().session!;
      assert.ok(page.getByText("Day " + (store.game.day - session.first)));
      assert.ok(document.querySelector(".coachCompare[open] .lessonChart"));
      fireEvent.click(page.getByRole("button", { name: "Try again" }));
      assert.equal(store.game.ending, "");
      assert.equal(tutorial.tutorialState().session!.state, "playing");
      assert.ok(page.getByText("Goal"));
      click("Let’s begin");
      act(() => {
        store.dispatch({
          kind: "reinsurance",
          year: 1,
          choice: { xl: 6, stop: 0 },
        });
      });
      assert.ok(document.querySelector(".coachCompare:not([open])"));
      act(() => {
        tutorial.playOn();
        for (let i = 0; i < 200 && store.speed; i++) {
          now += 100;
          advance();
        }
      });
      assert.equal(tutorial.tutorialState().session!.state, "complete");
      assert.ok(document.querySelector(".coachCompare[open] .lessonChart"));
      act(() => tutorial.startLesson("cover"));
      click("Let’s begin");
      click("Open Data room");
      click("I’ve checked");
      assert.ok(page.getByRole("alert"));
      assert.equal(tutorial.tutorialState().session!.step, 0);
      const report = document.createElement("article");
      report.className = "mainReport";
      report.dataset.report = "sizes";
      report.dataset.product = "6";
      document.body.append(report);
      click("I’ve checked");
      assert.equal(tutorial.tutorialState().session!.step, 1);
      report.remove();
      act(() => tutorial.startLesson("home"));
      assert.ok(page.getByText("Open your first office."));
      assert.ok(page.getByText("What to consider"));
      assert.equal(page.queryByText("The problem"), null);
      assert.equal(page.queryByText(/35%/), null);
      click("Let’s begin");
      const city = document.createElement("button");
      city.className = "site city";
      document.body.append(city);
      fireEvent.click(city);
      assert.ok(page.getByText("Open an office"));
      city.remove();
      act(() => {
        store.dispatch({ kind: "office", city: 0 });
      });
      assert.equal(store.speed, 0);
      click("Play 5 days");
      act(() => {
        for (let i = 0; i < 100 && store.speed; i++) {
          now += 100;
          advance();
        }
      });
      assert.ok(page.getByText("Your result after 5 days"));
      assert.ok(page.getByText("What changed"));
      assert.ok(page.getByText(/100%.*35%/));
      click("Launch a product");
      assert.equal(tutorial.tutorialState().session!.lesson.id, "launch");
      assert.ok(page.getByText("Goal"));
      fireEvent.click(page.getByRole("button", { name: "Leave tutorial" }));
      assert.equal(store.game, mine);
      cleanup();
    },
  );
});
