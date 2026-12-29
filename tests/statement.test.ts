import { test } from "node:test";
import assert from "node:assert/strict";
import { create, standard, incurred, world, type Game } from "../src/engine/model";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { statement, type Row } from "../src/engine/statement";

function company() {
  const g = create(7);
  act(g, { kind: "office", city: 1 });
  world.lines.forEach((_, line) =>
    act(g, { kind: "product", line, value: standard(g.p, line) }),
  );
  act(g, { kind: "staff", team: 1, delta: 3 });
  act(g, { kind: "staff", team: 2, delta: 1 });
  g.offers[0].arrives = 1;
  tick(g);
  act(g, { kind: "accept", id: 0 });
  return g;
}
const advance = (g: Game, day: number) => {
  while (g.day < day && !g.ending) tick(g);
};
const sum = (rows: Row[]) => rows.reduce((s, r) => s + r.value, 0);
const close = (a: number, b: number, what: string) =>
  assert.ok(Math.abs(a - b) < 1e-4, what + ": " + a + " != " + b);
function reconciles(s: ReturnType<typeof statement>) {
  close(sum(s.premium), s.totals.premium, "premium");
  close(sum(s.incurred), s.totals.incurred, "incurred");
  close(sum(s.costs), s.totals.costs, "costs");
  for (const r of [...s.premium, ...s.incurred, ...s.costs])
    if (r.children?.length) close(sum(r.children), r.value, r.key);
}

test("statement itemises premium, incurred and costs without a remainder", () => {
  const g = company();
  advance(g, 200);
  const s = statement(g);
  close(s.totals.incurred, incurred(g.y), "open-year incurred");
  reconciles(s);
  const keys = [...s.premium, ...s.incurred, ...s.costs].map((r) => r.key);
  assert.ok(!keys.some((k) => k.endsWith(".rest")), keys.join());
  // The partner's book shows inside its line, next to your own book.
  const liability = s.premium.find((r) => r.key === "premium.line7")!;
  assert.deepEqual(
    liability.children!.map((r) => r.key),
    ["premium.own7", "premium.partner0"],
  );
  const staff = s.costs.find((r) => r.label === "Staff")!;
  assert.ok(staff.children!.some((r) => r.label === "Claims salaries"));
  const distribution = s.costs.find((r) => r.label === "Distribution")!;
  const commission = distribution.children!.find((r) => r.key === "costs.partners")!;
  assert.equal(commission.label, "Partner commission");
  assert.ok(Math.abs(sum(commission.children!) - commission.value) < 0.05);
  assert.ok(distribution.children!.some((r) => r.key === "costs.acquisition"));
});
test("closed years keep their own breakdown", () => {
  const g = company();
  advance(g, 400);
  const year = g.lineHistory[0];
  assert.ok(year.items);
  const s = statement(g, year);
  close(s.totals.incurred, g.reports[0].claims, "report incurred");
  reconciles(s);
  assert.ok(!s.costs.some((r) => r.key === "costs.rest"));
});
