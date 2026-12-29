import test from "node:test";
import assert from "node:assert/strict";
import { createElement, Fragment } from "react";
import LZ from "lz-string";
import { createChartWindow } from "./chartWindow";
import { money, rounded } from "../src/lib/format";
import { hazardImpact } from "../src/engine/impact";
import { defaults, standard } from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { replay } from "../src/engine/replay";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("decision trends stop at the selected quarter and show no invented baseline", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { ImpactReview, DisasterCards } =
    await import("../src/components/ImpactReview");
  game.impact.current.hazards[1] = hazardImpact("Storm Iris");
  const page = createElement(
    Fragment,
    null,
    createElement(DisasterCards),
    createElement(ImpactReview, {}),
  );
  const firstQuarter = render(createElement(DisasterCards));
  const placeholder = firstQuarter.getByText(
    "disaster with significant impact will appear here",
  );
  const collection = placeholder.parentElement;
  assert.equal(firstQuarter.queryByRole("article"), null);
  game.impact.current.hazards[1].claims = 1;
  firstQuarter.rerender(createElement(DisasterCards));
  assert.equal(placeholder.isConnected, false);
  assert.equal(firstQuarter.getByRole("article").parentElement, collection);
  assert.match(firstQuarter.getByRole("article").textContent!, /Storm Iris/);
  assert.equal(firstQuarter.queryByRole("combobox"), null);
  firstQuarter.unmount();
  game.impact.history = [300, 100, 150].map((fraud, i) => ({
    ...game.impact.current,
    hazards: {},
    quarter: 2 - i,
    fraud,
    campaignSpend: 120,
    campaignSaved: fraud,
    prevented: 765,
    closing: 50,
    issued: 0,
    forecastStart: 1,
    overdue: 0,
    outstanding: 0,
    sales: {
      policies: 0,
      reputation: 0,
      measures: 0,
      service: 0,
      claimRep: -i,
    },
  }));
  game.impact.current.quarter = 3;
  game.impact.current.hazards = {
    6: { ...hazardImpact("Storm Atlas"), claims: 1 },
    7: hazardImpact("Storm Ulf"),
  };
  game.impact.history[2].hazards = {
    1: { ...hazardImpact("Theft wave"), claims: 2 },
  };
  game.impact.history[0].hazards = {
    1: {
      ...hazardImpact("Storm Iris"),
      claims: 3,
      settled: 2,
      paid: 12560,
      days: 7,
      rep: -0.25,
    },
    2: { ...hazardImpact("The Val floods"), claims: 1, settled: 1, rep: 0.1 },
    3: { ...hazardImpact("Theft wave"), prevented: 125 },
    4: { ...hazardImpact("Wildfire near Highfold"), claims: 1 },
    5: { ...hazardImpact("Motorway pile-up · Aurel"), claims: 2 },
    6: hazardImpact("Epidemic"),
  };
  const { container, unmount, getByRole } = render(page);
  assert.equal(container.querySelector("details"), null);
  const events = container.querySelectorAll("article");
  assert.equal(events.length, 7);
  assert.deepEqual(
    Array.from(events, (e) =>
      e.querySelector(".eventArt")?.getAttribute("data-kind"),
    ),
    ["storm", "storm", "flood", "theft", "fire", "pileup", "theft"],
  );
  assert.match(events[0].textContent!, /Storm Atlas.*Q4 2025/);
  const stats = (card: Element) =>
    Array.from(card.querySelectorAll("dd"), (dd) => dd.textContent);
  assert.match(events[1].textContent!, /Storm.*1 open/);
  assert.deepEqual(stats(events[1]), ["-0.25", "2 / 3", "3.5", "13K"]);
  assert.match(events[2].textContent!, /floods.*Handled/);
  assert.deepEqual(stats(events[2]), ["+0.10", "1 / 1", "0.0", "0K"]);
  assert.ok(events[3].textContent!.includes(money(125, true) + " saved"));
  assert.deepEqual(stats(events[3]), ["—", "—", "—", "0K"]);
  assert.equal(
    container.querySelectorAll(".eventEmblem svg").length,
    events.length,
  );
  assert.equal(
    events[5].querySelector(".eventName span")?.textContent,
    "Aurel",
  );
  assert.match(events[6].textContent!, /Theft wave.*Q1 2025/);
  assert.doesNotMatch(
    container.textContent!,
    /Campaign spending|estimated losses avoided/i,
  );
  assert.match(events[1].textContent!, /Claims paid13K/);
  assert.equal(events[1].querySelector("button"), null);
  fireEvent.focus(events[1]);
  assert.equal(
    window.document.querySelector(".eventPreview")?.textContent,
    events[1].textContent,
  );
  assert.equal(window.document.querySelector('[role="tooltip"]'), null);
  fireEvent.keyDown(events[1], { key: "Escape" });
  assert.equal(window.document.querySelector(".eventPreview"), null);
  const table = getByRole("table", { name: "Quarterly results" });
  assert.ok(events[0].parentElement?.nextElementSibling?.contains(table));
  assert.equal(container.querySelector(".pagination"), null);
  const row = () => table.querySelector("tbody tr")!;
  assert.equal(row().querySelector(".good")?.textContent, "+" + money(200));
  const select = container.querySelector("select")!;
  fireEvent.change(select, { target: { value: "1" } });
  assert.deepEqual(
    Array.from(container.querySelectorAll("article")),
    Array.from(events),
  );
  assert.equal(row().querySelector(".bad")?.textContent, "−" + money(50));
  assert.equal(row().querySelectorAll("[title]").length, 2);
  assert.equal(row().querySelector("strong")?.textContent, money(100));
  fireEvent.change(select, { target: { value: "0" } });
  assert.equal(row().querySelectorAll("td").length, 1);
  unmount();
  const { CampaignEffectiveness } =
    await import("../src/features/prevention/CampaignEffectiveness");
  const { defaultPlan, plannedRun, quotePlan } =
    await import("../src/engine/prevention");
  const run = (key: string, id: number, saved: number) => {
    const plan = defaultPlan(game, key);
    return {
      ...plannedRun(game, plan, quotePlan(game, plan)),
      id,
      launched: true,
      finished: true,
      spent: 100,
      saved,
      strength: 0.5,
    };
  };
  game.prevention = [
    run("road", 1, 10),
    run("lose", 2, 250),
    run("discover", 3, 0),
    { ...run("road", 4, 999), launched: false },
  ];
  let followUp = "";
  const campaign = render(
    createElement(CampaignEffectiveness, {
      edit: (p) => {
        followUp = p.key;
      },
    }),
  );
  assert.doesNotMatch(
    campaign.container.textContent!,
    /Fraud blocked|Claims handling|policy measures/i,
  );
  assert.equal(campaign.container.querySelector("details"), null);
  const rows = campaign
    .getByRole("table", { name: "Results since launch" })
    .querySelectorAll('th[scope="row"]');
  assert.equal(rows.length, 2);
  assert.match(rows[0].textContent!, /Lock It or Lose It/);
  assert.match(rows[0].parentElement!.textContent!, /150.0%.*Worth repeating/);
  fireEvent.click(rows[0].parentElement!.querySelector("button")!);
  assert.equal(followUp, "lose");
  assert.match(rows[1].parentElement!.textContent!, /-90.0%/);
  const customers = campaign.getByRole("table", { name: "Customer campaigns" });
  assert.match(customers.textContent!, /Shopper interest/);
  assert.doesNotMatch(customers.textContent!, /%/);
  const quarterlyNet = () =>
    campaign.container.querySelector(
      ".campaignTrend tbody tr:last-child strong",
    )?.textContent;
  assert.equal(quarterlyNet(), money(180));
  fireEvent.change(campaign.container.querySelector("select")!, {
    target: { value: "1" },
  });
  assert.equal(quarterlyNet(), money(-20));
  campaign.unmount();
  const measures = render(createElement(ImpactReview, { mode: "measures" }));
  assert.ok(measures.container.textContent!.includes(money(765)));
  assert.equal(measures.container.querySelector("details"), null);
  assert.doesNotMatch(measures.container.textContent!, /Campaign spending/);
});

test("card finishes reflect scale, service and late settlements", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { DisasterCards } = await import("../src/components/ImpactReview");
  const storm = {
    ...hazardImpact("Storm Iris"),
    claims: 1,
    settled: 1,
    gross: 49999,
    rep: 0.1,
  };
  const pending = { ...storm, claims: 10, settled: 9 };
  game.impact.current.hazards = {
    1: storm,
    2: { ...storm, prevented: 1 },
    3: { ...storm, rep: -0.25 },
    4: { ...storm, gross: 50000, days: 2 * game.p.late + 1 },
    5: { ...storm, gross: 50000, rep: 0.09 },
    6: { ...hazardImpact("Theft wave"), prevented: 50000 },
    7: pending,
    8: { ...storm, claims: 9, settled: 9 },
    9: { ...storm, rep: -0.24 },
    10: { ...storm, gross: 50000, days: game.p.late },
    11: { ...storm, gross: 50000, days: game.p.late + 1 },
    12: { ...storm, claims: 2, settled: 2, days: 4 * game.p.late },
    13: { ...storm, claims: 2, settled: 2, days: 4 * game.p.late + 1 },
  };
  game.impact.history = [];
  const ui = render(createElement(DisasterCards));
  const cards = ui.getAllByRole("article");
  assert.deepEqual(
    cards.map((card) => card.firstElementChild?.getAttribute("data-finish")),
    [
      "standard",
      "foil",
      "damaged",
      "damaged",
      "standard",
      "foil",
      "standard",
      "standard",
      "standard",
      "foil",
      "standard",
      "standard",
      "damaged",
    ],
  );
  pending.settled++;
  ui.rerender(createElement(DisasterCards));
  assert.equal(cards[6].firstElementChild?.getAttribute("data-finish"), "foil");
  ui.unmount();
});

test("one epidemic card counts all 30 days of reports across New Year", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { DisasterCards } = await import("../src/components/ImpactReview");
  const initial = { ...defaults, cash: 3e7, samples: 1500 };
  const g = replay({
    seed: 293,
    initial,
    day: 730,
    logs: [
      { day: 0, kind: "decision", action: { kind: "office", city: 0 } },
      {
        day: 0,
        kind: "decision",
        action: { kind: "staff", team: 0, delta: 1 },
      },
      {
        day: 0,
        kind: "decision",
        action: { kind: "staff", team: 1, delta: 2 },
      },
      {
        day: 0,
        kind: "decision",
        action: { kind: "product", line: 3, value: standard(initial, 3) },
      },
    ],
  });
  const event = g.impact.current.hazards[-6];
  const pending = g.incidentReports.filter((r) => r.claim.hazard === -6);
  assert.ok(pending.length);
  const total = event.claims + pending.length;
  game.impact = g.impact;
  const ui = render(createElement(DisasterCards));
  const card = () => ui.getByText("Epidemic").closest("article")!;
  assert.ok(card().textContent!.includes(" / " + rounded(event.claims)));
  for (let i = 0; i < 29; i++) tick(g);
  ui.rerender(createElement(DisasterCards));
  assert.equal(
    card().querySelectorAll("dd")[1].textContent,
    rounded(event.settled) + " / " + rounded(total),
  );
});

test("first-quarter cards survive the eight-quarter trend window and reloading", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { ImpactReview, DisasterCards } =
    await import("../src/components/ImpactReview");
  const played = replay({
    seed: 1,
    initial: { ...defaults, samples: 100 },
    day: 1000,
    logs: [{ day: 0, kind: "decision", action: { kind: "office", city: 0 } }],
  });
  const first = played.impact.history.at(-1)!;
  assert.equal(first.quarter, 0);
  const event = Object.values(first.hazards)[0];
  assert.ok(event);
  // This office-only replay has no policies. Give one disaster a prevention result.
  event.prevented = 50000;
  const raw = serializeGame(played);
  for (const save of [raw, "lz:" + LZ.compressToUTF16(raw)]) {
    game.impact = deserializeGame(save).impact;
    const ui = render(
      createElement(
        Fragment,
        null,
        createElement(DisasterCards),
        createElement(ImpactReview, {}),
      ),
    );
    const select = ui.getByRole("combobox") as HTMLSelectElement;
    assert.equal(select.options.length, 8);
    assert.equal(select.options[7].value, "2");
    fireEvent.change(select, { target: { value: "2" } });
    const oldest = ui.getAllByRole("article").at(-1)!;
    assert.equal(ui.getAllByRole("article").length, 1);
    assert.equal(oldest.firstElementChild?.getAttribute("data-finish"), "foil");
    assert.ok(oldest.textContent!.includes(event.name));
    assert.match(oldest.textContent!, /Q1 2025/);
    ui.unmount();
  }
});
