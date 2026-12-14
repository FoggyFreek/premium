import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  defaults as p,
  world,
  standard,
  demand,
  protection,
  expectedPayout,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { act } from "../src/engine/actions";

test("a deductible at mean covered damage still pays on larger losses", () => {
  // For mean = strike and sigma = 1, the paid share is 2 Phi(0.5) - 1.
  assert.ok(Math.abs(expectedPayout(200, 200, 1) - 76.58498) < 0.001);
  assert.equal(expectedPayout(200, 200, 0), 0);
  assert.equal(expectedPayout(200, 0, 1), 200);
  const share = protection(p, 0.1, 200, 2000);
  assert.ok(share > 0 && share < 0.04);
  assert.ok(demand(p, 180, p.rate0, 50, share) < 0.01);
  assert.equal(demand(p, 1, p.rate0, 100, 0), 0);
});

test("demand stays bounded and moves with customer value across all lines and slider extremes", () => {
  world.lines.forEach((_, line) => {
    const score = (price: number, cover: number, excess: number) =>
      demand(
        p,
        price,
        p["rate" + line],
        50,
        protection(p, cover, excess, p["sev" + line]),
      );
    for (const price of [1, 50, 180, 1000])
      for (const cover of [0.1, 0.5, 1])
        for (const excess of [0, 100, 200]) {
          const n = score(price, cover, excess);
          assert.ok(n >= 0 && n <= 1);
          assert.ok(n <= score(price, 1, excess));
          assert.ok(n <= score(price, cover, 0));
          assert.ok(n >= score(1000, cover, excess));
        }
    assert.ok(score(180, 0.1, 200) < score(180, 0.1, 0));
  });
});

test("local sales bonuses cannot rescue low protection and existing buyers reconsider at renewal", () => {
  function launch() {
    const g = create(42139);
    act(g, { kind: "office", city: 0 });
    return g;
  }
  function sell(g: ReturnType<typeof launch>, cover: number, excess: number) {
    act(g, {
      kind: "product",
      line: 0,
      value: { ...standard(g.p, 0), base: 180, cover, excess },
    });
    for (let d = 0; d < 365; d++) tick(g);
    assert.equal(g.ending, "");
  }
  const weak = launch(),
    full = launch();
  sell(weak, 0.1, 200);
  sell(full, 1, 0);
  assert.ok(full.policies > 1000);
  assert.ok(weak.policies < full.policies * 0.05);
  sell(full, 0.1, 200);
  const renewal = full.lineHistory[1].lines[0];
  assert.ok(
    renewal.eligible > 1000 && renewal.renewals < renewal.eligible * 0.1,
  );
});
