import { maxShortStopPct } from "./state";
import { defaults, world } from "./core";
import { catalogue, validSchedule } from "./coverage";
import { snapRegion, validLocalPrices } from "./formulas";
import { maxTraining, trainingStep } from "./hr";
import { LOCAL_PRICING, measureById } from "./risk";
import type { Action, Product } from "./model";
import {
  moduleLimitRange,
  modulePriceMax,
  productLimits,
} from "./productLimits";

// The decisions a player can actually make, checked before a shared run is
// replayed. act() judges whether a decision fits the game. This judges whether
// the interface could have sent it, so a forged log cannot slip in a negative
// training budget or a product with fields players never see.
type Check = (value: unknown) => boolean;
type Shape = Record<string, Check>;

const whole =
  (min: number, max: number, step = 1): Check =>
  (v) =>
    typeof v === "number" &&
    Number.isInteger(v) &&
    v >= min &&
    v <= max &&
    (v - min) % step === 0;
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
const regionalPrice: Check = (v) =>
  typeof v === "number" && snapRegion(v) === v;
const product = shape({
  base: finite,
  cover: finite,
  excess: finite,
  proof: flag,
  frame: flag,
  wait: flag,
  measures: optional(measures),
  regions: optional(list(regionalPrice, world.cities.length)),
  localPrices: optional(validLocalPrices),
  // Ranked companies start without legacy per-object prices.
  modules: list(
    shape({
      id: text,
      mode: among("included", "optional"),
      limit: finite,
      price: finite,
    }),
  ),
});

function editorTerms(line: number, x: Product) {
  const { rate, excess } = productLimits(line);
  if (
    !whole(rate.min, rate.max)(x.base) ||
    !whole(excess.min, excess.max)(x.excess) ||
    Math.round(x.cover * 100) / 100 !== x.cover ||
    !validSchedule(line, x)
  )
    return false;
  return x.modules!.every((m) => {
    const spec = catalogue[line].find((s) => s.id === m.id)!;
    const { min, max, step } = moduleLimitRange(
      defaults,
      line,
      spec,
      spec.limit,
    );
    // An item can inherit a smaller limit from its parent when added or reset.
    const parent = catalogue[line][spec.peril];
    const lower =
      spec.kind === "item"
        ? Math.min(
            min,
            moduleLimitRange(defaults, line, parent, parent.limit).min,
          )
        : min;
    return (
      whole(lower, max, step)(m.limit) &&
      m.price <= modulePriceMax(defaults, line, spec)
    );
  });
}

const on = whole(0, 1);
const rules: Shape = {
  min: whole(18, 90),
  max: whole(18, 90),
  strict: whole(0, 100),
  training: whole(0, maxTraining, trainingStep),
  outageHelp: whole(0, 2),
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
  region: { line, area, value: regionalPrice },
  rule: { key: text, value: finite },
  staff: { team, delta: among(-1, 1) },
  dismissResignation: { team, day },
  trade: { sector, amount: finite },
  short: {
    sector,
    amount: finite,
    stopPct: optional(whole(1, maxShortStopPct)),
  },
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
    topic: optional(text),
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
  const action = value as Action;
  const { kind, ...fields } = action;
  const expected =
    typeof kind === "string" && Object.hasOwn(shapes, kind) && shapes[kind];
  if (!expected || !shape(expected)(fields)) return false;
  if (action.kind === "study" && action.topic !== undefined) {
    const option = measureById.get(action.topic);
    return (
      !!option &&
      !option.project &&
      !action.intro &&
      (option.id === LOCAL_PRICING ||
        (option.line >= 0 && option.line === action.focus.line))
    );
  }
  if (action.kind === "product")
    return action.value === null || editorTerms(action.line, action.value);
  if (action.kind === "rule")
    return Object.hasOwn(rules, action.key) && rules[action.key](action.value);
  return true;
}
