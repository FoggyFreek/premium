import test from "node:test";
import assert from "node:assert/strict";
import { labelPositions } from "../src/features/map/labelLayout";

const city = {
  x: 0,
  y: 0,
  kind: "city",
  width: 100,
  height: 32,
  gap: 18,
  bar: false,
} as const;
const town = {
  x: 60,
  y: 10,
  kind: "town",
  width: 44,
  height: 16,
  gap: 7,
  bar: false,
} as const;

test("town labels move clear of cities and return below their pins at higher zoom", () => {
  const labels = [city, town];
  assert.deepEqual(labelPositions(labels, 1), [
    { x: 0, y: 0 },
    { x: 0, y: -30 },
  ]);
  assert.deepEqual(labelPositions(labels, 2), [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]);
  assert.deepEqual(
    labelPositions(
      [
        { ...city, width: 160 },
        { ...town, width: 90 },
      ],
      2,
    )[1],
    { x: 0, y: -30 },
  );
});

test("names avoid other pins and keep the space above policy bars free", () => {
  const village = {
    ...town,
    kind: "village" as const,
    y: 24,
    width: 0,
    height: 0,
  };
  assert.deepEqual(labelPositions([town, village], 1), [
    { x: 0, y: -30 },
    null,
  ]);
  assert.deepEqual(labelPositions([{ ...town, bar: true }, village], 1)[0], {
    x: 29,
    y: -15,
  });
  const surrounding = [
    [0, 14],
    [0, -14],
    [17, 0],
    [-17, 0],
  ].map(([dx, dy]) => ({ ...village, x: town.x + dx, y: town.y + dy }));
  assert.equal(labelPositions([town, ...surrounding], 1)[0], null);
});
