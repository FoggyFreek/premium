import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import LZ from "lz-string";
import { createChartWindow } from "./chartWindow";
import { money } from "../src/lib/format";
import { hazardImpact } from "../src/engine/impact";
import { defaults } from "../src/engine/model";
import { replay } from "../src/engine/replay";
import { deserializeGame, serializeGame } from "../src/stores/save";

test("decision trends stop at the selected quarter and show no invented baseline", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { ImpactReview } = await import("../src/components/ImpactReview");
  game.impact.current.hazards[1] = hazardImpact("Storm Iris");
  const firstQuarter = render(createElement(ImpactReview, {}));
  assert.equal(firstQuarter.container.childElementCount, 0);
  game.impact.current.hazards[1].claims = 1;
  firstQuarter.rerender(createElement(ImpactReview, {}));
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
      days: 7,
      rep: -0.25,
    },
    2: { ...hazardImpact("The Val floods"), claims: 1, settled: 1, rep: 0.1 },
    3: { ...hazardImpact("Theft wave"), prevented: 125 },
    4: { ...hazardImpact("Wildfire near Highfold"), claims: 1 },
    5: { ...hazardImpact("Motorway pile-up · Aurel"), claims: 2 },
    6: hazardImpact("Epidemic"),
  };
  const { container, unmount, getByRole } = render(
    createElement(ImpactReview, {}),
  );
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
  assert.deepEqual(stats(events[1]), ["-0.25", "2 / 3", "3.5"]);
  assert.match(events[2].textContent!, /floods.*Handled/);
  assert.deepEqual(stats(events[2]), ["+0.10", "1 / 1", "0.0"]);
  assert.ok(events[3].textContent!.includes(money(125, true) + " saved"));
  assert.deepEqual(stats(events[3]), ["—", "—", "—"]);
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
  const storm = getByRole("button", { name: "About Storm Iris" });
  fireEvent.click(storm);
  assert.match(
    getByRole("tooltip").textContent!,
    /Gross claims.*Settlements paid.*Estimated losses avoided/,
  );
  fireEvent.click(storm);
  const table = getByRole("table", { name: "Quarterly results" });
  assert.ok(table.parentElement?.nextElementSibling?.contains(events[0]));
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
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { ImpactReview } = await import("../src/components/ImpactReview");
  const storm = {
    ...hazardImpact("Storm Iris"),
    claims: 1,
    settled: 1,
    gross: 24999,
    rep: 0.05,
  };
  const pending = { ...storm, claims: 5, settled: 4 };
  game.impact.current.hazards = {
    1: storm,
    2: { ...storm, prevented: 1 },
    3: { ...storm, rep: -0.1 },
    4: { ...storm, gross: 25000, days: game.p.late + 1 },
    5: { ...storm, gross: 25000, rep: 0 },
    6: { ...hazardImpact("Theft wave"), prevented: 25000 },
    7: pending,
  };
  game.impact.history = [];
  const ui = render(createElement(ImpactReview, {}));
  const cards = ui.getAllByRole("article");
  assert.deepEqual(
    cards.map((card) => card.dataset.finish),
    ["standard", "foil", "damaged", "damaged", "standard", "foil", "standard"],
  );
  pending.settled++;
  ui.rerender(createElement(ImpactReview, {}));
  assert.equal(cards[6].dataset.finish, "foil");
  fireEvent.click(cards[6].querySelector("button")!);
  assert.match(ui.getByRole("tooltip").textContent!, /Foil card/);
  fireEvent.click(cards[6].querySelector("button")!);
  fireEvent.click(cards[2].querySelector("button")!);
  assert.match(ui.getByRole("tooltip").textContent!, /Damaged card/);
  ui.unmount();
});

test("first-quarter cards survive the eight-quarter trend window and reloading", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { ImpactReview } = await import("../src/components/ImpactReview");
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
  event.prevented = 30000;
  const raw = serializeGame(played);
  for (const save of [raw, "lz:" + LZ.compressToUTF16(raw)]) {
    game.impact = deserializeGame(save).impact;
    const ui = render(createElement(ImpactReview, {}));
    const select = ui.getByRole("combobox") as HTMLSelectElement;
    assert.equal(select.options.length, 8);
    assert.equal(select.options[7].value, "2");
    fireEvent.change(select, { target: { value: "2" } });
    const oldest = ui.getAllByRole("article").at(-1)!;
    assert.equal(ui.getAllByRole("article").length, 1);
    assert.equal(oldest.dataset.finish, "foil");
    assert.ok(oldest.textContent!.includes(event.name));
    assert.match(oldest.textContent!, /Q1 2025/);
    ui.unmount();
  }
});
