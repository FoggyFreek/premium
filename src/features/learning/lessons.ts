import type { Game } from "../../engine/model";
import type { Topic } from "../../lib/achievements";
import { Screen, screenNames, type ScreenId } from "../../lib/screens";

export const byScreen = {
  [Screen.Country]: "office",
  [Screen.Products]: "product",
  [Screen.Partners]: "partner",
  [Screen.Campaigns]: "campaign",
  [Screen.Underwriting]: "review",
  [Screen.Claims]: "claim",
  [Screen.Reinsurance]: "treaty",
  [Screen.Investments]: "invest",
  [Screen.Workforce]: "hire",
  [Screen.Research]: "ship",
  [Screen.DataRoom]: "cause",
} as const satisfies Record<ScreenId, Topic>;
export const finance = {
  "Financial statement": "combined",
  "Solvency breakdown": "buffer",
} as const;
export type FinanceDialog = keyof typeof finance;
export function destination(topic: Topic): ScreenId | FinanceDialog {
  if (topic === "measure") return Screen.Products;
  if (topic === "combined") return "Financial statement";
  if (topic === "buffer") return "Solvency breakdown";
  return Number(
    Object.keys(byScreen).find(
      (id) => byScreen[Number(id) as ScreenId] === topic,
    ),
  ) as ScreenId;
}
export function label(topic: Topic) {
  const target = destination(topic);
  return topic === "measure"
    ? "Risk measures"
    : typeof target === "number"
      ? screenNames[target]
      : target;
}

type Lesson = {
  title: string;
  intro: string;
  steps: [string, string, string?][];
  next: Topic;
};
export const lessons: Record<Topic, Lesson> = {
  office: {
    title: "Find a home base",
    intro:
      "Only gold capitals can host your HQ. Each city gives your company a different head start.",
    steps: [
      [
        "Compare capitals",
        "Select a gold city to see its hiring advantages and rent.",
        ".site.city",
      ],
      [
        "Open an office",
        "Choose Open office in the city panel. The clock starts when you settle.",
        ".office .primary",
      ],
    ],
    next: "product",
  },
  product: {
    title: "Launch your first product",
    intro:
      "Choose what to insure and how much to charge. You can try different prices before you launch.",
    steps: [
      [
        "Choose a product line",
        "Compare published rates in Launch research, then pick a line using the product menu.",
        ".pickLine",
      ],
      [
        "Set your terms",
        "Try the annual premium slider. Higher prices usually attract fewer buyers.",
        ".stack .sliderRow",
      ],
      [
        "Launch product",
        "Check demand and the estimated loss ratio. Launch when you’re ready to accept applications.",
        ".stack .actions .primary",
      ],
    ],
    next: "review",
  },
  review: {
    title: "Choose what needs review",
    intro:
      "Underwriting decides who gets cover. Try sending applications for unusually valuable items to a person first.",
    steps: [
      [
        "Inspect a rule",
        "High object value means over 120% of the typical insured value.",
        ".uwRule:last-of-type",
      ],
      [
        "Try Review",
        "Choose Review for a rule. New requests that match need an answer within seven days.",
        ".uwRule .uwChoices",
      ],
    ],
    next: "partner",
  },
  partner: {
    title: "Meet your first partner",
    intro:
      "A partner brings a ready-made book of policies. New offers arrive as time passes.",
    steps: [
      [
        "Read an offer",
        "Pick a pending offer. Check the price, estimated losses and who handles claims.",
        ".partnerOffer",
      ],
      [
        "Make a decision",
        "Choose Negotiate purchase to review the price and make up to two counterbids. Buy portfolio transfers the policies.",
        ".stack .actions .primary",
      ],
    ],
    next: "claim",
  },
  claim: {
    title: "Resolve a claim",
    intro:
      "A reported loss ties up capital until settlement. Your handlers can work the queue, or you can step in.",
    steps: [
      [
        "Open the queue",
        "Check the oldest in-house claims first. Overdue cases cost money.",
        '[data-guide="claims"]',
      ],
      [
        "Decide how to settle",
        "Pay a valid claim or investigate suspicious evidence. Investigations cost money.",
        ".table .actions",
      ],
    ],
    next: "cause",
  },
  hire: {
    title: "Build your team",
    intro:
      "More people can reduce overload. Compare the workload and salary of each department.",
    steps: [
      [
        "Find a busy team",
        "Look for high workload. Claims handles your queue and Product & ICT delivers projects.",
        "table",
      ],
      [
        "Hire one person",
        "Use + beside the team. Hiring costs seven days’ salary and new hires need time to reach full output.",
        ".count",
      ],
    ],
    next: "ship",
  },
  ship: {
    title: "Ship a first project",
    intro:
      "Product & ICT works through your backlog one project at a time.",
    steps: [
      [
        "Check capacity",
        "Hire a developer if needed. More capacity brings delivery dates forward.",
        ".rdTeam",
      ],
      [
        "Add to the backlog",
        "Hover over a card to see its benefits. Choose Add to backlog on the card. Drag waiting projects to reorder them.",
        ".rdGraph",
      ],
    ],
    next: "cause",
  },
  cause: {
    title: "Trace a spike",
    intro:
      "Find which risks drive your losses. Hire a data analyst in Workforce to investigate them.",
    steps: [
      [
        "Narrow the search",
        "Pick a product, split by province and select a chart value to focus the analyst desk.",
        ".vizFilters",
      ],
      [
        "Ask for a study",
        "Choose a study when enough claims are available. Follow leads until you find the cause.",
        ".analysts",
      ],
    ],
    next: "measure",
  },
  measure: {
    title: "Turn evidence into action",
    intro:
      "An analyst finding can unlock a new condition for one product. Tougher terms can cost you sales.",
    steps: [
      [
        "Read the new condition",
        "Choose the affected line under Pricing and expand Risk measures. A study must unlock a measure first.",
        ".measureToggles",
      ],
      [
        "Apply the measure",
        "Enable the condition and save pricing. It applies at sale or renewal.",
        ".stack .actions .primary",
      ],
    ],
    next: "campaign",
  },
  campaign: {
    title: "Prevent a loss",
    intro:
      "Prevention campaigns help customers avoid losses. Public awareness can reach people before you sell cover.",
    steps: [
      [
        "Choose an initiative",
        "Open Catalogue and select an initiative for the risk you want to reduce.",
        ".pvTabs",
      ],
      [
        "Check the net claims benefit",
        "Set the audience, duration and budget. A scheduled campaign earns its badge when it starts.",
        ".pvLaunch",
      ],
    ],
    next: "combined",
  },
  combined: {
    title: "Read the combined ratio",
    intro:
      "Your combined ratio (COR) tells you how much of each premium euro goes to claims and costs.",
    steps: [
      [
        "Compare claims and costs",
        "Divide incurred losses plus operating costs by earned premium. A dash means you have no earned premium yet.",
      ],
      [
        "Check for profit",
        "Below 100% means an underwriting profit. Investment results also count toward net profit.",
      ],
    ],
    next: "invest",
  },
  invest: {
    title: "Make a first trade",
    intro:
      "Buying assets uses cash and increases required capital. Each trade also costs 0.4%.",
    steps: [
      [
        "Check the limits",
        "Compare available cash with the capital charges. Bonds tie up less capital than equities.",
        ".marketKpis",
      ],
      [
        "Choose a holding",
        "Check the lot size before buying. Ranked trading locks again after the order day.",
        ".marketTable",
      ],
    ],
    next: "buffer",
  },
  buffer: {
    title: "Know your buffer",
    intro:
      "Solvency compares capital with required capital. Below 100% means bankruptcy under standard rules.",
    steps: [
      [
        "Check required capital",
        "Look at premium reserves, outstanding claims and investment charges.",
      ],
      [
        "Leave room for shocks",
        "At 150%, you hold one and a half times the required amount. Check again after expanding.",
      ],
    ],
    next: "treaty",
  },
  treaty: {
    title: "Share the shock",
    intro:
      "Once you have policies, you can buy cover for next January. Reinsurance lasts one calendar year.",
    steps: [
      [
        "Compare protections",
        "Event XL covers a large single event. Annual stop-loss covers a bad year.",
        ".treatyGrid",
      ],
      [
        "Choose next year’s cover",
        "Compare limits and premiums. You can revise your choice until the first tick of January.",
        ".treatyOptions",
      ],
    ],
    next: "campaign",
  },
};
export const chapters: [string, Topic[]][] = [
  ["Open your doors", ["office", "product", "review", "partner"]],
  ["Serve customers", ["claim", "hire", "ship"]],
  ["Prevent losses", ["cause", "measure", "campaign"]],
  ["Protect your capital", ["combined", "invest", "buffer", "treaty"]],
];
export function suggestion(g: Game, topic: Topic) {
  if (g.office < 0) return "office";
  if (topic === "cause" && !g.unlocked.length) return "hire";
  if (
    topic === "review" &&
    !g.offers.some((o) => o.arrives <= g.day && o.state === "pending")
  )
    return "hire";
  if (topic === "buffer" && !g.annual) return "product";
  return lessons[topic].next;
}
