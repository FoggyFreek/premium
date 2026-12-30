import { activityWindowDays, type Activity } from "../../engine/activity";
import { regionFactor } from "../../engine/formulas";
import { market, openInterview, ratio } from "../../engine/state";
import { availableQuestions } from "../../engine/interviews";
import {
  create,
  defaults,
  interviewDue,
  world,
  type Action,
  type Game,
  type Product,
} from "../../engine/model";
import { blank, monthOf, timeline } from "../../engine/analytics";
import { pricingStudy } from "../../engine/pricingResearch";
import { describeTrend, REGIONAL_PRICING } from "../../engine/risk";
import { initiative } from "../../engine/initiatives";
import { defaultPlan, weatherPlan, type Plan } from "../../engine/prevention";
import { schedule } from "../../engine/coverage";
import { initialProducts } from "../../engine/productLicences";
import { regionalAdvice } from "../../engine/analystAdvice";
import { weatherForecast } from "../../engine/weather";
import { disrupt } from "../../engine/systems";
import { ARCHITECTURE } from "../../engine/systemStatus";
import { Screen, type ScreenId } from "../screens";
import { scoreMoney } from "../format";
import { metrics, type MetricId } from "./metrics";
import {
  City,
  Line,
  company,
  hire,
  insure,
  perform,
  rule,
  runTo,
  sell,
  Team,
} from "./scenario";

// A step ends when the game reaches `done`, when the player uses `click`, or,
// for `days`, when enough time has passed. `solve` plays the step in tests and
// in the datasets, so every lesson is known to be winnable.
export type Step = {
  title: string;
  text: string;
  screen?: ScreenId;
  // In priority order, so the highlight can follow a menu into its controls.
  target?: string | string[];
  click?: string;
  // Let the player inspect the screen before confirming with Kit.
  visit?: boolean;
  // An inspection may require a particular report or filter on screen.
  requires?: string;
  checkValue?: (value: number) => boolean;
  // Live sliders update the game on every input. Check the final value on request.
  confirm?: boolean;
  accepts?: (g: Game, action: Action) => boolean;
  hint?: string;
  days?: number;
  activity?: Activity["kind"];
  done?: (g: Game) => boolean;
  solve?: (g: Game) => Action[];
};
export type Lesson = {
  id: string;
  title: string;
  goal: string;
  // Describe an existing issue separately from an optional trade-off.
  problem?: string;
  consideration?: string;
  consequence: string;
  consequenceArgs?: (g: Game) => string[];
  stats: MetricId[];
  steps: Step[];
  build: () => Game;
  // Compare the same company with and without the steps, over `days`.
  compare?: {
    metric: MetricId;
    days: number;
    daily?: boolean;
    without: string;
    with: string;
  };
  // Message kinds that may interrupt this lesson.
  messages?: string[];
};
export type Chapter = { title: string; lessons: Lesson[] };

const teamSize = (g: Game, team: keyof typeof Team) =>
  g.teams[Team[team]].count;
const change = (g: Game, line: number, value: object): Action => ({
  kind: "product",
  line,
  value: { ...structuredClone(g.products[line]!), ...value },
});
const launchBase = (g: Game, line: number) => schedule(g.p, line).base;
// These established motor insurers already automated routine processing.
// Both paths in each lesson start with the same projects and upkeep.
function automatedOffice(g: Game) {
  for (const id of ["stp", "tickets", "claimsapp", "portal"]) g.rd.done[id] = 1;
}
const openOffer = (g: Game) =>
  g.offers.findIndex((o) => o.state === "pending" && o.arrives <= g.day);
const keepOffer = (_g: Game, a: Action) =>
  a.kind !== "decline" && a.kind !== "accept";
const byScore = (g: Game) => [...g.queue].sort((a, b) => a.score - b.score);
// Use the same rule for a submitted draft and for a previously saved product.
function productCheck(
  line: number,
  matches: (product: Product) => boolean,
  hint: string,
) {
  return {
    hint,
    accepts: (_g: Game, a: Action) =>
      a.kind !== "product" ||
      (a.line === line && !!a.value && matches(a.value)),
    done: (g: Game) => {
      const product = g.products[line];
      return !!product && matches(product);
    },
  };
}
function premium(low: number, high: number, hint: string) {
  const inRange = (value: number) => value >= low && value <= high;
  return { ...productCheck(Line.Car, (p) => inRange(p.base), hint), inRange };
}
const launchPrice = premium(
  500,
  950,
  "Keep the car premium between €500 and €950 so we can see sales.",
);
function campaignCheck(
  key: string,
  audience: (plan: Plan) => boolean = () => true,
) {
  const match = (plan: Plan) => plan.key === key && audience(plan);
  return {
    // Leave time for the campaign to reach customers during the lesson.
    accepts: (g: Game, a: Action) =>
      a.kind !== "prevent" || (match(a.plan) && a.plan.start <= g.day + 28),
    hint: "Check the campaign and audience. Choose a start within four weeks.",
    done: (g: Game) => g.prevention.some((r) => !r.stopped && match(r)),
  };
}
// Fund every grant, as the planner does by default.
const campaign = (g: Game, key: string, plan: Partial<Plan> = {}): Action => ({
  kind: "prevent",
  plan: {
    ...defaultPlan(g, key),
    weeks: 12,
    cap: initiative[key].unit ? Number.MAX_SAFE_INTEGER : 0,
    ...plan,
  },
});
const study = (g: Game, focus = blank(Line.Bike)): Action => ({
  kind: "study",
  focus,
  metric: "frequency",
  from: 0,
  to: monthOf(g.day),
});
const campaignTarget = (key: string) => [
  `[data-campaign="${key}"] .primary`,
  `[data-campaign="${key}"] .pvOptionFoot button`,
  ".pvTabs button:nth-child(2)",
];
const productTarget = (line: number, selector: string) => [
  `.pickLine[open] [data-line="${line}"]`,
  `.productBar:not([data-line="${line}"]) summary`,
  ".productBar .viewSwitch button:first-child[aria-pressed=false]",
  ".tariffActions .sliderReset + .tariffSubmit",
  selector,
];
const hireTarget = (team: keyof typeof Team) => [
  `[data-team="${Team[team]}"] .count button:last-child`,
  ".workforceViews button:first-child",
];
const reviewFrame = '[data-review-measures~="bike-frame"]';
const frameReport = [
  `.report:has(${reviewFrame})`,
  ".analysts .paneTabs button:nth-child(2)",
];
const frameMeasure = '[data-measure="bike-frame"]';
const reviewRegional = `[data-review-measures~="${REGIONAL_PRICING}"]`;
const regionalReport = [
  `.report:has(${reviewRegional})`,
  ".analysts .paneTabs button:nth-child(2)",
];
const regionalMeasure = `[data-measure="${REGIONAL_PRICING}"]`;
const wait = (days: number, text: string, more: Partial<Step> = {}): Step => ({
  title: "Let time pass",
  text,
  days,
  ...more,
});

const portfolio = (
  days: number,
  activity: Activity["kind"],
  text: string,
): Step =>
  wait(days, text, {
    title: {
      new: "New policies",
      renewal: "Renewals",
      lapse: "Customers leaving",
      claim: "Claims",
    }[activity],
    screen: Screen.Country,
    activity,
    target: `.activityBreakdown [data-activity="${activity}"]`,
  });

// An e-bike theft wave in the first months, whichever trends this country has.
function theftWave(day: number) {
  const g = company(
    5,
    City.Aurel,
    {
      Underwriting: 2,
      Claims: 10,
      Fraud: 1,
      Analysts: 2,
      Service: 3,
      Compliance: 1,
    },
    { cash: 12e6 },
  );
  g.trends = [
    { ...describeTrend(0), start: 40, ramp: 60, factor: 3, announced: false },
  ];
  sell(g, Line.Bike);
  insure(g, Line.Bike, 20000);
  return runTo(g, day);
}
function stormBook(day: number, cash: number, handlers = 14) {
  const g = company(
    35,
    City.Saltmere,
    {
      Underwriting: 4,
      Claims: handlers,
      Fraud: 2,
      Analysts: 1,
      Service: 6,
      Compliance: 2,
    },
    { cash: 12e6 },
  );
  sell(g, Line.Buildings);
  insure(g, Line.Buildings, 44000, { area: City.Saltmere, size: 150 });
  runTo(g, day);
  g.cash = cash;
  return g;
}

export const chapters: Chapter[] = [
  {
    title: "Open your doors",
    lessons: [
      {
        id: "home",
        title: "Choose a home base",
        goal: "Open your first office.",
        consideration:
          "Compare the four capitals. A lower rent leaves more cash, while a stronger local talent pool gives new hires a better start.",
        consequence:
          "Your headquarters gives you access to 100% of potential customers in its province and 35% in each other province. You still need a product to make a sale.",
        stats: ["capital", "policies"],
        build: () => {
          const g = create(11, { ...defaults, years: 10 });
          g.interviews = null;
          return g;
        },
        steps: [
          {
            title: "Inspect a capital",
            text: "Select a gold capital on the map. I’ll show you what opening here would cost.",
            screen: Screen.Country,
            target: ".site.city i",
            click: ".site.city",
          },
          {
            title: "Open an office",
            text: "Check annual rent and hiring skill. Try another capital or choose Open office to commit.",
            screen: Screen.Country,
            target: [".office .primary", ".site.city i"],
            done: (g) => g.office >= 0,
            solve: () => [{ kind: "office", city: City.Aurel }],
          },
          wait(
            5,
            "You now reach 100% of potential customers in your home province and 35% elsewhere. Play five days and watch rent come out of your capital.",
            { target: ".speed" },
          ),
        ],
      },
      {
        id: "launch",
        title: "Launch a product",
        goal: "Launch car insurance and attract your first customers.",
        problem:
          "You’re paying rent and salaries, but you have no product to sell.",
        consideration:
          "Each product has its own market cycle. Look for a strong annual contribution after claims and direct costs. If rates look set to fall, test a lower premium too.",
        consequence:
          "Launching lets customers buy cover. Each new policy earns premium over time and puts you on the hook for claims.",
        stats: ["policies", "capital"],
        build: () => {
          const g = company(11, City.Aurel, {
            Underwriting: 1,
            Claims: 1,
            Service: 1,
          });
          g.productLicence = { limit: initialProducts, releases: [] };
          return g;
        },
        compare: {
          metric: "policies",
          days: 120,
          without: "Nothing on sale",
          with: "Car insurance on sale",
        },
        steps: [
          {
            title: "Check your product licence",
            text: "You can launch two products. For a third, keep 750 direct policies active for at least a year and reach 125% solvency.",
            screen: Screen.Products,
            target: ".licenceStatus",
            visit: true,
          },
          {
            title: "Read the launch research",
            text: "Open Launch research. Before we set a price, let’s see what competitors charge for car insurance.",
            screen: Screen.Products,
            target: ".productBar .viewSwitch button:nth-child(2)",
            click: ".productBar .viewSwitch button:nth-child(2)",
          },
          {
            title: "Read the car market",
            text: "Find Car. Market / yr is the price to compare with. Are collisions above the three-year average? Return to Pricing with Car selected.",
            screen: Screen.Products,
            target: [
              ".launchResearch tbody tr:first-child",
              ".productBar .viewSwitch button:first-child",
            ],
            click:
              ".productBar .viewSwitch button:first-child, .launchResearch .tariffTitle .primary",
          },
          {
            title: "Compare market cycles",
            text: "Car’s soft market leaves little after claims. Switch to Travel and compare annual contributions. Its hard market leaves more, but the dotted line suggests rates may fall.",
            screen: Screen.Products,
            target: productTarget(
              Line.Travel,
              ".marketCycle, .forecastToggle[aria-expanded=false]",
            ),
            requires: `.productBar[data-line="${Line.Travel}"] ~ div:not([hidden]) .marketCycle`,
            accepts: (_g, a) => a.kind !== "product",
            hint: "Select Travel in Pricing and check Market cycle without launching the product.",
            visit: true,
          },
          {
            title: "Check the starting premium",
            accepts: launchPrice.accepts,
            requires:
              '.productBar[data-line="0"] ~ div:not([hidden]) .tariffTerms input[type=range]',
            checkValue: launchPrice.inRange,
            hint: "Select Car in Pricing and keep the premium between €500 and €950.",
            text: "Travel contributes more at today’s rates. Switch back to Car for practice. Can you raise the base premium enough to turn its annual contribution positive? Watch demand.",
            screen: Screen.Products,
            target: productTarget(Line.Car, ".tariffTerms .sliderRow"),
            visit: true,
          },
          {
            title: "Launch car insurance",
            text: "Choose Launch product. Only then can customers buy this cover.",
            screen: Screen.Products,
            target: productTarget(Line.Car, ".tariffSubmit"),
            ...launchPrice,
            solve: (g) => [
              {
                kind: "product",
                line: Line.Car,
                value: schedule(g.p, Line.Car),
              },
            ],
          },
          portfolio(
            60,
            "new",
            "On Your policies, each green plus marks a sale. Watch which province brings in your first customers.",
          ),
        ],
      },
      {
        id: "price",
        title: "Cheap can be expensive",
        goal: "Set a car premium that better covers your costs.",
        problem:
          "You charge €484 a year for car insurance. Claims and expenses already exceed earned premiums.",
        consideration:
          "A higher premium can cost you customers. Keeping the old price means more sales can deepen the loss.",
        consequence:
          "Existing customers keep the old price until renewal. If you wait for a solvency warning to raise prices, three months may be too short to reverse the losses.",
        stats: ["profit", "policies", "solvency"],
        build: () => {
          const g = company(
            21,
            City.Aurel,
            {
              Underwriting: 2,
              Claims: 8,
              Fraud: 1,
              Analysts: 1,
              Service: 2,
              Compliance: 1,
            },
            { cash: 7e6 },
          );
          automatedOffice(g);
          sell(g, Line.Car, 0.65);
          insure(g, Line.Car, 9000);
          return runTo(g, 300);
        },
        compare: {
          metric: "profit",
          days: 450,
          daily: true,
          without: "Keep the low price",
          with: "Raise the price",
        },
        steps: [
          {
            title: "Raise the base price",
            text: "Raise the base premium from €484 to around €745 and save. Watch how the higher price affects demand.",
            screen: Screen.Products,
            target: productTarget(Line.Car, ".tariffTerms .sliderRow"),
            ...premium(
              700,
              800,
              "Use a car premium between €700 and €800 for this example.",
            ),
            solve: (g) => [
              change(g, Line.Car, { base: launchBase(g, Line.Car) }),
            ],
          },
          portfolio(
            activityWindowDays,
            "lapse",
            "Watch the pink minus signs on Your policies. I’ll pause after 31 days so you can compare departures with new sales.",
          ),
          portfolio(
            180 - activityWindowDays,
            "renewal",
            "Did more customers leave than join? Check Net policies. Now watch the blue arrows as customers renew at the higher price.",
          ),
        ],
      },
      {
        id: "cover",
        title: "Shape the cover",
        goal: "Set a deductible for home contents insurance.",
        consideration:
          "With no deductible, you pay even small covered losses. A higher deductible reduces payouts but makes the policy less attractive.",
        consequence:
          "Customers pay the first part of each covered loss. Existing policies switch at renewal, so the change takes time to show up in claims costs.",
        stats: ["claims", "policies"],
        build: () => {
          const g = company(
            22,
            City.Aurel,
            { Underwriting: 2, Claims: 7, Fraud: 1, Service: 2, Compliance: 1 },
            { cash: 6e6 },
          );
          sell(g, Line.Contents, 1, { excess: 0 });
          insure(g, Line.Contents, 14000);
          return runTo(g, 330);
        },
        compare: {
          metric: "claims",
          days: 365,
          without: "No deductible",
          with: "€250 deductible",
        },
        steps: [
          {
            title: "Compare claim sizes",
            requires: '.mainReport[data-report="sizes"][data-product="6"]',
            hint: "Open Claim size distribution for Home contents first.",
            text: "Open How do claims develop? Choose Claim size distribution. In the €101–250 row, check what share of claims falls at or below €250.",
            screen: Screen.DataRoom,
            target: [
              ".claimSizes tbody tr:nth-child(2)",
              '[data-preview="sizes"]',
              '[data-group="triangle"]',
              ".reportQuestion",
            ],
            visit: true,
          },
          {
            title: "Add a deductible",
            text: "Select Home contents. Try a deductible around €250 and save. You’d pay nothing on a €150 loss.",
            screen: Screen.Products,
            target: productTarget(
              Line.Contents,
              ".tariffTerms .sliderRow:last-child",
            ),
            ...productCheck(
              Line.Contents,
              (p) => p.excess >= 200 && p.excess <= 350,
              "Choose a home contents deductible between €200 and €350.",
            ),
            solve: (g) => [change(g, Line.Contents, { excess: 250 })],
          },
          portfolio(
            150,
            "renewal",
            "Follow the blue arrows. Each renewal puts another customer on the new deductible. Watch how many leave instead.",
          ),
        ],
      },
      {
        id: "partner",
        title: "Weigh a partner offer",
        goal: "Assess and buy a partner’s portfolio.",
        consideration:
          "The offer brings in many policies at once. Will the premiums cover the purchase price, commission and expected claims?",
        consequence:
          "The purchase adds policies immediately. The partner earns commission and you pay covered claims, even when the partner handles them.",
        stats: ["policies", "capital"],
        messages: ["offer"],
        build: () => {
          const g = company(
            5,
            City.Aurel,
            {
              Underwriting: 2,
              Claims: 5,
              Fraud: 1,
              Analysts: 1,
              Service: 2,
              Compliance: 1,
            },
            { cash: 6e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 4000);
          while (
            !g.offers.some((o) => o.state === "pending" && o.arrives <= g.day)
          )
            runTo(g, g.day + 1);
          return g;
        },
        compare: {
          metric: "policies",
          days: 180,
          without: "Ignore the offer",
          with: "Sign the partner",
        },
        steps: [
          {
            title: "Analyse the book",
            text: "Open the offer and choose Analyse. Check the estimated claims before committing your capital.",
            screen: Screen.Partners,
            target: [".offerDetails .actions .secondary", ".partnerOffer"],
            accepts: keepOffer,
            done: (g) => g.offers.some((o) => o.analysis > 0 || !!o.estimate),
            solve: (g) => [{ kind: "analyse", id: openOffer(g) }],
          },
          wait(
            30,
            "Run the clock until the analyst reports. We need to know how much premium will be left after claims and commission.",
            {
              screen: Screen.Partners,
              accepts: keepOffer,
              done: (g) => g.offers.some((o) => !!o.estimate),
            },
          ),
          {
            title: "Negotiate or sign",
            text: "Choose Negotiate purchase. Compare the price with the estimate, then buy the portfolio.",
            screen: Screen.Partners,
            target: [
              ".partnerDeal .primary",
              ".offerDetails .actions .primary",
              ".partnerOffer",
            ],
            accepts: (g, a) =>
              a.kind !== "decline" &&
              (a.kind !== "accept" || !!g.offers[a.id]?.estimate),
            done: (g) =>
              g.offers.some((o) => o.state === "signed" && !!o.estimate),
            solve: (g) => [{ kind: "accept", id: openOffer(g) }],
          },
          portfolio(
            60,
            "new",
            "The purchase is in your policy count already. Watch for new sales as the partner starts earning commission.",
          ),
        ],
      },
    ],
  },
  {
    title: "Run the shop",
    lessons: [
      {
        id: "underwriters",
        title: "Nobody checks applications",
        goal: "Check flagged applications before they expire.",
        problem:
          "Three applications are waiting. You have no underwriters and only seven days to decide on each file.",
        consideration:
          "Extra staff cost money every day. Compare their weekly capacity with incoming applications.",
        consequence:
          "Underwriters check the oldest applications first. The lost applications count shows how many still expired during this lesson.",
        stats: ["lost", "policies"],
        build: () => {
          const g = company(
            12,
            City.Brennick,
            { Claims: 5, Fraud: 2, Analysts: 1, Service: 3, Compliance: 1 },
            { cash: 8e6 },
          );
          sell(g, Line.Car);
          sell(g, Line.Contents);
          insure(g, Line.Car, 7000);
          insure(g, Line.Contents, 5000);
          return runTo(g, 20);
        },
        compare: {
          metric: "lost",
          days: 180,
          without: "No underwriters",
          with: "Three underwriters",
        },
        steps: [
          {
            title: "Look at the desk",
            text: "Open Underwriting. These applications wait for a decision.",
            screen: Screen.Underwriting,
            target: [".application .briefHeader", ".briefHeader"],
            visit: true,
          },
          {
            title: "Staff Underwriting",
            text: "Use + to bring Underwriting to at least three people. That covers roughly 120 risky applications a week.",
            screen: Screen.Workforce,
            target: hireTarget("Underwriting"),
            done: (g) => teamSize(g, "Underwriting") >= 3,
            solve: () => hire({ Underwriting: 3 }),
          },
          wait(
            90,
            "Watch applications lost. Underwriters check the oldest files first, before their seven days run out.",
          ),
        ],
      },
      {
        id: "acceptance",
        title: "Choose who you insure",
        goal: "Set acceptance rules and decide on a flagged application.",
        consideration:
          "Confirmed fraud and a run of bad luck can both look risky. Which files deserve a personal review?",
        consequence:
          "The fraud rule blocks matching applications. Repeat claims go to your desk, where you can accept, add a condition or decline.",
        stats: ["claims", "policies"],
        build: () => {
          const g = company(
            23,
            City.Aurel,
            { Underwriting: 2, Claims: 5, Fraud: 1, Service: 2, Compliance: 1 },
            { cash: 6e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 6000);
          return runTo(g, 40);
        },
        steps: [
          {
            title: "Decline confirmed fraud",
            text: "Choose Decline for Confirmed fraud. This blocks applications where fraud is already on record.",
            screen: Screen.Underwriting,
            target:
              '.uwChoices label:has(input[name="fraudRecord"][value="2"])',
            done: (g) => g.rules.fraudRecord === 2,
            solve: () => [rule("fraudRecord", 2)],
          },
          {
            title: "Review repeat claims",
            text: "Choose Review for Repeat claims. A bad year could be bad luck, so we’ll read the file first.",
            screen: Screen.Underwriting,
            target: '.uwChoices label:has(input[name="repeated"][value="1"])',
            done: (g) => g.rules.repeated === 1,
            solve: () => [rule("repeated", 1)],
          },
          wait(21, "Wait for an application to review.", {
            screen: Screen.Underwriting,
            done: (g) =>
              g.desk.pending.some((q) => q.reason.includes("Repeat claims")),
          }),
          {
            title: "Decide on one application",
            text: "Read the repeat claims file. Accept if the risk looks fair, add a condition to reduce it or decline the application.",
            screen: Screen.Underwriting,
            target: ".application .actions",
            done: (g) =>
              g.desk.recent.some(
                (q) =>
                  q.reason.includes("Repeat claims") &&
                  q.decision !== "Pending" &&
                  q.decision !== "Expired",
              ),
            solve: (g) => [
              {
                kind: "decide",
                id: g.desk.pending.find((q) =>
                  q.reason.includes("Repeat claims"),
                )!.id,
                accept: true,
                condition: true,
              },
            ],
          },
        ],
      },
      {
        id: "handlers",
        title: "Claims pile up",
        goal: "Clear the claims backlog.",
        problem:
          "121 claims are waiting and you have no claims handlers. Overdue files are already costing you trust.",
        consideration:
          "A larger team costs more in wages. Each claim still open after seven days costs money every day.",
        consequence:
          "Handlers work through the oldest claims first. Complaints can still rise while people wait, even as the queue shrinks.",
        stats: ["queue", "reputation", "complaints"],
        build: () => {
          const g = company(
            7,
            City.Aurel,
            {
              Underwriting: 2,
              Fraud: 1,
              Analysts: 1,
              Service: 2,
              Compliance: 1,
            },
            { cash: 8e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 12000);
          return runTo(g, 25);
        },
        compare: {
          metric: "reputation",
          days: 180,
          without: "No claims handlers",
          with: "Five claims handlers",
        },
        steps: [
          {
            title: "Open the claims queue",
            text: "Look at how long the oldest claims have waited.",
            screen: Screen.Claims,
            target: [
              ".claimsDesk tbody tr:first-child",
              '[data-guide="claims"]',
            ],
            visit: true,
          },
          {
            title: "Staff the claims desk",
            text: "Use + to bring Claims to at least five handlers. When you resume, you pay a week’s salary for each extra handler.",
            screen: Screen.Workforce,
            target: hireTarget("Claims"),
            done: (g) => teamSize(g, "Claims") >= 5,
            solve: () => hire({ Claims: 5 }),
          },
          wait(
            60,
            "Watch the open claim count. New hires start at 75% output, so the queue takes time to shrink.",
            {
              screen: Screen.Claims,
            },
          ),
        ],
      },
      {
        id: "triage",
        title: "Pay or investigate",
        goal: "Decide which claim to investigate and which to pay.",
        consideration:
          "A high score signals possible fraud. Each investigation costs money and can upset an honest customer.",
        consequence:
          "Paying closes a file quickly. Investigating gives you a chance to catch fraud, but delays payment. The team handles the remaining queue.",
        stats: ["queue", "reputation"],
        build: () => {
          const g = company(
            24,
            City.Aurel,
            { Underwriting: 2, Fraud: 2, Service: 2, Compliance: 1 },
            { cash: 6e6 },
          );
          sell(g, Line.Contents);
          insure(g, Line.Contents, 8000);
          return runTo(g, 16);
        },
        steps: [
          {
            title: "Investigate the riskiest claim",
            text: "Find the highest risk score, resume at 1× and choose Investigate.",
            screen: Screen.Claims,
            target: ".claimsDesk [data-choice=Investigate]",
            accepts: (g, a) =>
              a.kind !== "claim" ||
              (a.choice === "Investigate" && a.id === byScore(g).at(-1)?.id),
            // Fraud has already investigated two claims before this lesson.
            done: (g) =>
              g.recent.some(
                (q) =>
                  !q.investigated &&
                  (q.status === "Fraud caught" ||
                    q.status === "Cleared & paid") &&
                  g.queue.every((waiting) => waiting.score <= q.score),
              ),
            solve: (g) => [
              {
                kind: "claim",
                id: byScore(g).at(-1)!.id,
                choice: "Investigate",
              },
            ],
          },
          {
            title: "Pay a low-risk claim",
            text: "Resume at 1× and choose Pay for a claim with a risk score below 40.",
            screen: Screen.Claims,
            target: ".claimsDesk [data-choice=Pay]",
            accepts: (g, a) =>
              a.kind !== "claim" ||
              (a.choice === "Pay" &&
                g.queue.some((q) => q.id === a.id && q.score < 40)),
            done: (g) =>
              g.recent.some((q) => q.score < 40 && q.status === "Paid"),
            solve: (g) => [
              { kind: "claim", id: byScore(g)[0].id, choice: "Pay" },
            ],
          },
          {
            title: "Let staff do the rest",
            text: "Bring Claims to at least four handlers.",
            screen: Screen.Workforce,
            target: hireTarget("Claims"),
            done: (g) => teamSize(g, "Claims") >= 4,
            solve: () => hire({ Claims: 4 }),
          },
          wait(30, "Low scores are paid. High scores go to Fraud."),
        ],
      },
      {
        id: "interview",
        title: "Interview a customer",
        goal: "Decide whether to grant a disputed claim.",
        problem:
          "The customer’s account leaves questions about a large claim. You have limited time to question them.",
        consideration:
          "Which part of the story can you verify against the records?",
        consequence:
          "Granting pays the claim. A refusal can be reviewed, and rejecting a valid claim can lead to a fine and lost trust.",
        stats: ["reputation", "capital"],
        build: () => {
          const g = create(25, { ...defaults, years: 10, cash: 6e6 });
          perform(g, [
            { kind: "office", city: City.Aurel },
            ...hire({
              Underwriting: 2,
              Claims: 5,
              Fraud: 2,
              Service: 2,
              Compliance: 1,
            }),
          ]);
          sell(g, Line.Contents);
          insure(g, Line.Contents, 9000);
          while (!interviewDue(g) && g.day < 300) runTo(g, g.day + 1);
          return g;
        },
        steps: [
          {
            title: "Open the file",
            text: "Select the claim pin. Check the bill against the customer’s story before you grant or reject the claim.",
            screen: Screen.Country,
            target: ".claimPin",
            click: ".claimPin",
          },
          {
            title: "Decide",
            target: ".claimPin",
            text: "Ask about the timeline and compare it with the bill. Grant the claim or cite conflicting evidence when you reject it.",
            screen: Screen.Country,
            done: (g) => !interviewDue(g),
            solve: (g) => {
              const c = openInterview(g)!;
              const first = availableQuestions(c)[0];
              return [
                ...(first
                  ? [
                      {
                        kind: "askClaim",
                        id: c.claim.id,
                        question: first.id,
                      } as Action,
                    ]
                  : []),
                { kind: "decideClaim", id: c.claim.id, verdict: "grant" },
              ];
            },
          },
        ],
      },
      {
        id: "service",
        title: "Nobody answers the phone",
        goal: "Staff the service desk before customers renew.",
        problem:
          "You have over 30,000 policies and nobody answering calls. Customers are already complaining.",
        consideration:
          "Allow roughly one service employee for every 8,000 policies, with some room for sick leave.",
        consequence:
          "Answering calls helps prevent new service complaints and protects your reputation. Last year’s complaints gradually count less.",
        stats: ["complaints", "policies", "reputation"],
        build: () => {
          const g = company(
            15,
            City.Brennick,
            {
              Underwriting: 4,
              Claims: 11,
              Fraud: 3,
              Analysts: 1,
              Compliance: 2,
            },
            { cash: 12e6 },
          );
          sell(g, Line.Car);
          sell(g, Line.Contents);
          insure(g, Line.Car, 16000);
          insure(g, Line.Contents, 14000);
          return runTo(g, 250);
        },
        compare: {
          metric: "complaints",
          days: 150,
          daily: true,
          without: "No customer service",
          with: "Five service employees",
        },
        steps: [
          {
            title: "See where complaints come from",
            text: "Open Compliance under Underwriting.",
            screen: Screen.Underwriting,
            target: ".underwriting .viewSwitch button:last-child",
            click: ".underwriting .viewSwitch button:last-child",
          },
          {
            title: "Check the complaints",
            text: "Look at service complaints. Faster claim payments alone won’t help people who cannot get through.",
            screen: Screen.Underwriting,
            target: [
              ".uwSources",
              ".underwriting .viewSwitch button:last-child",
            ],
            visit: true,
          },
          {
            title: "Staff Customer service",
            text: "Aim for at least five people in Customer service so someone can cover sick leave.",
            screen: Screen.Workforce,
            target: hireTarget("Service"),
            done: (g) => teamSize(g, "Service") >= 5,
            solve: () => hire({ Service: 5 }),
          },
          portfolio(
            150,
            "renewal",
            "Hover over or tap a province’s bar to compare car and home contents insurance. Choose a product to track renewals and departures as your new team answers calls.",
          ),
        ],
      },
      {
        id: "team",
        title: "Keep your team healthy",
        goal: "Rebuild the team’s skills and reduce pressure on Claims.",
        problem:
          "Your team has lost skills and has no training budget or HR support.",
        consideration:
          "Hiring spreads the work. Training helps existing staff, while HR helps new employees get up to speed.",
        consequence:
          "Extra handlers share the claims workload immediately. Training and HR support take longer to show up in average skill.",
        stats: ["skill", "workload"],
        build: () => {
          const g = company(
            26,
            City.Highfold,
            {
              Underwriting: 1,
              Claims: 5,
              Fraud: 1,
              Analysts: 1,
              Service: 1,
              Compliance: 1,
            },
            { cash: 8e6 },
          );
          perform(g, [rule("training", 0)]);
          sell(g, Line.Car);
          insure(g, Line.Car, 14000);
          return runTo(g, 110);
        },
        compare: {
          metric: "skill",
          days: 365,
          without: "No training or HR",
          with: "Training and HR",
        },
        steps: [
          {
            title: "Share the workload",
            text: "Bring Claims to at least eight handlers.",
            screen: Screen.Workforce,
            target: hireTarget("Claims"),
            done: (g) => teamSize(g, "Claims") >= 8,
            solve: (g) => hire({ Claims: 8 - teamSize(g, "Claims") }),
          },
          {
            title: "Hire HR",
            text: "One HR employee supports up to 10 people.",
            screen: Screen.Workforce,
            target: hireTarget("HR"),
            done: (g) => teamSize(g, "HR") >= 1,
            solve: () => hire({ HR: 1 }),
          },
          {
            title: "Set a training budget",
            text: "Open Professional development. Try around €12,000 per employee per year and check the skill forecast.",
            screen: Screen.Workforce,
            target: [".page .sliderRow", ".workforceViews button:last-child"],
            confirm: true,
            hint: "Raise annual training to at least €10,000 per employee.",
            done: (g) => g.rules.training >= 10000,
            solve: () => [rule("training", 12000)],
          },
          wait(
            120,
            "Watch skill alongside workload. Training slows skill loss, but a team doing overtime still needs help.",
          ),
        ],
      },
      {
        id: "legal",
        title: "Bring lawyers in-house",
        goal: "Split liability cases between employees and outside lawyers.",
        consideration:
          "You pay an outside fee for every case. Would a jurist’s annual salary cost less for this many policies?",
        consequence:
          "Hybrid handling gives your jurist the work they can take. Outside lawyers take the rest, so you pay both salary and fees for overflow.",
        stats: ["profit", "queue"],
        build: () => {
          const g = company(
            27,
            City.Aurel,
            {
              Underwriting: 4,
              Claims: 6,
              Fraud: 2,
              Analysts: 1,
              Service: 4,
              Compliance: 2,
            },
            { cash: 10e6 },
          );
          sell(g, Line.Liability, 1.115);
          insure(g, Line.Liability, 54000);
          return runTo(g, 110);
        },
        compare: {
          metric: "profit",
          days: 365,
          without: "Outside law firm",
          with: "Own jurists",
        },
        steps: [
          {
            title: "Hire a jurist",
            text: "Use + next to Jurists.",
            screen: Screen.Workforce,
            target: hireTarget("Jurists"),
            done: (g) => teamSize(g, "Jurists") >= 1,
            solve: () => hire({ Jurists: 1 }),
          },
          {
            title: "Switch to Hybrid",
            text: "Open Legal handling and choose Hybrid. Outside lawyers take cases your own jurist cannot handle.",
            screen: Screen.Workforce,
            target: [
              ".page .actions .viewSwitch button:nth-child(2)",
              '[data-guide="legal"]',
            ],
            accepts: (_, a) =>
              a.kind !== "rule" || a.key !== "legal" || a.value === 1,
            done: (g) => g.rules.legal === 1,
            solve: () => [rule("legal", 1)],
          },
          wait(120, "Compare legal costs in the financial statement."),
        ],
      },
    ],
  },
  {
    title: "Guard your name",
    lessons: [
      {
        id: "reputation",
        title: "Win back trust",
        goal: "Win back customers’ trust.",
        problem:
          "188 claims are waiting. Your reputation has fallen to zero and potential customers are staying away.",
        consideration:
          "If you advertise before clearing the queue, late payments can undo the goodwill you buy.",
        consequence:
          "Clearing overdue claims removes a daily drag on reputation. Community sponsorship can then help trust recover.",
        stats: ["reputation", "queue", "policies"],
        build: () => {
          const g = company(
            7,
            City.Aurel,
            {
              Underwriting: 2,
              Claims: 2,
              Fraud: 1,
              Analysts: 1,
              Service: 2,
              Compliance: 1,
            },
            { cash: 10e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 12000);
          return runTo(g, 120);
        },
        compare: {
          metric: "reputation",
          days: 365,
          without: "Carry on",
          with: "Fix service, then sponsor",
        },
        steps: [
          {
            title: "Clear the backlog",
            text: "Bring Claims to at least twelve handlers.",
            screen: Screen.Workforce,
            target: hireTarget("Claims"),
            done: (g) => teamSize(g, "Claims") >= 12,
            solve: (g) => hire({ Claims: 12 - teamSize(g, "Claims") }),
          },
          wait(
            75,
            "Late claims stop hurting your name once the queue is short.",
            {
              screen: Screen.Claims,
              done: (g) => g.queue.length < 40,
            },
          ),
          {
            title: "Sponsor the community",
            text: "Start Supporting Local Communities in the campaign catalogue.",
            screen: Screen.Campaigns,
            target: campaignTarget("local"),
            ...campaignCheck("local"),
            solve: (g) => [campaign(g, "local")],
          },
          portfolio(
            90,
            "new",
            "Watch for green plus signs as trust recovers. Select a province’s bar to see where customers are buying again.",
          ),
        ],
      },
      {
        id: "conduct",
        title: "Profit from bad conduct",
        goal: "End illegal practices and protect your licence.",
        problem:
          "Your company rejects valid claims and misleads customers. Complaints have piled up.",
        consequence:
          "Stopping the practices prevents new violations. Earlier complaints remain on record, so past conduct can still trigger action by the regulator.",
        stats: ["reputation", "complaints", "profit"],
        build: () => {
          const g = company(
            36489,
            City.Brennick,
            { Underwriting: 3, Claims: 6, Fraud: 2, Analysts: 1, Service: 3 },
            { cash: 9e6, years: 3 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 14000);
          perform(g, [rule("deny", 1), rule("mislead", 1), rule("hide", 1)]);
          // Leave time to act on word of mouth before the first warning.
          return runTo(g, 45);
        },
        compare: {
          metric: "reputation",
          days: 480,
          without: "Keep the tricks",
          with: "Clean up",
        },
        steps: [
          {
            title: "Stop the illegal practices",
            text: "Open Compliance and switch off every practice.",
            screen: Screen.Underwriting,
            target: [
              ".uwActive .ruleRow:has(input:checked)",
              ".uwActive",
              ".underwriting .viewSwitch button:last-child",
            ],
            done: (g) =>
              [...world.illegal, ...world.traits].every(
                ([key]) => !g.rules[key],
              ),
            solve: (g) =>
              [...world.illegal, ...world.traits]
                .filter(([key]) => g.rules[key])
                .map(([key]) => rule(key, 0)),
          },
          {
            title: "Hire Compliance",
            text: "Aim for at least two Compliance employees to check sales and reduce audit risk.",
            screen: Screen.Workforce,
            target: hireTarget("Compliance"),
            done: (g) => teamSize(g, "Compliance") >= 2,
            solve: () => hire({ Compliance: 2 }),
          },
          wait(180, "Your ethics score recovers month by month."),
        ],
      },
      {
        id: "events",
        title: "Answer the outside world",
        goal: "Respond to a local request and an emergency.",
        consideration:
          "Helping costs cash. Ignoring a request can hurt trust. How much can you afford to spend on each response?",
        consequence:
          "Your choices affect both cash and trust. An emergency carries three times the weight of an ordinary request.",
        stats: ["reputation", "capital"],
        messages: [
          "emergency",
          "storm",
          "flood",
          "fire",
          "theft",
          "pileup",
          "spree",
          "epidemic",
        ],
        build: () => {
          const g = company(
            10,
            City.Brennick,
            { Underwriting: 1, Claims: 3, Service: 1 },
            { cash: 6e6 },
          );
          sell(g, Line.Contents);
          // Concentrate the book in Elmby so the wildfire hits on day 235.
          insure(g, Line.Contents, 3000, { site: 27, size: 600 });
          return runTo(g, 230);
        },
        steps: [
          {
            title: "Answer a request",
            text: "Open the request below. Compare the cost of helping with the reputation you risk by ignoring it, then choose a response.",
            screen: Screen.Country,
            target: [
              ".routineRequest .responseOptions",
              ".routineRequest > button",
            ],
            done: (g) => !g.cards.some((c) => c.type < 9),
            solve: (g) =>
              g.cards.map((c) => ({ kind: "respond", id: c.id, choice: 0 })),
          },
          wait(5, "Keep playing until the newspaper brings an emergency.", {
            screen: Screen.Country,
            done: (g) => g.cards.some((c) => c.type === 9),
          }),
          {
            title: "Respond to the emergency",
            text: "Check the cost of each response. Help now to protect trust, or save cash and risk a bigger drop in reputation.",
            screen: Screen.Country,
            done: (g) => !g.cards.some((c) => c.type === 9),
            solve: (g) =>
              g.cards
                .filter((c) => c.type === 9)
                .map((c) => ({ kind: "respond", id: c.id, choice: 0 })),
          },
        ],
      },
    ],
  },
  {
    title: "Find the risk",
    lessons: [
      {
        id: "measure",
        title: "Trace a theft wave",
        goal: "Find the cause of the rise in bike claims and change the policy.",
        problem:
          "Bike claims cost more than the premium calculation allowed for. The cause is still unclear.",
        consideration:
          "Are there more claims, or has each claim become more expensive? Those questions call for different studies.",
        consequence:
          "The study unlocks a theft precaution. Adding it to the policy affects new customers first and existing customers at renewal.",
        stats: ["claims", "profit"],
        build: () => theftWave(280),
        compare: {
          metric: "profit",
          days: 330,
          without: "Pay and hope",
          with: "Study and add measures",
        },
        steps: [
          {
            title: "Find the alert",
            requires: '.mainReport[data-product="2"]',
            hint: "Select only Bike / e-bike in the Product filter.",
            text: "Open the Product filter and choose Bike / e-bike. Check whether claims occur more often or cost more per claim.",
            screen: Screen.DataRoom,
            target: [
              ".roomPicker:first-child .pickerOptions label:nth-of-type(3)",
              ".roomPicker:first-child .pickerValue",
            ],
            visit: true,
          },
          {
            title: "Order a study",
            text: "Order a frequency study for Bike / e-bike. A high frequency means more thefts, even if each bike costs the same.",
            screen: Screen.DataRoom,
            target: [
              '.deskAction[data-study="frequency"]',
              ".analysts .paneTabs button:first-child",
            ],
            accepts: (_, a) =>
              a.kind !== "study" ||
              (a.focus.line === Line.Bike && a.metric === "frequency"),
            hint: "Select Bike / e-bike and study frequency.",
            done: (g) =>
              g.studies.some(
                (s) => s.focus.line === Line.Bike && s.metric === "frequency",
              ),
            solve: (g) => [study(g)],
          },
          wait(45, "Your analysts need a few weeks.", {
            screen: Screen.DataRoom,
            done: (g) => g.unlocked.includes("bike-frame"),
          }),
          {
            title: "Read the analyst’s report",
            text: "Open Studies. Compare claim frequency with the forecast and check what share of extra claims came from theft. Select Review measures.",
            screen: Screen.DataRoom,
            target: frameReport,
            click: reviewFrame,
            accepts: (_, a) => a.kind !== "product",
            hint: "Select Review measures in the bike study first.",
          },
          {
            title: "Inspect the requirement",
            text: "Expand Register frame numbers. Check how it helps trace stolen bikes and compare the estimated annual savings with the cost.",
            screen: Screen.DataRoom,
            target: [
              `${frameMeasure}:has(.measureDetails)`,
              `${frameMeasure} .measureName`,
              ...frameReport,
            ],
            visit: true,
            requires: `${frameMeasure} .measureDetails`,
            accepts: (_, a) => a.kind !== "product",
            hint: "Open Register frame numbers and confirm with Kit before adding it.",
          },
          {
            title: "Add the new measure",
            text: "Select Bike / e-bike in Products. Enable Register frame numbers under Risk measures and save. Further research can also let you exclude fatbikes or expensive e-cargo bikes.",
            screen: Screen.Products,
            target: productTarget(
              Line.Bike,
              '[data-guide="measures"] .ruleRow',
            ),
            ...productCheck(
              Line.Bike,
              (p) => !!p.frame || !!p.measures?.includes("bike-frame"),
              "Turn on Register frame numbers for Bike / e-bike before saving.",
            ),
            solve: (g) => [
              change(g, Line.Bike, {
                frame: true,
                measures: g.unlocked.filter((id) => id.startsWith("bike-")),
              }),
            ],
          },
          portfolio(
            150,
            "renewal",
            "Watch renewals as the theft precaution takes effect. Older policies keep their original terms until renewal.",
          ),
        ],
      },
      {
        id: "prevention",
        title: "Prevent the claims",
        goal: "Protect bikes that are already insured.",
        problem:
          "Bike thefts are rising now. Existing customers still have their old policy terms.",
        consideration:
          "Will the thefts you prevent save enough to cover the cost of the campaign?",
        consequence:
          "A subsidy helps customers buy a second lock. Reminders encourage them to use it. Both can reduce thefts before renewal.",
        stats: ["claims", "profit"],
        build: () => theftWave(200),
        compare: {
          metric: "claims",
          days: 240,
          without: "No campaign",
          with: "Lock campaigns",
        },
        steps: [
          {
            title: "Launch a lock campaign",
            text: "Open Catalogue, find Double Lock Cashback and choose Plan campaign. Review the cost and launch.",
            screen: Screen.Campaigns,
            target: campaignTarget("double"),
            ...campaignCheck("double"),
            solve: (g) => [campaign(g, "double", { budget: 2 })],
          },
          {
            title: "Add a reminder campaign",
            text: "Open Catalogue again and launch Lock It or Lose It. A reminder helps people use their locks.",
            screen: Screen.Campaigns,
            target: campaignTarget("lose"),
            ...campaignCheck("lose"),
            solve: (g) => [campaign(g, "lose", { budget: 2 })],
          },
          wait(120, "Compare predicted and measured savings under Campaigns.", {
            screen: Screen.Campaigns,
          }),
        ],
      },
      {
        id: "weather",
        title: "Act on a storm warning",
        goal: "Warn Saltmere households before the storm arrives.",
        problem:
          "Storm Piet is three days away. More than 44,000 homes you insure are in its path.",
        consideration:
          "A warning costs money now. Waiting gives households less time to protect their homes.",
        consequence:
          "An early alert gives residents time to limit damage. Your company still pays the covered losses that remain.",
        stats: ["claims", "solvency"],
        build: () => stormBook(395, 20e6),
        steps: [
          {
            title: "Send a storm alert",
            text: "Open Weather, check the storm warning for Saltmere, review the campaign and schedule the alert.",
            screen: Screen.Country,
            target: [".wx-action", ".wx-title", ".wx-button"],
            ...campaignCheck("stormAlert", (p) => p.area === City.Saltmere),
            solve: (g) => {
              const watch = weatherForecast(g).find((w) => w.kind === "storm")!;
              return [
                {
                  kind: "prevent",
                  plan: weatherPlan(g, watch, City.Saltmere, true, 2),
                },
              ];
            },
          },
          wait(
            30,
            "Watch claims cost as the storm passes. A warning can limit damage, but you still pay for losses that occur.",
          ),
        ],
      },
      {
        id: "regions",
        title: "Price local risks",
        goal: "Adjust a contents premium for local theft risk.",
        consideration:
          "Burglary rates vary by province. A national price increase could drive away customers in places with little theft.",
        consequence:
          "The regional change affects new quotes in that province and takes effect for existing customers at renewal. Other provinces keep their rates.",
        stats: ["profit", "claims"],
        build: () => {
          const g = company(
            50,
            City.Aurel,
            {
              Underwriting: 3,
              Claims: 8,
              Fraud: 2,
              Analysts: 2,
              Service: 3,
              Compliance: 1,
            },
            { cash: 9e6 },
          );
          sell(g, Line.Contents, 0.88);
          // Enough customers in the expensive province for its price to matter.
          insure(g, Line.Contents, 14000, { area: City.Aurel });
          insure(g, Line.Contents, 8000, { area: City.Brennick });
          return runTo(g, 340);
        },
        compare: {
          metric: "profit",
          days: 320,
          without: "One national price",
          with: "Regional prices",
        },
        steps: [
          {
            title: "Compare provinces",
            requires: '.mainReport[data-product="6"][data-split="province"]',
            hint: "Select only Home contents and choose Province under Split by.",
            text: "In the Data room, split home contents by province.",
            screen: Screen.DataRoom,
            target: [
              ".roomPicker:first-child .pickerOptions label:nth-of-type(7)",
              ".roomPicker:first-child .pickerValue",
            ],
            visit: true,
          },
          {
            title: "Unlock regional prices",
            text: "In Scan, choose Compare provinces. A confirmed difference unlocks regional prices for all products.",
            screen: Screen.DataRoom,
            target: [
              '[data-study="provinces"]',
              ".analysts .paneTabs button:first-child",
            ],
            accepts: (_, a) =>
              a.kind !== "study" ||
              (a.focus.line === Line.Contents && !!a.focus.multi?.province),
            done: (g) =>
              g.studies.some(
                (s) =>
                  s.focus.line === Line.Contents && !!s.focus.multi?.province,
              ),
            solve: (g) => [
              pricingStudy(timeline(g).slice(-12), blank(Line.Contents))!,
            ],
          },
          wait(45, "Your analysts need a few weeks.", {
            screen: Screen.DataRoom,
            done: (g) => g.unlocked.includes(REGIONAL_PRICING),
          }),
          {
            title: "Read the analyst’s report",
            text: "Open Studies. Check which province had more claims per policy and by how much. Select Review measures.",
            screen: Screen.DataRoom,
            target: regionalReport,
            click: reviewRegional,
            accepts: (_, a) => a.kind !== "product" && a.kind !== "region",
            hint: "Select Review measures in the provincial study first.",
          },
          {
            title: "Inspect regional prices",
            text: "Expand Regional prices. Check the adjustment limits and when customers start paying the new rate.",
            screen: Screen.DataRoom,
            target: [
              `${regionalMeasure}:has(.measureDetails)`,
              `${regionalMeasure} .measureName`,
              ...regionalReport,
            ],
            visit: true,
            requires: `${regionalMeasure} .measureDetails`,
            accepts: (_, a) => a.kind !== "product" && a.kind !== "region",
            hint: "Expand Regional prices and confirm with Kit before changing the premium.",
          },
          {
            title: "Adjust a regional price",
            text: "Select Home contents. Raise Aurel District by about 20% in Regional prices and save. Leave other provinces unchanged.",
            screen: Screen.Products,
            target: productTarget(
              Line.Contents,
              ".regionalPrices .localPrice:first-child",
            ),
            ...productCheck(
              Line.Contents,
              (p) =>
                world.cities.every((_, i) => {
                  const value = regionFactor(p, i);
                  return (
                    (i === City.Aurel
                      ? value >= 1.1 && value <= 1.3
                      : value === 1) &&
                    regionFactor(p, i, "city") === value &&
                    regionFactor(p, i, "towns") === value
                  );
                }),
              "Raise the whole Aurel District by 10–30%. Leave all other regions at 0%.",
            ),
            solve: (g) => {
              const advice = regionalAdvice(g);
              return [
                change(g, Line.Contents, {
                  regions: world.cities.map((_, i) =>
                    i === advice[0]?.area ? advice[0].target : 1,
                  ),
                }),
              ];
            },
          },
          portfolio(
            180,
            "lapse",
            "Select the bar for the province where you raised prices. Compare departures and new sales with another province.",
          ),
        ],
      },
      {
        id: "inflation",
        title: "Prices that stood still",
        goal: "Update the car premium before January renewals.",
        problem:
          "Repair bills and wages have risen for four years. Your car premium is still €708.",
        consideration:
          "Compare today’s market price with the cost of settling claims at today’s prices.",
        consequence:
          "Renewals bring the higher price to existing policies. More premium per policy can cover rising costs, even if some customers leave.",
        stats: ["profit", "solvency"],
        build: () => {
          const g = company(
            3,
            City.Brennick,
            {
              Underwriting: 2,
              Claims: 8,
              Fraud: 1,
              Analysts: 1,
              Service: 2,
              Compliance: 1,
              HR: 1,
              ICT: 1,
            },
            { cash: 9e6 },
          );
          sell(g, Line.Car, 0.95);
          insure(g, Line.Car, 9800);
          return runTo(g, 3 * 365 + 330);
        },
        compare: {
          metric: "profit",
          days: 400,
          without: "Keep the old price",
          with: "Follow the market",
        },
        steps: [
          {
            title: "Compare with the market",
            text: "Set Car near the market price of €800 and save. Compare demand with the old €708 price.",
            screen: Screen.Products,
            target: productTarget(Line.Car, ".tariffTerms .sliderRow"),
            ...premium(
              780,
              820,
              "Use a car premium between €780 and €820 for this example.",
            ),
            solve: (g) => [
              change(g, Line.Car, {
                base: Math.round(market(g, Line.Car)),
              }),
            ],
          },
          portfolio(
            180,
            "renewal",
            "Watch who renews at the new price. Compare the blue renewal arrows with the pink minus signs for customers leaving.",
          ),
        ],
      },
      {
        id: "awareness",
        title: "Grow the market",
        goal: "Attract first-time buyers of contents insurance.",
        consideration:
          "Many uninsured households aren’t comparing policies. A public campaign can reach them, but rivals can win their business too.",
        consequence:
          "The campaign gets more households shopping. Your price, reputation and local reach determine how many choose you.",
        stats: ["policies", "capital"],
        build: () => {
          const g = company(
            31,
            City.Aurel,
            { Underwriting: 2, Claims: 4, Fraud: 1, Service: 2, Compliance: 1 },
            { cash: 7e6 },
          );
          sell(g, Line.Contents);
          insure(g, Line.Contents, 2500);
          return runTo(g, 30);
        },
        compare: {
          metric: "policies",
          days: 300,
          without: "No campaign",
          with: "Awareness campaign",
        },
        steps: [
          {
            title: "Start an awareness campaign",
            text: "Open Catalogue and plan Your First Policy. Choose Home contents, check the audience and launch.",
            screen: Screen.Campaigns,
            target: campaignTarget("firstCover"),
            ...campaignCheck("firstCover", (p) => p.line === Line.Contents),
            hint: "Choose Home contents for Your First Policy and start within four weeks.",
            solve: (g) => [
              campaign(g, "firstCover", {
                line: Line.Contents,
                weeks: 16,
                budget: 3,
              }),
            ],
          },
          portfolio(
            120,
            "new",
            "Which province brings in the most new policies during the campaign? Select each bar to compare sales.",
          ),
        ],
      },
    ],
  },
  {
    title: "Protect your capital",
    lessons: [
      {
        id: "storm",
        title: "One storm puts your licence at risk",
        goal: "Buy reinsurance to keep the company solvent through a storm.",
        problem:
          "You insure over 44,000 homes in Saltmere with no reinsurance. A single storm could exhaust your capital.",
        consideration:
          "A lower retention shifts more loss to the reinsurer but raises the annual price.",
        consequence:
          "Event XL groups storm claims together. The reinsurer pays above your retention up to the annual limit. Without cover, this storm leaves solvency below the warning level at check A.",
        stats: ["solvency", "capital", "policies"],
        build: () => stormBook(351, 5.5e6),
        compare: {
          metric: "solvency",
          days: 160,
          daily: true,
          without: "No reinsurance",
          with: "Event XL",
        },
        steps: [
          {
            title: "Buy Event XL",
            text: "Choose any paid Event XL option. The euro amount beside the percentage is what you keep at risk per event.",
            screen: Screen.Reinsurance,
            target: '.treatyOptions:has([name="xl"])',
            done: (g) => g.reinsurance.next.xl > 0,
            solve: () => [
              { kind: "reinsurance", year: 1, choice: { xl: 6, stop: 0 } },
            ],
          },
          wait(
            85,
            "The storm hits in February. Watch solvency as the reinsurer absorbs losses above your retention, up to the annual limit.",
          ),
        ],
      },
      {
        id: "solvency",
        title: "Growing too fast",
        goal: "Rebuild the capital buffer while keeping car insurance on sale.",
        problem:
          "Solvency is down to 137%. Each new policy ties up more of your shrinking buffer.",
        consideration:
          "A price increase can slow growth. How many sales are worth giving up to stay above 100%?",
        consequence:
          "Slower sales tie up less capital. At check A you must beat the ratio on your warning day. After passing check B, another fall to 100% or less costs you your licence immediately.",
        stats: ["solvency", "policies"],
        build: () => {
          const g = company(
            32,
            City.Aurel,
            {
              Underwriting: 4,
              Claims: 9,
              Fraud: 2,
              Analysts: 1,
              Service: 5,
              Compliance: 2,
            },
            { cash: 4.45e6 },
          );
          automatedOffice(g);
          sell(g, Line.Car, 0.8);
          insure(g, Line.Car, 14000);
          return runTo(g, 60);
        },
        compare: {
          metric: "solvency",
          days: 300,
          daily: true,
          without: "Keep growing",
          with: "Slow down",
        },
        steps: [
          {
            title: "Look at your buffer",
            text: "Select Solvency at the top. At 100% or less the Daily Paper gives one warning. Improve at three months and exceed 100% at six months to keep your licence.",
            target: ".solvencyStat",
            click: ".solvencyStat",
          },
          {
            title: "Slow down",
            text: "Try a car premium around €850 and save. Slower sales tie up less capital.",
            screen: Screen.Products,
            target: productTarget(Line.Car, ".tariffTerms .sliderRow"),
            ...premium(
              800,
              930,
              "Use a car premium between €800 and €930 for this example.",
            ),
            solve: (g) => [
              change(g, Line.Car, {
                base: Math.round(1.15 * launchBase(g, Line.Car)),
              }),
            ],
          },
          portfolio(
            150,
            "new",
            "Watch new sales alongside solvency. Slower growth gives capital time to catch up with the risks you insure.",
          ),
        ],
      },
      {
        id: "invest",
        title: "Put idle cash to work",
        goal: "Try bonds, shares and a short position.",
        consideration:
          "Cash is available for claims. Investing can earn a return, but some positions tie up more capital than others.",
        consequence:
          "Shares gain when prices rise. A short gains when they fall. Compare your investment result with the change in solvency.",
        stats: ["investments", "capital", "solvency"],
        build: () => {
          const g = company(
            36,
            City.Aurel,
            {
              Underwriting: 2,
              Claims: 4,
              Fraud: 1,
              Service: 2,
              Investments: 1,
              Compliance: 1,
            },
            { cash: 8e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 6000);
          return runTo(g, 45);
        },
        compare: {
          metric: "investments",
          days: 365,
          without: "Cash only",
          with: "Bonds and shares",
        },
        steps: [
          {
            title: "Buy bonds",
            text: "Buy at least four lots of government bonds.",
            screen: Screen.Investments,
            target: ".marketTable tbody tr:first-child .primary",
            done: (g) =>
              g.stocks[0].units * g.stocks[0].price >= 4 * 0.9 * g.p.investUnit,
            solve: (g) => [
              { kind: "trade", sector: 0, amount: 20 * g.p.investUnit },
            ],
          },
          {
            title: "Buy shares",
            text: "Check Sector outlook. Then buy a lot in a sector you trust.",
            screen: Screen.Investments,
            target: ".marketTable tbody tr:not(:first-child) .primary",
            done: (g) => g.stocks.some((s, i) => i > 0 && s.units > 0),
            solve: (g) => [
              { kind: "trade", sector: 1, amount: 4 * g.p.investUnit },
            ],
          },
          {
            title: "Short a weak sector",
            text: "Open Short for a sector you expect to fall. Set the auto-cover slider to 10% and confirm.",
            screen: Screen.Investments,
            target: [".shortTicket .primary", ".shortButton:enabled"],
            done: (g) => g.stocks.some((s) => s.short?.stopPct === 10),
            solve: (g) => [
              { kind: "short", sector: 6, amount: g.p.investUnit, stopPct: 10 },
            ],
          },
          wait(90, "Prices move every day. News moves them more."),
        ],
      },
    ],
  },
  {
    title: "Build a lasting company",
    lessons: [
      {
        id: "systems",
        title: "Old systems slow you down",
        goal: "Hire developers and deliver the ticket system.",
        problem:
          "There are no developers. Technical debt is accumulating and maintenance is falling behind.",
        consideration:
          "Time spent on a new feature is time the developers cannot spend on maintenance.",
        consequence:
          "Once the project ships, developers who have no new project can reduce technical debt. Watch the debt level before filling the backlog again.",
        stats: ["debt", "workload"],
        messages: ["delivery"],
        build: () => {
          const g = company(
            34,
            City.Highfold,
            {
              Underwriting: 3,
              Claims: 8,
              Fraud: 2,
              Analysts: 1,
              Service: 3,
              Compliance: 1,
            },
            { cash: 9e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 14000);
          return runTo(g, 200);
        },
        compare: {
          metric: "debt",
          days: 365,
          without: "No developers",
          with: "Two developers",
        },
        steps: [
          {
            title: "Hire developers",
            text: "Use + to bring Product & ICT to at least two people.",
            screen: Screen.Workforce,
            target: hireTarget("ICT"),
            done: (g) => teamSize(g, "ICT") >= 2,
            solve: () => hire({ ICT: 2 }),
          },
          {
            title: "Plan a project",
            text: "Add Ticket system to the backlog.",
            screen: Screen.Research,
            target: "#project-tickets + .rdAdd",
            accepts: (_, a) =>
              a.kind !== "backlog" || a.projects.includes("tickets"),
            done: (g) =>
              g.rd.backlog.includes("tickets") || g.rd.active?.id === "tickets",
            solve: () => [{ kind: "backlog", projects: ["tickets"] }],
          },
          wait(
            150,
            "Play until delivery. The ticket system cuts correspondence costs by 70%. Developers have less time for maintenance while building it.",
            {
              screen: Screen.Research,
              done: (g) => g.rd.done.tickets !== undefined,
            },
          ),
        ],
      },
      {
        id: "outage",
        title: "Ransomware",
        goal: "Restore sales and claims payments after a ransomware attack.",
        problem:
          "Your systems are locked. Direct sales and in-house claim payments are on hold for 21 more days.",
        consideration:
          "Compare the specialist’s fee with the cost of another week offline.",
        consequence:
          "Specialists halve the remaining downtime. Once systems recover, handlers still have to process the claims that piled up.",
        stats: ["outage", "queue", "reputation"],
        build: () => {
          const g = company(
            34,
            City.Highfold,
            {
              Underwriting: 3,
              Claims: 8,
              Fraud: 2,
              Service: 3,
              Compliance: 1,
              ICT: 1,
            },
            { cash: 9e6 },
          );
          sell(g, Line.Car);
          insure(g, Line.Car, 14000);
          runTo(g, 120);
          disrupt(g, ARCHITECTURE, "ransomware");
          return g;
        },
        compare: {
          metric: "reputation",
          days: 60,
          without: "Wait it out",
          with: "Call specialists",
        },
        steps: [
          {
            title: "Call specialists",
            text: "Open ICT & projects and call outside specialists.",
            screen: Screen.Research,
            target: ".rdOutage button",
            done: (g) => !!g.rd.systems[ARCHITECTURE].outage?.helped,
            solve: () => [{ kind: "hotfix", system: ARCHITECTURE }],
          },
          wait(
            40,
            "Watch the days left. Specialists cost cash today, but each day saved lets the claims team get back to work sooner.",
            {
              done: (g) => !g.rd.systems.some((s) => s.outage),
            },
          ),
        ],
      },
      {
        id: "instant",
        title: "Pay small claims instantly",
        goal: "Automate small home contents payouts.",
        consideration:
          "Your team can now pay simple claims automatically. A higher limit saves more work but lets more fraud through.",
        consequence:
          "Eligible new claims below the limit skip the queue. Files already waiting and cases that need review stay with the team.",
        stats: ["workload", "queue"],
        build: () => {
          const g = company(
            24,
            City.Aurel,
            { Underwriting: 2, Claims: 4, Fraud: 1, Service: 3, Compliance: 1 },
            { cash: 8e6 },
          );
          sell(g, Line.Contents);
          insure(g, Line.Contents, 14000);
          for (const id of ["stp", "tickets", "claimsapp", "instant"])
            g.rd.done[id] = 1;
          perform(g, [rule("stp6", 0)]);
          return runTo(g, 90);
        },
        compare: {
          metric: "workload",
          days: 180,
          without: "Everything by hand",
          with: "Instant up to €2,000",
        },
        steps: [
          {
            title: "Set a limit",
            text: "Open STP limits. Set Home contents to at least €1,000. Only simple, low-risk claims qualify.",
            screen: Screen.Claims,
            target: [
              ".claimsDesk .sliderRow:nth-child(7)",
              '[data-guide="claims"] button:last-child',
            ],
            confirm: true,
            hint: "Raise the Home contents limit to at least €1,000.",
            done: (g) => (g.rules.stp6 ?? 0) >= 1000,
            solve: () => [rule("stp6", 2000)],
          },
          wait(
            60,
            "Compare workload and open claims. New low-risk payouts skip the desk. Older files still need a handler.",
            {
              screen: Screen.Claims,
            },
          ),
        ],
      },
      {
        id: "branch",
        title: "Open a second office",
        goal: "Open a sales office in Brennick.",
        consideration:
          "You already reach 35% of prospects in Brennick. Will access to more customers justify construction costs and extra staff?",
        consequence:
          "Once the sales office opens, reach in its province rises from 35% to 70%. How many people buy still depends on price and trust.",
        stats: ["policies", "profit"],
        build: () => {
          const g = company(
            3,
            City.Aurel,
            {
              Underwriting: 3,
              Claims: 8,
              Fraud: 2,
              Analysts: 1,
              Service: 3,
              Compliance: 1,
            },
            { cash: 8e6 },
          );
          automatedOffice(g);
          sell(g, Line.Car, 1.08);
          insure(g, Line.Car, 14000);
          return runTo(g, 480);
        },
        compare: {
          metric: "policies",
          days: 400,
          without: "One office",
          with: "Office in Brennick",
        },
        steps: [
          {
            title: "Order a sales office",
            text: "Select Brennick, open Regional office and confirm the sales office. Check payroll needs before you order.",
            screen: Screen.Country,
            target: [
              ".mapActions .primary",
              '[data-action="office"]:enabled',
              '.site.city[aria-label="Brennick"] i',
            ],
            accepts: (_, a) =>
              a.kind !== "branch" ||
              (a.area === City.Brennick && a.level === 1),
            done: (g) =>
              g.offices[City.Brennick].opens > 0 ||
              g.offices[City.Brennick].level === 1,
            solve: () => [{ kind: "branch", area: City.Brennick, level: 1 }],
          },
          portfolio(
            90,
            "new",
            "Select Brennick’s bar. The office opens after 60 days. Watch for new sales in the month that follows.",
          ),
        ],
      },
      {
        id: "books",
        title: "Read your own books",
        goal: "Check whether insurance itself made money last year.",
        consideration:
          "Net profit includes investments. Compare earned premiums with claims and operating expenses to judge the insurance business on its own.",
        consequence:
          "Last year, claims and operating costs totalled {0} for every €100 of earned premium. A combined ratio above 100% means an underwriting loss.",
        consequenceArgs: (g) => [scoreMoney(metrics.combined.value(g))],
        stats: ["combined", "annualResult"],
        build: () => {
          const g = company(
            36,
            City.Aurel,
            {
              Underwriting: 3,
              Claims: 8,
              Fraud: 2,
              Analysts: 1,
              Service: 3,
              Compliance: 1,
            },
            { cash: 8e6 },
          );
          sell(g, Line.Car, 1.05);
          insure(g, Line.Car, 12000);
          return runTo(g, 400);
        },
        steps: [
          {
            title: "Open the statement",
            text: "Open Combined, then select Premium, Incurred or Costs. Switch to the previous full year, compare the figures and close the statement.",
            target: ["#financials button", ".financialStat"],
            click: "#financials button",
          },
          {
            title: "Read the annual report",
            text: "Open Annual reports. Check last year’s combined ratio, then close the report.",
            target: '[data-tool="Annual reports"]',
            click: '[data-tool="Annual reports"]',
          },
          {
            title: "See the whole story",
            text: "Open the Company timeline. Match a change in results to a decision, then close the timeline.",
            target: '[data-tool="Company timeline"]',
            click: '[data-tool="Company timeline"]',
          },
        ],
      },
      {
        id: "exam",
        title: "Final exam",
        goal: "Clear the backlog, buy reinsurance and restore reputation to 50.",
        problem:
          "50 claims are waiting. Nobody answers customer calls, reputation is below 40 and next year’s losses are uninsured.",
        consideration:
          "Staffing, protection and sponsorship all cost money. Can you restore trust while keeping solvency at or above 150%?",
        consequence:
          "A shorter queue helps rebuild trust. Reinsurance limits the impact of large losses, while payroll and campaign costs come out of your capital.",
        stats: ["solvency", "reputation", "queue", "profit"],
        messages: ["offer", "emergency", "cyber"],
        build: () => {
          const g = company(
            37,
            City.Saltmere,
            { Underwriting: 1, Claims: 2, Fraud: 1, Analysts: 1 },
            { cash: 9e6 },
          );
          sell(g, Line.Contents, 0.85);
          sell(g, Line.Bike);
          insure(g, Line.Contents, 9000);
          insure(g, Line.Bike, 6000);
          return runTo(g, 230);
        },
        compare: {
          metric: "reputation",
          days: 400,
          without: "The old management",
          with: "A good manager",
        },
        steps: [
          {
            title: "Reinforce Claims",
            text: "Bring Claims to at least twelve handlers. Give them time to clear old files before you advertise.",
            screen: Screen.Workforce,
            target: hireTarget("Claims"),
            done: (g) => teamSize(g, "Claims") >= 12,
            solve: () => hire({ Claims: 10 }),
          },
          {
            title: "Check incoming applications",
            text: "Bring Underwriting to at least three people to check flagged applications.",
            screen: Screen.Workforce,
            target: hireTarget("Underwriting"),
            done: (g) => teamSize(g, "Underwriting") >= 3,
            solve: () => hire({ Underwriting: 2 }),
          },
          {
            title: "Answer customer calls",
            text: "Aim for at least three people in Customer service. Check the workload once they start.",
            screen: Screen.Workforce,
            target: hireTarget("Service"),
            done: (g) => teamSize(g, "Service") >= 3,
            solve: () => hire({ Service: 3 }),
          },
          {
            title: "Check sales practices",
            text: "Have at least one Compliance employee monitor sales while the new teams settle in.",
            screen: Screen.Workforce,
            target: hireTarget("Compliance"),
            done: (g) => teamSize(g, "Compliance") >= 1,
            solve: () => hire({ Compliance: 1 }),
          },
          wait(
            150,
            "Run the clock until fewer than 60 claims are waiting. Watch the queue and reputation together.",
            { screen: Screen.Claims, done: (g) => g.queue.length < 60 },
          ),
          {
            title: "Cover next year",
            target: ".treatyOptions",
            text: "Buy reinsurance before January.",
            screen: Screen.Reinsurance,
            done: (g) =>
              g.reinsurance.next.xl > 0 || g.reinsurance.next.stop > 0,
            solve: () => [
              { kind: "reinsurance", year: 1, choice: { xl: 6, stop: 0 } },
            ],
          },
          {
            title: "Sponsor the community",
            text: "Start Supporting Local Communities in the campaign catalogue.",
            screen: Screen.Campaigns,
            target: campaignTarget("local"),
            ...campaignCheck("local"),
            solve: (g) => [campaign(g, "local")],
          },
          wait(
            400,
            "Keep playing until reputation reaches 50 and solvency is at least 150%. Respond to any emergencies along the way.",
            {
              title: "Pass the test",
              done: (g) => g.rep >= 50 && ratio(g) >= 150,
            },
          ),
        ],
      },
    ],
  },
];
export const lessons = chapters.flatMap((c) => c.lessons);
export const lessonById = (id: string) => lessons.find((l) => l.id === id);
