import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { create, defaults } from "../src/engine/model";
import {
  hrSupport,
  onboardingOutput,
  yearlyDevelopment,
} from "../src/engine/hr";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { replay } from "../src/engine/replay";

function setup(hr: number) {
  const g = create(42, { ...defaults, samples: 500, turnover: 0 });
  act(g, { kind: "office", city: 0 });
  if (hr) act(g, { kind: "staff", team: 6, delta: hr });
  act(g, { kind: "staff", team: 1, delta: 1 });
  return g;
}

test("HR improves recruitment and development within headcount and skill limits", () => {
  const g = setup(1);
  assert.equal(hrSupport(g), 0.8);
  assert.equal(g.teams[1].skill, 4.8);
  assert.equal(g.teams[6].skill, 4);
  assert.ok(yearlyDevelopment(g) > 0);
  g.rules.training = g.p.training;
  assert.ok(Math.abs(yearlyDevelopment(g) - 1.56) < 1e-8);
  tick(g);
  assert.ok(g.teams[1].skill > 4.8);
  act(g, { kind: "staff", team: 0, delta: 38 });
  const partial = hrSupport(g);
  assert.equal(partial, g.teams[6].skill / 10);
  act(g, { kind: "staff", team: 6, delta: 1 });
  assert.ok(hrSupport(g) > partial);
  assert.ok(hrSupport(g) <= 1);
});

test("HR reduces overload sickness and speeds recovery", () => {
  for (const overloaded of [false, true]) {
    const [without, withHR] = [setup(0), setup(1)];
    for (const g of [without, withHR]) {
      g.day = 6;
      g.teams[1].sick = 0.2;
      if (overloaded) {
        g.teams[1].over = 30;
        g.p.load = -1;
      }
      tick(g);
    }
    assert.ok(withHR.teams[1].sick < without.teams[1].sick);
    assert.equal(without.teams[1].sick > 0.2, overloaded);
  }
});

test("HR shortens onboarding and earned progress survives turnover and saves", () => {
  const g = setup(1),
    other = setup(0);
  assert.equal(onboardingOutput(g, 1), 0.75);
  for (let i = 0; i < 25; i++) {
    tick(g);
    tick(other);
  }
  assert.equal(onboardingOutput(g, 1), 1);
  assert.ok(onboardingOutput(other, 1) < 1);
  act(g, { kind: "staff", team: 6, delta: -1 });
  assert.equal(onboardingOutput(g, 1), 1);
  const restored = deserializeGame(serializeGame(other));
  for (let i = 25; i < 61; i++) {
    tick(other);
    tick(restored);
  }
  assert.deepEqual(restored.teams, other.teams);
  assert.equal(onboardingOutput(other, 1), 1);
});

test("saved replays keep the HR rules in force when hires occurred", () => {
  const run = {
    seed: 42,
    initial: { ...defaults, samples: 500, turnover: 0 },
    growthStart: 0,
    day: 5,
    logs: [
      {
        kind: "decision",
        day: 0,
        action: { kind: "office" as const, city: 0 },
      },
      {
        kind: "decision",
        day: 0,
        action: { kind: "staff" as const, team: 6, delta: 1 },
      },
      {
        kind: "decision",
        day: 0,
        action: { kind: "staff" as const, team: 1, delta: 1 },
      },
    ],
  };
  const old = replay(run),
    current = replay({ ...run, hrStart: 0 });
  assert.equal(old.teams[1].skill, 4);
  assert.equal(onboardingOutput(old, 1), 1);
  const live = setup(1);
  for (let i = 0; i < 5; i++) tick(live);
  assert.deepEqual(current.teams, live.teams);
});
