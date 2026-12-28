import type { Game } from "./model";
import { cost } from "./posting";
import { bonus } from "./systemStatus";

// Relative paperwork per contract in product order. Fixed by product, so
// changing the quoted price never changes the cost of processing a file.
const workload = [1, 1, 0.1, 0.07, 0.25, 0.2, 0.08, 0.03];

function serviceRates(g: Game) {
  return {
    policy: 33.25 * (1 - bonus(g, "policyAdmin")),
    correspondence: 17.1 * (1 - bonus(g, "correspondence")),
    payments: 11.4 * (1 - bonus(g, "payments")),
  };
}

// Accrue on the same book that earns today's premium, including servicing
// acquired books. Binding and claims intake are separate, one-off tasks.
export function servicePolicies(g: Game) {
  if (!g.policies) return;
  const years =
    g.lines.reduce((sum, line, i) => sum + line.active * workload[i], 0) / 365;
  const rates = serviceRates(g);
  const policyAdmin = years * rates.policy;
  const correspondence = years * rates.correspondence;
  const payments = years * rates.payments;
  cost(g, policyAdmin + correspondence + payments, {
    policyAdmin,
    correspondence,
    payments,
  });
}

export function documentCost(g: Game, line: number) {
  return workload[line] * 42.75 * (1 - bonus(g, "documents"));
}

export function intakeCost(g: Game, line: number) {
  return workload[line] * 114 * (1 - bonus(g, "claimIntake"));
}

export function serviceCost(g: Game, line: number) {
  const rates = serviceRates(g);
  return (
    workload[line] * (rates.policy + rates.correspondence + rates.payments)
  );
}
