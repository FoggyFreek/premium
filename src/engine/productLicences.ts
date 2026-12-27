import { world } from "./core";
import type { Game } from "./model";
import { news } from "./posting";
import { ratio } from "./state";

export const initialProducts = 2;
export const licenceVolumes = [750, 3000, 10000, 20000, 35000, 50000];
export const licenceSolvency = 125;
export const licenceReleaseDays = 90;

export type ProductLicence = {
  limit: number;
  releases: number[];
};

export function licensingEnabled(g: Game) {
  return (
    g.campaign?.mode === "ranked" ||
    !!g.campaign?.productLicences ||
    !!g.productLicence
  );
}

export function productLimit(g: Game) {
  return licensingEnabled(g)
    ? (g.productLicence?.limit ?? initialProducts)
    : world.lines.length;
}

export function availableProducts(g: Game) {
  return (
    productLimit(g) -
    g.products.filter(Boolean).length -
    (g.productLicence?.releases.length ?? 0)
  );
}

// Count policies, not households. Renewals preserve joined, including when
// the original application was approved some days after its quote.
export function matureDirectPolicies(g: Game) {
  if (g.day < 365) return 0;
  let count = 0;
  for (const id of g.book) {
    const policy = g.contracts[id];
    if (!policy || policy.partner !== undefined) continue;
    const a = g.agents[id];
    if (g.day - (policy.directSince ?? a.joined) >= 365) count += a.count;
  }
  return count;
}

function licence(g: Game) {
  return (g.productLicence ??= { limit: initialProducts, releases: [] });
}

export function releaseProductLater(g: Game) {
  if (licensingEnabled(g)) licence(g).releases.push(g.day + licenceReleaseDays);
}

// Daily close is the only point at which the regulator grants capacity.
// Applying a draft, buying a book or moving cash cannot trigger an approval.
export function reviewProductLicence(g: Game) {
  if (!licensingEnabled(g)) return;
  const pending = g.productLicence?.releases;
  if (pending) while (pending.length && pending[0] <= g.day) pending.shift();
  const limit = productLimit(g);
  const next = licenceVolumes[limit - initialProducts];
  if (
    next === undefined ||
    g.day < 365 ||
    g.policies < next ||
    ratio(g) < licenceSolvency
  )
    return;
  const mature = matureDirectPolicies(g);
  if (mature < next) return;
  const approval = licence(g);
  approval.limit =
    initialProducts + licenceVolumes.filter((n) => n <= mature).length;
  news(g, "Regulator approves up to " + approval.limit + " direct products");
}
