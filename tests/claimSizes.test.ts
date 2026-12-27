import test from "node:test";
import assert from "node:assert/strict";
import LZ from "lz-string";
import { closeMonth, newMonth, timeline } from "../src/engine/analytics";
import { claimDistribution, trackClaimSize } from "../src/engine/claimSizes";
import { create, defaults, type Claim } from "../src/engine/model";
import { modulePayment } from "../src/engine/moduleBook";
import { deserializeGame, serializeGame } from "../src/stores/save";

function claim(covered: number, overrides: Partial<Claim> = {}): Claim {
  const amount = Math.max(0, covered - 100);
  return {
    id: 1,
    agent: 0,
    area: 0,
    line: 4,
    amount,
    paid: amount,
    score: 0,
    day: 1,
    status: "Paid",
    fraud: "",
    shop: 0,
    filed: covered,
    valuation: {
      eligible: covered,
      share: 1,
      limit: 50000,
      excess: 100,
      due: amount,
    },
    ...overrides,
  };
}

test("inclusive claim bands and running counts use fixed storage per month", () => {
  const month = newMonth(0);
  const losses = [1, 100, 101, 250, 251, 500, 501, 1000, 1001, 2500, 2501];
  for (const n of losses) trackClaimSize(month, claim(n));
  const before = structuredClone(month);
  const { rows, totalCount, totalPaid } = claimDistribution([month], 4);
  assert.deepEqual(
    rows.map((r) => r.count),
    [2, 2, 2, 2, 2, 1],
  );
  assert.deepEqual(
    rows.map((r) => r.cumulative),
    [2, 4, 6, 8, 10, 11],
  );
  assert.equal(totalCount, losses.length);
  assert.equal(
    totalPaid,
    losses.reduce((s, n) => s + Math.max(0, n - 100), 0),
  );
  assert.deepEqual(month, before);
  for (let i = 0; i < 1000; i++) trackClaimSize(month, claim(100));
  assert.deepEqual(month.sizes![4][0], [1002, 0]);
});

test("closed direct losses use final covered values, including those below the original deductible", () => {
  const game = create(444, { ...defaults, samples: 100 });
  modulePayment(
    game,
    claim(400, {
      valuation: {
        eligible: 400,
        share: 0.75,
        limit: 220,
        excess: 100,
        due: 120,
      },
      paid: 60,
    }),
  );
  modulePayment(
    game,
    claim(180, {
      valuation: { eligible: 180, share: 0.5, limit: 500, excess: 100, due: 0 },
      paid: 0,
    }),
  );
  modulePayment(game, claim(400, { partner: 0 }));
  modulePayment(game, claim(400, { fraud: "Fraud" }));
  modulePayment(game, claim(0));
  closeMonth(game, 1);
  modulePayment(
    game,
    claim(650, { valuation: undefined, beforeDeductible: 650 }),
  );
  const raw = serializeGame(game);
  for (const saved of [raw, "lz:" + LZ.compressToUTF16(raw)]) {
    const restored = deserializeGame(saved);
    const months = timeline(restored);
    const { rows, totalCount, totalPaid } = claimDistribution(months, 4);
    assert.deepEqual(
      rows.map((r) => [r.count, r.paid]),
      [
        [1, 0],
        [1, 60],
        [0, 0],
        [1, 550],
        [0, 0],
        [0, 0],
      ],
    );
    assert.equal(totalCount, 3);
    assert.equal(totalPaid, 610);
    assert.equal(claimDistribution(months.slice(-1), 4).totalPaid, 550);
    assert.equal(claimDistribution(months, 0).totalCount, 0);
  }
  for (let i = 2; i <= 125; i++) closeMonth(game, i);
  assert.equal(claimDistribution(timeline(game), 4).totalCount, 3);
});
