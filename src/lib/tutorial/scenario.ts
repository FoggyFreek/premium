import { act } from "../../engine/actions";
import { schedule, selectTerms } from "../../engine/coverage";
import {
  create,
  defaults,
  events,
  type Action,
  type Game,
  type Params,
  type Product,
} from "../../engine/model";
import { quote } from "../../engine/formulas";
import { issue } from "../../engine/policies";
import { tick } from "../../engine/tick";

// Teams, lines and capitals in world.json order.
export const Team = {
  Underwriting: 0,
  Claims: 1,
  Fraud: 2,
  Analysts: 3,
  Service: 4,
  Compliance: 5,
  HR: 6,
  Investments: 7,
  ICT: 8,
  Jurists: 9,
} as const;
export const Line = {
  Car: 0,
  Motorbike: 1,
  Bike: 2,
  Travel: 3,
  Caravan: 4,
  Buildings: 5,
  Contents: 6,
  Liability: 7,
} as const;
export const City = {
  Aurel: 0,
  Brennick: 1,
  Highfold: 2,
  Saltmere: 3,
} as const;

type Staff = Partial<Record<keyof typeof Team, number>>;
export const hire = (staff: Staff): Action[] =>
  Object.entries(staff).flatMap(([team, count]) =>
    Array.from({ length: Math.abs(count) }, (): Action => ({
      kind: "staff",
      team: Team[team as keyof typeof Team],
      delta: Math.sign(count),
    })),
  );
export const rule = (key: string, value: number): Action => ({
  kind: "rule",
  key,
  value,
});
export const perform = (g: Game, actions: Action[]) =>
  actions.forEach((a) => {
    if (!act(g, a)) throw Error("Refused " + JSON.stringify(a));
  });

export function company(
  seed: number,
  city: number,
  staff: Staff = {},
  settings: Params = {},
) {
  const g = create(seed, { ...defaults, years: 10, ...settings });
  // Claim interviews stop the clock. Only their own lesson has them.
  g.interviews = null;
  // Enough training to hold skills level, so a lesson shows its own problem.
  perform(g, [
    { kind: "office", city },
    rule("training", 8000),
    ...hire(staff),
  ]);
  return g;
}

export function sell(
  g: Game,
  line: number,
  price = 1,
  change: Partial<Product> = {},
) {
  const terms = schedule(g.p, line);
  perform(g, [
    {
      kind: "product",
      line,
      value: { ...terms, base: Math.round(terms.base * price), ...change },
    },
  ]);
}

// Start with a book of customers instead of an empty company. Every policy is
// issued by the engine, so premiums, reserves and claims are the usual ones.
export function insure(
  g: Game,
  line: number,
  policies: number,
  { area = -1, site = -1, size = 60, segment = -1 } = {},
) {
  const x = g.products[line]!;
  let left = policies;
  for (const a of g.agents) {
    if (left <= 0) break;
    if (
      a.line !== line ||
      !a.owns[line] ||
      a.owner === 0 ||
      (area >= 0 && a.area !== area) ||
      (site >= 0 && a.site !== site) ||
      (segment >= 0 && a.segment !== segment)
    )
      continue;
    const terms = selectTerms(g.p, x, a);
    issue(
      g,
      {
        id: ++g.desk.serial,
        agent: a.id,
        day: g.day,
        count: size,
        premium: quote(g.p, terms, a),
        terms: structuredClone(terms),
        claims: 0,
        verified: false,
        reason: "",
        renewal: false,
        decision: "Pending",
      },
      Math.max(1, g.day + 1),
      false,
    );
    left -= size;
  }
}

// Emergencies take the default answer, exactly like muted ones in the game.
export function nextDay(g: Game) {
  tick(g);
  for (const card of g.cards.filter((c) => events.cards[c.type].emergency))
    act(g, {
      kind: "respond",
      id: card.id,
      choice: events.cards[card.type].default,
    });
}
export function runTo(g: Game, day: number) {
  while (g.day < day && !g.ending) nextDay(g);
  return g;
}
