import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { money } from "../src/lib/format";

test("decision trends stop at the selected quarter and show no invented baseline", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { ImpactReview } = await import("../src/components/ImpactReview");
  game.impact.history = [300, 100, 150].map((fraud, i) => ({
    ...game.impact.current,
    quarter: 2 - i,
    fraud,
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
  const { container } = render(createElement(ImpactReview));
  fireEvent.click(container.querySelector("summary")!);
  const row = () => container.querySelector("tbody tr")!;
  assert.equal(row().querySelector(".good")?.textContent, "+" + money(200));
  const select = container.querySelector("select")!;
  fireEvent.change(select, { target: { value: "1" } });
  assert.equal(row().querySelector(".bad")?.textContent, "−" + money(50));
  assert.equal(row().querySelectorAll("[title]").length, 2);
  assert.equal(row().querySelector("strong")?.textContent, money(100));
  fireEvent.change(select, { target: { value: "0" } });
  assert.equal(row().querySelectorAll("td").length, 1);
});
