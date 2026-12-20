import type { Game } from "./model";

type Stay = "price" | "cover" | "loyalty" | "service" | "trust" | "partner";
type Leave =
  | "expensive"
  | "coverGap"
  | "poorService"
  | "distrust"
  | "switch"
  | "declined"
  | "excluded"
  | "suspended"
  | "retired"
  | "partnerEnded";

export type Reviews = {
  stayed: Partial<Record<Stay, number>>;
  left: Partial<Record<Leave, number>>;
};

// Count the expiring book, even when a partner migration changes group size.
export function recordReview(
  g: Game,
  line: number,
  count: number,
  reason: Stay | Leave,
) {
  const row = g.lines[line];
  const reviews = (row.reviews ??= { stayed: {}, left: {} });
  row.eligible += count;
  switch (reason) {
    case "price":
    case "cover":
    case "loyalty":
    case "service":
    case "trust":
    case "partner":
      reviews.stayed[reason] = (reviews.stayed[reason] ?? 0) + count;
      break;
    default:
      reviews.left[reason] = (reviews.left[reason] ?? 0) + count;
  }
}

// A choice has several influences. Reuse the uniform position within the
// observed outcome's interval to sample one representative reason, without
// drawing again or changing the renewal decision.
export function customerReason(
  roll: number,
  chance: number,
  service: number,
  trust: number,
  offer?: {
    value: number;
    loyalty: number;
    priceEdge: number;
    propensity: number;
  },
): Stay | Leave {
  if (roll < chance) {
    const weights: [Stay, number][] = [
      ["service", service],
      ["trust", trust],
      ["price", offer?.priceEdge ?? 0],
      ["cover", offer ? offer.value * offer.propensity : 0],
    ];
    return pick(
      roll / Math.min(chance, 1),
      weights,
      offer ? "loyalty" : "partner",
      offer?.loyalty ?? chance,
    );
  }
  const threshold = Math.max(0, chance);
  const weights: [Leave, number][] = [
    ["poorService", -service],
    ["distrust", -trust],
    ["expensive", -(offer?.priceEdge ?? 0)],
    ["coverGap", offer ? (1 - offer.value) * offer.propensity : 0],
  ];
  // Attribute only the remaining probability of leaving to a general switch.
  return pick(
    (roll - threshold) / (1 - threshold),
    weights,
    "switch",
    0,
    1 - threshold,
  );
}

function pick<T extends string>(
  fraction: number,
  weights: [T, number][],
  fallback: T,
  baseline: number,
  minimum = 0,
): T {
  const total = weights.reduce((sum, [, w]) => sum + Math.max(0, w), baseline);
  let position = fraction * Math.max(minimum, total);
  for (const [reason, weight] of weights) {
    position -= Math.max(0, weight);
    if (position < 0) return reason;
  }
  return fallback;
}
