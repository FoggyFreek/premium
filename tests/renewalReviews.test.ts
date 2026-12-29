import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import LZ from "lz-string";
import { replay } from "../src/engine/replay";
import { defaults, standard, world, type Action } from "../src/engine/model";
import { customerReason } from "../src/engine/renewalReviews";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { CustomerReviews } from "../src/features/products/CustomerReviews";
import { setLanguage } from "../src/lib/i18n";

test("renewal feedback reconciles direct and partner policies across years, replay and saves", () => {
  const initial = { ...defaults, cash: 3 * defaults.cash };
  const launch: Action[] = [
    { kind: "office", city: 0 },
    ...world.lines.map((_, line) => ({
      kind: "product" as const,
      line,
      value: standard(initial, line),
    })),
    { kind: "staff", team: 1, delta: 3 },
  ];
  const run = {
    seed: 23,
    initial,
    day: 485,
    logs: [
      ...launch.map((action) => ({ day: 0, kind: "decision", action })),
      { day: 254, kind: "decision", action: { kind: "accept", id: 0 } as const },
    ],
  };
  const g = replay(run);
  assert.equal(g.day, 485);
  assert.ok(
    g.lineHistory[0].lines[world.partners[0].line].reviews?.stayed.partner,
  );
  for (const row of [...g.lineHistory[0].lines, ...g.lines]) {
    const { stayed, left } = row.reviews ?? { stayed: {}, left: {} };
    const sum = (counts: Record<string, number>) =>
      Object.values(counts).reduce((a, b) => a + b, 0);
    assert.equal(sum(stayed), row.renewals);
    assert.equal(sum(left), row.eligible - row.renewals);
  }
  const raw = serializeGame(g);
  for (const copy of [
    replay(run),
    deserializeGame(raw),
    deserializeGame("lz:" + LZ.compressToUTF16(raw)),
  ]) {
    assert.deepEqual(copy.lines, g.lines);
    assert.deepEqual(copy.lineHistory, g.lineHistory);
  }
});

test("customer reviews reflect the direction of service and pricing", () => {
  const offer = { value: 1, loyalty: 0.4, priceEdge: 0.2, propensity: 0.45 };
  assert.equal(customerReason(0.01, 0.8, 0.2, 0, offer), "service");
  assert.equal(customerReason(0.81, 0.8, -0.2, 0, offer), "poorService");
  assert.equal(customerReason(0.01, 0.8, 0, 0, offer), "price");
  assert.equal(
    customerReason(0.81, 0.8, 0, 0, { ...offer, priceEdge: -0.2 }),
    "expensive",
  );
});

test("reviews rank by policy count and use all responses on each side for shares", () => {
  const render = () =>
    renderToStaticMarkup(
      createElement(CustomerReviews, {
        product: "Auto",
        year: 2026,
        reviews: {
          stayed: { service: 1, price: 3, cover: 4, loyalty: 2 },
          left: { declined: 2 },
        },
      }),
    );
  setLanguage("en");
  const html = render();
  assert.ok(html.indexOf("Coverage") < html.indexOf("Competitive premium"));
  assert.match(html, /40\.0%/);
  assert.match(html, /100\.0%/);
  assert.doesNotMatch(html, /Good service/);
  try {
    setLanguage("nl");
    const nl = render();
    assert.match(nl, /Waarom klanten bleven/);
    assert.match(nl, /mijn verlenging werd geweigerd/);
    assert.match(nl, /40,0%/);
  } finally {
    setLanguage("en");
  }
});
