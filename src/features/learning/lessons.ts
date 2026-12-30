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

export type Lesson = {
  title: string;
  intro: string;
  steps: [string, string, string?][];
  next: Topic;
};
export const expansion: Lesson = {
  title: "Reach another province",
  intro:
    "A sales office raises access to new direct customers from 35% to 70%. A regional branch reaches 100%.",
  steps: [
    [
      "Compare locations",
      "Select a capital outside your home province. Check local risks before you invite more applications.",
      ".site.city:not(.hq)",
    ],
    [
      "Estimate the return",
      "Choose Regional office in the navigation bar. Compare rent and extra claims work. You need both underwriting profit and cash to build.",
      '[data-action="office"]',
    ],
  ],
  next: "product",
};
export const lessons: Record<Topic, Lesson> = {
  office: {
    title: "Find a home base",
    intro:
      "Your HQ reaches every local prospect. In other provinces you start with 35% access.",
    steps: [
      [
        "Compare capitals",
        "Select a gold capital. Compare rent, local risks and the benefit only your HQ gets.",
        ".site.city",
      ],
      [
        "Read the news archive",
        "Open History. Under In the news, a claim report that rises two years in a row hints at the first trend.",
        ".historyToggle",
      ],
      [
        "Open an office",
        "Choose Open office to start the clock. Press Space to pause while you plan your first sale.",
        ".office .primary",
      ],
    ],
    next: "product",
  },
  product: {
    title: "Price a product",
    intro:
      "Start with one line to reach more customers per successful quote. Adding lines reduces that advantage.",
    steps: [
      [
        "Choose a product line",
        "Compare published risks in Launch research. Pick a line from the menu and return to Pricing.",
        ".pickLine",
      ],
      [
        "Set your terms",
        "Adjust the annual base premium. Compare demand and expected losses as you change cover and the deductible.",
        ".tariffTerms",
      ],
      [
        "Launch or save",
        "Launch to take applications. Before renewal, check inflation and rival prices. Saved changes apply to new quotes and renewals.",
        ".tariffSubmit",
      ],
    ],
    next: "review",
  },
  review: {
    title: "Choose what needs review",
    intro:
      "Use Underwriter to set acceptance rules. In Compliance, check which decisions led to complaints or audit findings.",
    steps: [
      [
        "Inspect a rule",
        "Open the help beside a risk flag. A matching condition can remove the extra risk for a fee.",
        ".uwRule",
      ],
      [
        "Try Review",
        "Review gives you seven days to decide. Decline takes priority if another rule conflicts. Renewals skip manual review.",
        ".uwChoices",
      ],
    ],
    next: "partner",
  },
  partner: {
    title: "Weigh a partner offer",
    intro:
      "A partner brings a book of policies. A good reputation can lower the purchase price and improve the tariff on new offers.",
    steps: [
      [
        "Read an offer",
        "Select an offer. Compare commission with the work you save. For LexAid, check what it would cost to handle liability claims yourself.",
        ".partnerOffer",
      ],
      [
        "Make a decision",
        "Choose Negotiate purchase for up to two counterbids. At renewal, check the last year’s result before agreeing to new fees.",
        ".stack .actions .primary",
      ],
    ],
    next: "claim",
  },
  claim: {
    title: "Resolve a claim",
    intro:
      "Claims tie up capital while they’re open. After seven days, each waiting in-house claim costs you money every day.",
    steps: [
      [
        "Open the queue",
        "Start with the oldest files. For liability, approving intake sends the case to legal handling. Check jurist capacity in Workforce.",
        '[data-guide="claims"]',
      ],
      [
        "Weigh the evidence",
        "Pay valid claims. Investigating honest customers hurts reputation. In interviews, check the customer’s account against independent records.",
        ".claimsDesk table",
      ],
    ],
    next: "cause",
  },
  hire: {
    title: "Build your team",
    intro:
      "Check Effects to see what each team does. Even with an empty claims queue, a lack of Customer service can trigger complaints.",
    steps: [
      [
        "Find a busy team",
        "Compare workload and sick leave. Claims handles the queue, while Customer service helps keep customers at renewal.",
        "table",
      ],
      [
        "Hire one person",
        "Use + beside the team. Hiring costs seven days’ salary and new hires need time to reach full output.",
        ".count",
      ],
      [
        "Plan legal work",
        "Under Legal handling, compare outsourcing with a jurist’s salary. Hybrid sends overflow out. In-house lets files wait.",
        '[data-guide="legal"]',
      ],
    ],
    next: "ship",
  },
  ship: {
    title: "Ship a first project",
    intro:
      "Product & ICT delivers one project at a time. Between projects, developers use spare time to reduce technical debt.",
    steps: [
      [
        "Check capacity",
        "Hire a developer and check sprint capacity. Working above 100% means overtime and can increase sick leave.",
        ".rdTeam",
      ],
      [
        "Add to the backlog",
        "Choose Add to backlog on a card. For liability, start with Ticket system to unlock the Legal advice desk. Drag waiting projects to reorder them.",
        ".rdGraph",
      ],
    ],
    next: "cause",
  },
  cause: {
    title: "Trace a spike",
    intro:
      "The Data room shows reported losses. Hire a data analyst in Workforce to investigate unusual patterns and check regional prices.",
    steps: [
      [
        "Narrow the search",
        "Pick a product, split by province and select a chart value to focus the analyst desk.",
        ".vizFilters",
      ],
      [
        "Ask for a study",
        "Check whether claims are more frequent or more expensive. Follow study leads to unlock measures, or review a suggested provincial rate.",
        ".analysts",
      ],
    ],
    next: "measure",
  },
  measure: {
    title: "Turn evidence into action",
    intro:
      "Studies can unlock conditions for a product. Check the estimated savings in the Data room and watch how demand responds.",
    steps: [
      [
        "Read the new condition",
        "Select the affected product. In Pricing, find Risk measures and check the cost and exclusions before switching a measure on.",
        '[data-guide="measures"]',
      ],
      [
        "Apply the measure",
        "Choose Save pricing or launch the product. New quotes and renewals use the change. Pending applications keep their terms.",
        ".tariffSubmit",
      ],
    ],
    next: "campaign",
  },
  campaign: {
    title: "Choose a campaign goal",
    intro:
      "Prevention cuts losses. Market awareness brings uninsured households into the market. They can choose a rival, too.",
    steps: [
      [
        "Choose an initiative",
        "Open Catalogue. Target a costly risk, or attract shoppers where you have a product, good access and a strong reputation.",
        ".pvTabs",
      ],
      [
        "Read the forecast",
        "Set your audience and budget. Compare net savings for prevention. For new business, subtract claims and costs from potential extra premium.",
        ".pvQuote",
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
        "Below 100% means an underwriting profit before interest and reinsurance. The cumulative result after reinsurance helps fund regional offices. Investment gains do not count there.",
      ],
    ],
    next: "invest",
  },
  invest: {
    title: "Compare investments and offices",
    intro:
      "Each trade costs 0.4%. Before buying, check the capital charge and leave cash for claims and expansion.",
    steps: [
      [
        "Read Market Pulse",
        "Open Sector outlook to see how the economy, bank rate and news affect expected returns. Actual prices can move the other way.",
        ".policyOutlook button",
      ],
      [
        "Choose a holding",
        "Compare lot sizes and limits. Bonds tie up less capital than shares. In Ranked, group orders on one day, then wait 90 days.",
        ".marketTable",
      ],
      [
        "Check the office network",
        "Compare access, premium and reported losses by province. Select a capital to estimate the return on a new office.",
        ".officeNetwork",
      ],
    ],
    next: "buffer",
  },
  buffer: {
    title: "Know your buffer",
    intro:
      "Solvency compares capital with required capital. At 100% or less, the Daily Paper brings your only warning.",
    steps: [
      [
        "Check required capital",
        "Look at the premium requirement, outstanding claims and investment charges.",
      ],
      [
        "Check A after three months",
        "Beat the ratio on your warning day. A temporary rise before the check won’t count.",
      ],
      [
        "Check B after six months",
        "Exceed 100% six months after the warning. Miss either check or fall back to 100% or less after check B and you lose your licence.",
      ],
      [
        "Leave room for shocks",
        "At 150%, you hold one and a half times the required amount. Check the effect of construction costs and new policies before expanding.",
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
        "Event XL covers losses from one event above your retention. Annual stop-loss covers a bad year after Event XL recoveries.",
        ".treatyGrid",
      ],
      [
        "Choose next year’s cover",
        "Compare limits and premiums before January. Fast growth can leave a smaller share covered. Choose again each year.",
        ".treatyOptions",
      ],
    ],
    next: "campaign",
  },
};

export function lessonFor(g: Game, topic: Topic) {
  return topic === "office" && g.office >= 0 ? expansion : lessons[topic];
}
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
  return lessonFor(g, topic).next;
}
