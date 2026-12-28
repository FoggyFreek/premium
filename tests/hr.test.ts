import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import { create, defaults } from "../src/engine/model";
import {
  annualSkillChange,
  hrSupport,
  maintenanceBudget,
  onboardingOutput,
} from "../src/engine/hr";
import { tick } from "../src/engine/tick";
import { salary } from "../src/engine/markets";
import { developmentPreview } from "../src/engine/review";
import { deserializeGame, serializeGame } from "../src/stores/save";
import { replay } from "../src/engine/replay";

function setup(hr: number) {
  const g = create(42, { ...defaults, samples: 500, turnover: 0 });
  act(g, { kind: "office", city: 0 });
  if (hr) act(g, { kind: "staff", team: 6, delta: hr });
  act(g, { kind: "staff", team: 1, delta: 1 });
  return g;
}

test("staff lose one point gradually over a year and training offsets the loss", () => {
  for (const [training, change] of [
    [0, -1],
    [15000, 0],
    [30000, 0.5],
  ]) {
    const g = setup(0);
    act(g, { kind: "rule", key: "training", value: training });
    for (let day = 1; day <= 365; day++) {
      tick(g);
      assert.ok(Math.abs(g.teams[1].skill - (4 + (day * change) / 365)) < 1e-9);
    }
    assert.equal(g.teams[0].skill, 4);
    assert.equal(g.day, 365);
  }
});

test("skill stops at one and can recover through training", () => {
  const g = setup(0);
  g.teams[1].skill = 1.001;
  tick(g);
  assert.equal(g.teams[1].skill, 1);
  g.rules.training = 30000;
  tick(g);
  assert.equal(g.teams[1].skill, 1 + 0.5 / 365);
});

test("HR coaching reduces the budget needed to hold skill and continues at the cap", () => {
  const g = setup(1);
  assert.equal(maintenanceBudget(g, 0), 15000);
  assert.equal(maintenanceBudget(g, 1), 8000);
  g.rules.training = maintenanceBudget(g);
  const starting = g.teams[1].skill;
  tick(g);
  assert.equal(g.teams[1].skill, starting);
  assert.equal(g.teams[6].skill, 4);
  g.teams[1].skill = 5;
  const coaching = 0.2 * hrSupport(g);
  tick(g);
  assert.equal(g.teams[1].skill, 5 + (coaching - 1) / 365);
});

test("a day at maximum skill skips paid training, then decay restarts it", () => {
  const g = setup(0);
  g.teams[1].skill = 5;
  g.rules.training = 30000;
  const base = salary(g.p, 1);
  tick(g);
  assert.equal(g.teams[1].skill, 5 - 1 / 365);
  assert.equal(g.y.items.salary1, base / 365);
  tick(g);
  assert.ok(Math.abs(g.teams[1].skill - (5 - 0.5 / 365)) < 1e-9);
  tick(g);
  assert.equal(g.teams[1].skill, 5);
  assert.ok(Math.abs(g.y.items.salary1 - (3 * base + 60000) / 365) < 1e-9);
});

test("training stops at skill 5 and resumes when hiring lowers team skill", () => {
  const g = setup(0);
  act(g, { kind: "staff", team: 8, delta: 1 });
  act(g, { kind: "rule", key: "training", value: 30000 });
  g.teams[8].skill = 4.99999;
  const base = salary(g.p, 8);
  tick(g);
  assert.equal(g.teams[8].skill, 5);
  assert.equal(g.y.items.salary8, (base + 30000) / 365);
  assert.equal(developmentPreview(g, []).payroll, (base * 7) / 365);
  assert.equal(g.y.items.salary1, (salary(g.p, 1) + 30000) / 365);
  act(g, { kind: "staff", team: 8, delta: 1 });
  assert.ok(g.teams[8].skill < 5);
  assert.equal(
    developmentPreview(g, []).payroll,
    (2 * (base + 30000) * 7) / 365,
  );
  const before = g.y.items.salary8;
  tick(g);
  assert.equal(g.y.items.salary8, before + (2 * (base + 30000)) / 365);
});

test("HR improves recruitment and development within headcount and skill limits", () => {
  const g = setup(1);
  assert.equal(hrSupport(g), 0.8);
  assert.equal(hrSupport(g, 8), 0.8);
  assert.equal(hrSupport(g, 9), (10 / 11) * 0.8);
  assert.equal(g.teams[1].skill, 4.8);
  assert.equal(g.teams[6].skill, 4);
  assert.equal(annualSkillChange(g, 1, 30000), 1.1);
  g.rules.training = g.p.training;
  assert.ok(Math.abs(annualSkillChange(g) - 0.28) < 1e-8);
  tick(g);
  assert.ok(g.teams[1].skill > 4.8);
  act(g, { kind: "staff", team: 0, delta: 18 });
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
  const current = replay(run);
  const live = setup(1);
  for (let i = 0; i < 5; i++) tick(live);
  assert.deepEqual(current.teams, live.teams);
});
