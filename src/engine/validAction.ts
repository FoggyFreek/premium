import { type Action, world } from "./model";

// The decisions a player can actually make, checked before a shared run is
// replayed. act() judges whether a decision fits the game. This judges whether
// the interface could have sent it, so a forged log cannot slip in a negative
// training budget or a product with fields players never see.
type Check = (value: unknown) => boolean;
type Shape = Record<string, Check>;

const whole =
  (min: number, max: number): Check =>
  (v) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const finite: Check = (v) => Number.isFinite(v);
const flag: Check = (v) => typeof v === "boolean";
const text: Check = (v) => typeof v === "string" && v.length <= 80;
const among =
  (...options: unknown[]): Check =>
  (v) =>
    options.includes(v);
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const list =
  (check: Check, max = 100): Check =>
  (v) =>
    Array.isArray(v) && v.length <= max && v.every(check);
const shape =
  (fields: Shape): Check =>
  (v) =>
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).every((key) => Object.hasOwn(fields, key)) &&
    Object.entries(fields).every(([key, check]) =>
      check((v as Record<string, unknown>)[key]),
    );

const id = whole(0, 1e9),
  day = whole(0, 25 * 365),
  line = whole(0, world.lines.length - 1),
  area = whole(0, world.cities.length - 1),
  team = whole(0, world.teams.length - 1),
  sector = whole(0, world.sectors.length - 1),
  // Study filters use −1 for "all".
  filter = whole(-1, 1e4);
const services = shape({ accept: flag, claims: flag });
const measures = list(text);
const product = shape({
  base: finite,
  cover: finite,
  excess: finite,
  proof: flag,
  frame: flag,
  wait: flag,
  bundle: flag,
  measures: optional(measures),
  regions: optional(list(finite, world.cities.length)),
  // Launching always goes through the module editor. act() checks the limits.
  modules: list(
    shape({
      id: text,
      mode: among("included", "optional"),
      limit: finite,
      price: finite,
      byObject: optional(list(finite, 4)),
    }),
  ),
});

const on = whole(0, 1);
const rules: Shape = {
  min: whole(18, 90),
  max: whole(18, 90),
  strict: whole(0, 100),
  training: whole(0, 1e5),
  legal: whole(0, 2),
  skipConditions: on,
  skipInvestigations: on,
  reviewAll: on,
  ...Object.fromEntries(world.cities.map((_, i) => ["block" + i, on])),
  ...Object.fromEntries(
    [...world.traits, ...world.illegal].map(([key]) => [key, on]),
  ),
  ...Object.fromEntries(
    ["fraudRecord", "arrears", "repeated", "valuable"].map((key) => [
      key,
      whole(0, 2),
    ]),
  ),
  ...Object.fromEntries(world.lines.map((_, i) => ["stp" + i, whole(0, 1e6)])),
};

// A new kind of action does not compile until it has a shape here. Ranked
// companies cannot tune the balance.
const shapes: Record<Action["kind"], Shape | null> = {
  prevent: {
    plan: shape({
      key: text,
      line: filter,
      area: filter,
      source: filter,
      segment: filter,
      weeks: whole(0, 520),
      budget: whole(0, 100),
      start: day,
      cap: whole(0, Number.MAX_SAFE_INTEGER),
      watch: optional(whole(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)),
    }),
  },
  stopPrevention: { id },
  reinsurance: {
    year: whole(0, 25),
    choice: shape({ xl: finite, stop: finite }),
  },
  office: { city: area },
  branch: { area, level: among(1, 2) },
  product: { line, value: (v) => v === null || product(v) },
  region: { line, area, value: finite },
  rule: { key: text, value: finite },
  staff: { team, delta: whole(-1000, 1000) },
  dismissResignation: { team, day },
  trade: { sector, amount: finite },
  short: { sector, amount: finite },
  sprintCapacity: { value: whole(0, 1000) },
  backlog: { projects: list(text) },
  hotfix: { system: whole(0, 3) },
  respond: { id, choice: whole(0, 2), remember: optional(flag) },
  forgetResponse: { type: whole(0, 1000) },
  reinforce: { id },
  decide: { id, accept: flag, condition: optional(flag) },
  claim: { id, choice: among("Pay", "Investigate") },
  assess: {
    id,
    ruling: shape({
      lines: list(shape({ option: whole(0, 100), source: text })),
      reason: among("pay", "exclude", "fraud"),
      source: text,
    }),
  },
  askClaim: { id, question: text },
  extendClaim: { id },
  decideClaim: {
    id,
    verdict: among("grant", "reject"),
    citation: optional(text),
  },
  analyse: { id },
  decline: { id },
  terminate: { id },
  reviewPartner: { id },
  counterPartner: {
    id,
    cuts: shape({
      price: optional(whole(0, 100)),
      distribution: optional(whole(0, 100)),
      accept: optional(whole(0, 100)),
      claims: optional(whole(0, 100)),
    }),
    services: optional(services),
  },
  renewPartner: { id, measures: optional(measures) },
  adjustPartner: { id, plan: among("standard", "repair", "expand") },
  accept: { id, services: optional(services) },
  study: {
    intro: optional(flag),
    focus: shape({
      line: filter,
      segment: filter,
      peril: filter,
      area: filter,
      channel: filter,
      age: filter,
      partner: optional(filter),
      multi: optional(
        shape({
          product: optional(list(filter)),
          province: optional(list(filter)),
          channel: optional(list(filter)),
          age: optional(list(filter)),
          partner: optional(list(filter)),
        }),
      ),
    }),
    metric: among("frequency", "severity", "loss"),
    from: whole(0, 300),
    to: whole(0, 300),
  },
  readPaper: {},
  closeAudit: {},
  tune: null,
};

export function validAction(value: unknown): value is Action {
  if (!value || typeof value !== "object") return false;
  const { kind, ...fields } = value as { kind: Action["kind"] };
  const expected = Object.hasOwn(shapes, kind) && shapes[kind];
  if (!expected || !shape(expected)(fields)) return false;
  if (kind !== "rule") return true;
  const { key, value: setting } = fields as { key: string; value: number };
  return Object.hasOwn(rules, key) && rules[key](setting);
}
