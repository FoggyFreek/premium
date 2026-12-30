import type { Game } from "../../engine/model";
import { access, constructionDays, officeNames } from "../../engine/offices";
import {
  initialProducts,
  licenceReleaseDays,
  licenceSolvency,
  licenceVolumes,
} from "../../engine/productLicences";
import { grouped, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { Screen, type ScreenId } from "../../lib/screens";
import type { FinanceDialog } from "./lessons";

const tr = translator("fieldGuide");

const naic = [
  "NAIC",
  "https://content.naic.org/glossary-insurance-terms",
] as const;
const verbond = [
  "Verbond van Verzekeraars",
  "https://www.verzekeraars.nl/media/3suplwhx/financieel-jaarverslag-verzekeringsbranche-2024.pdf#page=39",
] as const;
const eiopa =
  "https://register.eiopa.europa.eu/Publications/Insurance%20Statistics/SQ_Accompanying%20note.pdf";
const munich = [
  "Munich Re",
  "https://www.munichre.com/ca-non-life/en/solutions/glossary.html",
] as const;

// These are references for industry terminology. The calculations and examples
// below describe PREMIUM's own accounting and rules.
export const sources = {
  insurance: { en: naic, nl: verbond },
  ratios: {
    en: ["EIOPA", eiopa + "#page=7"],
    nl: [
      "Verbond van Verzekeraars",
      "https://www.verzekeraars.nl/publicaties/actueel/de-ava-staat-voor-de-deur-een-overzicht-met-kengetallen-verzekeraars",
    ],
  },
  capital: { en: ["EIOPA", eiopa + "#page=8"], nl: verbond },
  underwriting: {
    en: naic,
    nl: [
      "Van A tot Zekerheid",
      "https://www.vanatotzekerheid.nl/stap/afsluiten/accepteren-door-verzekeraar/",
    ],
  },
  fraud: {
    en: ["NAIC", "https://content.naic.org/insurance-topics/insurance-fraud"],
    nl: [
      "Verbond van Verzekeraars",
      "https://www.verzekeraars.nl/media/3327/kaderconvenant-samenwerking-aanpak-verzekeringsfraude-en-gerelateerde-criminaliteit-def-getekend.pdf#page=3",
    ],
  },
  frequencyAndSeverity: {
    en: [
      "NAIC",
      "https://content.naic.org/sites/default/files/inline-files/prod_serv_marketreg_rii_zb.pdf#page=244",
    ],
    nl: [
      "Verbond van Verzekeraars",
      "https://www.verzekeraars.nl/media/3544/verzekerd-van-cijfers-2016-nl.pdf#page=48",
    ],
  },
  policy: {
    en: naic,
    nl: [
      "Van A tot Zekerheid",
      "https://www.vanatotzekerheid.nl/stap/afsluiten/polis-lezen-en-bewaren/",
    ],
  },
  delegation: {
    en: [
      "Lloyd’s",
      "https://www.lloyds.com/en-ie/lloyds-around-the-world/coverholders",
    ],
    nl: [
      "Verbond van Verzekeraars",
      "https://www.verzekeraars.nl/media/gyldgvca/marktrapport-volmachten-2025-1e-halfjaar-def.pdf#page=15",
    ],
  },
  treaty: {
    en: munich,
    nl: [
      "Verbond van Verzekeraars",
      "https://www.verzekeraars.nl/publicaties/actueel/5-vragen-over-de-herverzekeraar",
    ],
  },
  retention: { en: munich, nl: verbond },
} as const;

export type GuideEntry = {
  title: string;
  screen: ScreenId | FinanceDialog | "Annual reports" | "Game settings";
  source?: keyof typeof sources;
  meaning: string;
  formula?: string;
  inGame: string;
  // How insurers do this when the game simplifies it.
  inPractice?: string;
  related: string[];
  values?: (g: Game, minutes: number) => string[];
  table?: (g: Game) => string[][];
  // Extra search terms in either language, never displayed.
  keywords?: string;
};

// A worked example of the technical account. The signs link each amount to the result.
const technicalExample = () =>
  (
    [
      ["", "Written premium", 1100],
      ["− ", "Change in unearned premium", 100],
      ["= ", "Earned premium", 1000],
      ["", "Paid claims", 500],
      ["+ ", "Change in claim reserves", 100],
      ["= ", "Incurred claims", 600],
      ["", "Earned premium", 1000],
      ["− ", "Incurred claims", 600],
      ["− ", "Operating costs", 250],
      ["= ", "Underwriting result before interest", 150],
      ["+ ", "Interest on technical provisions", 20],
      ["= ", "Underwriting result after interest", 170],
      ["− ", "Reinsurance costs", 50],
      ["= ", "Underwriting result after reinsurance", 120],
    ] as const
  ).reduce<string[][]>(
    (rows, [sign, label, amount]) => [
      ...rows,
      [sign + tr(label), money(amount)],
    ],
    [[tr("Example"), tr("Amount")]],
  );

export const kpis: GuideEntry[] = [
  {
    title: "Combined ratio (COR)",
    screen: "Financial statement",
    source: "ratios",
    meaning:
      "The combined operating ratio shows how much of each euro of earned premium goes to claims and operating costs.",
    formula: "(Incurred claims + operating costs) ÷ earned premium × 100",
    inGame:
      "Below 100% you make an underwriting profit before interest. Above 100% you lose money on insurance. The Data room uses reported claims and all company costs, including reinsurance, so its ratio can differ. A dash means you have no earned premium yet.",
    inPractice:
      "Insurers distinguish a gross and a net combined ratio. PREMIUM shows the gross ratio, before reinsurance. The net ratio uses premium, claims and costs after reinsurance.",
    related: ["Loss ratio", "Expense ratio", "Underwriting result"],
    keywords: "combined operating ratio CR gecombineerde ratio",
  },
  {
    title: "Loss ratio",
    screen: "Financial statement",
    source: "ratios",
    meaning:
      "The share of earned premium that goes to claims. A rising ratio can mean more claims, larger claims or less premium per policy.",
    formula: "Incurred claims ÷ earned premium × 100",
    inGame:
      "The statement uses incurred claims. Most Data room reports use amounts at first report. The claim triangle shows how these amounts change as you settle claims.",
    related: [
      "Incurred claims",
      "Claim frequency",
      "Average claim",
      "Claim triangle",
    ],
    keywords: "schaderatio schadepercentage LR claims ratio",
  },
  {
    title: "Expense ratio",
    screen: "Financial statement",
    source: "ratios",
    meaning:
      "The share of earned premium spent on running the insurer. Payroll, partner commissions and systems all count.",
    formula: "Operating costs ÷ earned premium × 100",
    inGame:
      "Fixed costs weigh heavily on a small portfolio. If the ratio rises while sales grow, check costs by category. Reinsurance and investment fees are reported separately.",
    related: ["Combined ratio (COR)", "Operating costs", "Commission"],
    keywords: "kostenratio kostenpercentage ER",
  },
  {
    title: "Solvency",
    screen: "Solvency breakdown",
    source: "capital",
    meaning:
      "How much capital you have compared with the amount your company needs to carry its risks.",
    formula: "Capital ÷ required capital × 100",
    inGame:
      "At 125% you have 125 euros for every 100 required. Rapid growth can lower this ratio even in a profitable year, because each new policy adds to required capital.",
    inPractice:
      "Under Solvency II, insurers divide own funds by the solvency capital requirement (SCR). They first deduct liabilities such as claim reserves from assets. PREMIUM adds those reserves to required capital instead.",
    related: ["Solvency checks", "Capital", "Required capital", "Headroom"],
    keywords: "solvabiliteitsratio solvency ratio SCR",
  },
  {
    title: "Underwriting result",
    screen: "Financial statement",
    source: "ratios",
    meaning:
      "The profit or loss from providing insurance. The technical account builds it up in steps, so you can see the effect of interest and reinsurance.",
    formula: "Earned premium − incurred claims − operating costs",
    table: technicalExample,
    inGame:
      "The formula gives the result before interest. Annual reports show every step. Regional offices require enough cumulative result after reinsurance and trading fees, without interest or investment gains. Earlier losses count against you.",
    inPractice:
      "This is the traditional Dutch layout. Insurers that report under IFRS 17 publish an insurance service result, which is built up differently.",
    related: [
      "Combined ratio (COR)",
      "Interest on technical provisions",
      "Reinsurance costs",
      "Net profit",
      "Regional offices",
    ],
    keywords:
      "technisch resultaat voor rente na rente na herverzekering technical result technical account technische rekening underwriting profit underwriting loss verzekeringstechnische winst verzekeringstechnisch verlies",
  },
  {
    title: "Net profit",
    screen: "Financial statement",
    meaning:
      "What the company earned or lost across insurance and investments together.",
    formula: "Underwriting result after reinsurance + other investment result",
    inGame:
      "Investment gains can hide an underwriting loss. Cumulative net profit includes all closed years and the current year so far. The initial headquarters purchase reduces cash outside this calculation.",
    inPractice:
      "Insurers also pay corporate income tax. PREMIUM leaves tax out.",
    related: ["Underwriting result", "Capital", "Year to date (YTD)"],
    keywords: "net result nettoresultaat nettowinst cumulatief",
  },
  {
    title: "Earned premium",
    screen: "Financial statement",
    source: "insurance",
    meaning:
      "The part of the premium that pays for cover already provided during the period.",
    formula: "Written premium − change in unearned premium",
    inGame:
      "A policy priced at 365 euros a year earns one euro a day. Sell it with ten days left in the year and it contributes ten euros to this year’s figures.",
    related: [
      "Written premium",
      "Unearned premium",
      "Annualised premium",
      "Policy-year",
    ],
  },
  {
    title: "Written premium",
    screen: "Annual reports",
    source: "insurance",
    meaning:
      "The full premium agreed on policies that start or renew during the period, even when part of the cover falls in the next year.",
    formula: "Earned premium + change in unearned premium",
    inGame:
      "Sell a 365-euro policy on 1 October. You write 365 euros but earn 92 this year. The other 273 euros belong to next year.",
    inPractice:
      "Customers may pay per month or per year. Written premium follows the contract, not the payment date.",
    related: ["Earned premium", "Unearned premium", "Annualised premium"],
    keywords: "gross written premium GWP bruto geboekte premie premieomzet",
  },
  {
    title: "Incurred claims",
    screen: "Financial statement",
    source: "insurance",
    meaning:
      "The cost of claims recognised during the period, including changes to what you expect to pay on open claims.",
    formula: "Paid claims + change in claim reserves",
    inGame:
      "Reserve 800 euros in December and pay the full amount in January. December carries the cost. In January the reserve falls by 800 euros, offsetting the payment.",
    related: [
      "Claim reserve",
      "Reported losses",
      "Claims paid",
      "Claim triangle",
    ],
    keywords: "schadelast claims incurred incurred losses geleden schade",
  },
  {
    title: "Claim frequency",
    screen: Screen.Products,
    source: "frequencyAndSeverity",
    meaning:
      "How often claims arrive, adjusted for the number of policies and the time they were insured.",
    formula: "Claims reported ÷ policy-years × 100",
    inGame:
      "Five claims over 50 policy-years means ten per 100 policy-years. Split by peril in the Data room to see which cause is driving the increase.",
    related: ["Policy-year", "Average claim", "Peril", "Loss ratio"],
    keywords: "schadefrequentie frequency",
  },
  {
    title: "Average claim",
    screen: Screen.Products,
    source: "frequencyAndSeverity",
    meaning:
      "The average amount reported per claim, also known as claim severity.",
    formula: "Total reported amount ÷ claims reported",
    inGame:
      "Product reports use the amount at first report. One large fire can lift the average even when most claims are small. Check the claim size distribution in the Data room.",
    related: ["Reported losses", "Claim frequency", "Loss ratio"],
    keywords: "severity claim size avg claim schadebedrag schadelast per claim",
  },
  {
    title: "Renewal rate",
    screen: Screen.Products,
    meaning:
      "The share of policies due for renewal that customers keep. This is also called customer retention.",
    formula: "Policies renewed ÷ policies due × 100",
    inGame:
      "If 80 of 100 expiring policies renew, retention is 80%. New sales can keep your portfolio growing while renewal rates fall. Check changes in price and service.",
    related: ["Renewal", "Portfolio", "Reputation and new customers"],
    keywords: "klantbehoud retention churn royement",
  },
  {
    title: "Market share",
    screen: "Annual reports",
    meaning:
      "The annual report measures your active policies against the population of Valdoria.",
    formula: "Active policies ÷ population × 100",
    inGame:
      "Use this figure for company growth. When checking weather risk, look at the exposed share in each province. A small national insurer can still have many customers in one flood plain.",
    related: ["Portfolio", "Concentration", "Regional offices"],
  },
  {
    title: "Headroom",
    screen: "Solvency breakdown",
    meaning:
      "The amount of capital above the minimum solvency threshold. A negative amount is a shortfall.",
    formula: "Capital − required capital × minimum solvency (%)",
    inGame:
      "An open claim can reduce headroom before cash leaves the company. Check both claims queues and the charges for your investments.",
    related: ["Solvency", "Required capital", "Claim reserve"],
    keywords: "shortfall vrije ruimte tekort buffer",
  },
  {
    title: "Campaign ROI",
    screen: Screen.Campaigns,
    meaning:
      "Return on investment shows the estimated net savings for each euro spent on prevention.",
    formula: "(Estimated claim savings − spending) ÷ spending × 100",
    inGame:
      "Spending 100 euros to prevent 130 euros in claims gives a net saving of 30 euros and a 30% return. The estimate depends on how many losses the campaign prevented.",
    related: ["Campaigns and prevention", "Peril", "Claim frequency"],
    keywords: "return on investment ROI rendement",
  },
];

export const terms: GuideEntry[] = [
  {
    title: "Cash",
    screen: "Solvency breakdown",
    meaning:
      "Money the insurer has available for payments right now. Liquidity is its ability to pay bills as they fall due.",
    inGame:
      "Buying bonds uses cash. They still count towards capital at market value. Paying an already reserved claim also uses cash, but releases the reserve at the same time.",
    related: ["Capital", "Claims paid", "Bonds"],
    keywords: "liquidity cash flow kasgeld kasstroom liquiditeit",
  },
  {
    title: "Bonds",
    screen: Screen.Investments,
    meaning:
      "Loans to a government or company. The investor earns interest and the market value of the loan can change.",
    inGame:
      "When the bank rate rises, new bonds can offer a better yield. That can push down the price of existing bonds and reduce your capital.",
    related: ["Trading and interest rates", "Capital", "Equities"],
    keywords: "bond yield obligatierente rente",
  },
  {
    title: "Equities",
    screen: Screen.Investments,
    meaning:
      "Shares represent ownership in a company. A long position gains when the share price rises and loses when it falls.",
    inGame:
      "In PREMIUM you buy a sector. Price changes affect your investment result and solvency. Check the risk charge and trading fees before committing cash.",
    related: ["Short position", "Bonds", "Required capital"],
    keywords: "stocks long position shares sector beurs belegging longpositie",
  },
  {
    title: "Workload",
    screen: Screen.Workforce,
    meaning:
      "How much work a department has relative to what its staff can handle. At 100% the team is using its full capacity.",
    inGame:
      "New hires need time to reach full output. Skill, sickness, morale and software affect capacity. Under sustained pressure, sick leave can rise and make the shortage worse.",
    related: [
      "Claims backlog",
      "Delegated authority",
      "Instant settlement (STP)",
    ],
    keywords:
      "output onboarding staff capacity skill HR sick leave werkdruk capaciteit vaardigheid ziekteverzuim inwerken",
  },
  {
    title: "Claims backlog",
    screen: Screen.Claims,
    meaning:
      "Reported claims that still need a decision or payment. The size of the queue and the age of the oldest claim tell different stories.",
    inGame:
      "A short queue can still contain overdue claims. Check the oldest cases, staff capacity and legal reviews. Claims handled by partners have their own queue.",
    related: ["Claim reserve", "Workload", "Legal handling and LexAid"],
    keywords:
      "late overdue delays claims queue achterstallige claims wachtrij te laat",
  },
  {
    title: "Gross and net",
    screen: Screen.Reinsurance,
    meaning:
      "Gross figures show the full amount before deductions. Net figures show what remains after the specified deductions.",
    inGame:
      "Premiums, claims, operating costs and the combined ratio are gross. Reinsurance costs follow as one net amount. Deducting a recovery from claims as well would count it twice.",
    related: [
      "Reinsurance costs",
      "Recovery",
      "Combined ratio (COR)",
      "Net profit",
    ],
    keywords: "bruto netto gross claims net losses",
  },
  {
    title: "Insurer",
    screen: Screen.Products,
    source: "insurance",
    meaning:
      "The company that takes on agreed risks in return for a premium. It pays covered claims.",
    inGame:
      "Your company carries the risk on direct and partner policies. A partner can handle the paperwork while your company still funds the claims.",
    related: ["Policyholder", "Underwriting", "Reinsurance"],
  },
  {
    title: "Policyholder",
    screen: Screen.Products,
    source: "policy",
    meaning:
      "The person or organisation that takes out the policy. The insured is the person protected by it.",
    inGame:
      "A parent can take out travel cover for a family. When a claim arrives, check who was covered on the date of the incident.",
    related: ["Policy", "Coverage", "Claim"],
    keywords: "verzekeringsnemer insured verzekerde",
  },
  {
    title: "Policy",
    screen: Screen.Products,
    source: "policy",
    meaning:
      "The record of an insurance contract. It sets out who and what is covered, for how long and at what price.",
    inGame:
      "An active policy earns premium each day. Editing a product leaves the terms of existing policies in place until renewal.",
    related: ["Coverage", "Premium", "Renewal"],
    keywords: "policies polisvoorwaarden",
  },
  {
    title: "Premium",
    screen: Screen.Products,
    source: "policy",
    meaning:
      "The price a customer pays for insurance. A tariff is the set of rates used to price a policy.",
    inGame:
      "Lower prices can attract new customers. Check the estimated loss ratio to see how much premium may remain for staff, systems and other costs.",
    related: ["Earned premium", "Annualised premium", "Prices and renewals"],
    keywords: "tariff tarief jaarpremie annual premium",
  },
  {
    title: "Annualised premium",
    screen: Screen.Reinsurance,
    meaning:
      "The sum of annual premiums on all policies active today. It shows the size of the current portfolio at today’s rates on those contracts.",
    inGame:
      "Reinsurance uses the portfolio at the start of the contract year to set prices and limits. Policies sold later increase annualised premium immediately but earn premium day by day.",
    related: ["Earned premium", "Reinsurance", "Portfolio"],
    keywords: "annualized annual premium jaarpremie premievolume",
  },
  {
    title: "Coverage",
    screen: Screen.Products,
    source: "policy",
    meaning:
      "The protection the policy provides. It depends on the insured events, limits, exclusions and other conditions.",
    inGame:
      "An included module covers every buyer of the product on those terms. An optional module only applies if the customer chose it.",
    related: ["Peril", "Cover limit", "Exclusion", "Deductible"],
    keywords: "cover module polisdekking",
  },
  {
    title: "Deductible",
    screen: Screen.Products,
    source: "policy",
    meaning:
      "The part of a covered loss the customer pays. It is also called an excess.",
    inGame:
      "With a deductible of 150 euros, a covered repair of 600 euros leaves 450 euros for the insurer, assuming the limit is high enough.",
    related: ["Cover limit", "Coverage", "Reinsurance retention"],
    keywords: "excess",
  },
  {
    title: "Cover limit",
    screen: Screen.Products,
    source: "policy",
    meaning: "The ceiling on cover for a particular loss or item.",
    inGame:
      "Check sublimits too. A phone in a suitcase can have its own lower limit within baggage cover. A higher baggage limit alone may leave that unchanged.",
    related: ["Coverage", "Deductible", "Exclusion"],
    keywords: "coverage limit insured amount verzekerd bedrag",
  },
  {
    title: "Exclusion",
    screen: Screen.Claims,
    source: "policy",
    meaning:
      "A condition that puts a particular loss outside the cover of a policy.",
    inGame:
      "An excluded loss can be reported honestly. Check the terms in force at the time and explain a refusal without accusing the customer of fraud.",
    related: ["Coverage", "Fraud", "Claim interviews"],
  },
  {
    title: "Peril",
    screen: Screen.DataRoom,
    source: "insurance",
    meaning:
      "An event that can cause a loss, such as theft, fire or a collision.",
    inGame:
      "Two products can cover the same peril. Split claims by cause before choosing a study or prevention campaign.",
    related: ["Exposure", "Claim frequency", "Campaigns and prevention"],
    keywords: "hazard gevaar risico cause of loss",
  },
  {
    title: "Underwriting",
    screen: Screen.Underwriting,
    source: "underwriting",
    meaning:
      "Assessing an application and deciding whether to insure the risk, at what price and on which terms.",
    inGame:
      "Your underwriter can check conditions before a policy starts. Decline rules take priority over review rules. Claims staff assess losses after cover begins.",
    related: ["Quote", "Applications and complaints", "Underwriting result"],
    keywords: "underwriter acceptant risk selection risicoselectie",
  },
  {
    title: "Quote",
    screen: Screen.Underwriting,
    source: "underwriting",
    meaning:
      "An offer of cover at a stated price. An application is a request to take out that cover.",
    inGame:
      "A pending application keeps its quoted price and conditions even if you edit the product. It starts earning premium once the policy is active.",
    related: ["Underwriting", "Prices and renewals", "Policy"],
    keywords: "quotation aanvraag application",
  },
  {
    title: "Renewal",
    screen: Screen.Products,
    source: "insurance",
    meaning: "The start of another term of cover when a policy expires.",
    inGame:
      "Renewal is when updated prices and terms can reach existing customers. A rise in premium may bring in more per policy while fewer customers stay.",
    related: ["Renewal rate", "Prices and renewals", "Premium"],
    keywords: "prolongatie verlengen",
  },
  {
    title: "Portfolio",
    screen: Screen.Partners,
    source: "insurance",
    meaning:
      "A group of policies carried by an insurer. A book can mean the entire portfolio or the policies from one source.",
    inGame:
      "Split by source book in the Data room to compare direct sales with individual partners. The same product can perform very differently across channels.",
    related: ["Delegated authority", "Commission", "Market share"],
    keywords:
      "book of business source book portefeuille herkomst distributie direct sales",
  },
  {
    title: "Delegated authority",
    screen: Screen.Partners,
    source: "delegation",
    meaning:
      "Permission for a partner to accept business or settle claims on the insurer’s behalf within agreed limits.",
    inGame:
      "Delegation saves work for your staff and adds fees. Open partner claims still require reserves. Check which tasks are mandatory before signing.",
    related: ["Commission", "Claim reserve", "Partner contracts"],
    keywords:
      "delegation delegated claims gevolmachtigd agent volmachtbedrijf uitbesteden uitbesteding",
  },
  {
    title: "Commission",
    screen: Screen.Partners,
    source: "delegation",
    meaning: "A fee paid to a partner for selling or servicing policies.",
    inGame:
      "Compare the distribution fee with the extra charges for acceptance and claims handling. All three can use up the margin left after claims.",
    related: ["Expense ratio", "Delegated authority", "Partner contracts"],
    keywords: "fees vergoeding commissie tekencommissie distributie",
  },
  {
    title: "Claim",
    screen: Screen.Claims,
    source: "insurance",
    meaning:
      "A request for payment under a policy after an incident. The claimant is the person asking for payment.",
    inGame:
      "Reporting creates a reserve. Settlement may pay all or part of the amount, or refuse the claim. Any disputed balance stays reserved during review.",
    related: [
      "Claim reserve",
      "Claims backlog",
      "Coverage",
      "Claim interviews",
    ],
    keywords:
      "settlement schadeclaim schadevergoeding claimant benadeelde afwikkeling",
  },
  {
    title: "Claim reserve",
    screen: "Solvency breakdown",
    source: "insurance",
    meaning: "An estimate of what the insurer still owes on open claims.",
    inGame:
      "Both your own queue and the partner queue tie up capital. Paying a claim releases its reserve. Postponing payment keeps the reserve in place.",
    inPractice:
      "Insurers also reserve for losses that have happened but have not been reported yet (IBNR). PREMIUM only reserves for reported claims.",
    related: ["Incurred claims", "Required capital", "Claims paid"],
    keywords:
      "reserves loss reserve claims reserve outstanding claims schadereserve reservering openstaande claims",
  },
  {
    title: "Reported losses",
    screen: Screen.DataRoom,
    source: "insurance",
    meaning:
      "The amounts recorded when claims first come in, before the final decisions.",
    inGame:
      "A claim reported at 500 euros and settled for 300 still contributes 500 to reported losses. Use the triangle to follow its group through settlement.",
    related: ["Incurred claims", "Claim triangle", "Loss ratio"],
    keywords: "reported claims gemelde claims schademeldingen",
  },
  {
    title: "Claims paid",
    screen: "Financial statement",
    source: "insurance",
    meaning:
      "Cash paid to settle claims during the period, including claims reported in earlier periods.",
    inGame:
      "A quiet month can still have high payments when staff clear a backlog. Compare the change in reserves to see how much of that cost was already recorded.",
    related: ["Claim reserve", "Incurred claims", "Reported losses"],
    keywords: "payments paid claims uitkeringen betaalde claims",
  },
  {
    title: "Liability",
    screen: Screen.Workforce,
    source: "insurance",
    meaning:
      "Legal responsibility for damage caused to someone else. Liability insurance covers that responsibility within the policy terms.",
    inGame:
      "Claims staff check cover first. Jurists then assess who is responsible. An in-house team can build up a separate queue of legal cases.",
    related: ["Coverage", "Legal handling and LexAid", "Claim"],
  },
  {
    title: "Fraud",
    screen: Screen.Claims,
    source: "fraud",
    meaning:
      "Deliberately misleading an insurer to obtain a benefit, for example by inflating a repair bill.",
    inGame:
      "A flag only signals suspicion. A false positive is an honest claim marked as suspicious. Stricter checks can catch more fraud and also delay genuine payments.",
    related: ["Exclusion", "Claim interviews", "Instant settlement (STP)"],
    keywords: "false flag false positive vals alarm",
  },
  {
    title: "Instant settlement (STP)",
    screen: Screen.Claims,
    meaning:
      "Straight-through processing settles eligible claims automatically, without a handler reviewing each case.",
    inGame:
      "After research, each product has its own payout limit. Only new low-risk in-house claims qualify. Fraud checks still apply. Existing queues and legal cases still need people.",
    related: ["Systems and maintenance", "Fraud", "Claim"],
    keywords: "straight through processing automatisering",
  },
  {
    title: "Reinsurance",
    screen: Screen.Reinsurance,
    source: "treaty",
    meaning:
      "Insurance for an insurer. You pay another company to take on part of your losses under an agreed contract, called a treaty.",
    inGame:
      "Event XL protects against one large event. Annual stop-loss protects against losses adding up over a year. You can combine them. Your customers still claim from you.",
    related: ["Event XL", "Annual stop-loss", "Reinsurance renewal"],
    keywords: "reinsurer treaty herverzekeraar contract",
  },
  {
    title: "Reinsurance retention",
    screen: Screen.Reinsurance,
    source: "retention",
    meaning:
      "The amount of loss your company bears before the reinsurer starts paying. A deductible is the part the customer bears.",
    inGame:
      "The selected percentage applies to annualised premium at the start of the contract. Event XL applies the resulting amount per event. Stop-loss applies it across the year.",
    related: ["Deductible", "Event XL", "Annual stop-loss"],
    keywords: "retention eigenbehoud attachment point drempel",
  },
  {
    title: "Event XL",
    screen: Screen.Reinsurance,
    source: "treaty",
    meaning:
      "Excess of loss cover that groups claims caused by one event, such as a storm or a motorway pile-up.",
    inGame:
      "The reinsurer pays 100% of eligible losses above the retention for each event until the annual limit runs out. Several small claims from one storm can trigger a payment together.",
    related: ["Reinsurance retention", "Annual stop-loss", "Recovery"],
    keywords: "excess of loss excedent per gebeurtenis gebeurtenisdekking XOL",
  },
  {
    title: "Annual stop-loss",
    screen: Screen.Reinsurance,
    source: "treaty",
    meaning:
      "Cover against the cost of many losses over a year, even when they have unrelated causes.",
    inGame:
      "Event XL pays first. Stop-loss pays 90% of the eligible losses left above the annual retention, up to its own limit. Your company still carries the remaining share.",
    related: ["Event XL", "Reinsurance retention", "Recovery"],
    keywords: "stoploss aggregate cover",
  },
  {
    title: "Recovery",
    screen: Screen.Reinsurance,
    source: "treaty",
    meaning:
      "The amount you can collect from your reinsurer for covered losses.",
    inGame:
      "Expected recoveries on open claims lower required capital. When you pay the claims, the reimbursement comes in as cash and lowers reinsurance costs. Claims stay gross.",
    inPractice:
      "Insurers record the reinsurer’s share when they record the claim. PREMIUM waits until the claim is paid.",
    related: ["Reinsurance costs", "Required capital", "Reinsurance renewal"],
    keywords: "reinsurance credit recoveries aftrek herverzekering vergoeding",
  },
  {
    title: "Capital",
    screen: "Solvency breakdown",
    source: "capital",
    meaning:
      "The value available to absorb losses. PREMIUM counts cash and the current market value of the bonds and shares you own.",
    inGame:
      "Buying shares converts cash into investments. Fees reduce capital immediately. Falling prices can then reduce it further, even before you sell.",
    related: ["Cash", "Required capital", "Solvency", "Equities"],
    keywords: "assets vermogen kas cash liquide middelen",
  },
  {
    title: "Required capital",
    screen: "Solvency breakdown",
    source: "capital",
    meaning:
      "The amount of capital you need to support the risks your company carries.",
    inGame:
      "Add the operating minimum, premium requirement, both claims queues and risk charges for investments. Subtract the credit for expected reinsurance recoveries.",
    related: ["Solvency", "Claim reserve", "Premium requirement", "Recovery"],
    keywords: "capital requirement kapitaaleis solvabiliteitsvereiste",
  },
  {
    title: "Premium requirement",
    screen: "Solvency breakdown",
    meaning:
      "The part of required capital tied to the annual premium of your active policies.",
    inGame:
      "Growth increases this requirement before customers report any claims. The solvency breakdown shows the percentage applied and the share you actually booked. Understating it can lead to audit findings.",
    inPractice:
      "Solvency II also requires capital for premium risk: the chance that future claims cost more than the premium. This differs from unearned premium, which is a liability to customers.",
    related: [
      "Unearned premium",
      "Annualised premium",
      "Claim reserve",
      "Required capital",
    ],
    keywords: "premium reserve premium risk premierisico kapitaalvereiste",
  },
  {
    title: "Unearned premium",
    screen: "Annual reports",
    source: "insurance",
    meaning:
      "The part of written premium that covers the period after the reporting date. Insurers hold it as a liability to customers.",
    formula: "Annual premium × days of cover left ÷ 365",
    inGame:
      "An increase means you wrote more premium than you earned, which is normal when you grow. Customers pay PREMIUM daily, so this amount appears in annual reports without affecting cash or solvency.",
    related: ["Written premium", "Earned premium", "Premium requirement"],
    keywords:
      "unearned premium reserve UPR premiereserve voorziening niet-verdiende premie",
  },
  {
    title: "Interest on technical provisions",
    screen: "Annual reports",
    meaning:
      "Investment income on the money an insurer holds for unearned premium and open claims. Together these are the technical provisions.",
    formula: "Investment result × technical provisions ÷ capital",
    inGame:
      "The annual report uses closing balances and never assigns more than the full investment result. Falling prices make the amount negative. The remainder appears as other investment result.",
    inPractice:
      "Insurers each use their own allocation method. Customers pay premium before claims arise, so an insurer can invest the money in the meantime.",
    related: ["Underwriting result", "Unearned premium", "Claim reserve"],
    keywords: "technische rente toegerekende beleggingsopbrengst float",
  },
  {
    title: "Reinsurance costs",
    screen: "Financial statement",
    source: "insurance",
    meaning:
      "The balance of what you pay reinsurers and what you receive from them.",
    formula: "Reinsurance premiums − recoveries",
    inGame:
      "Most years you pay more than you recover. After a severe event the balance can turn negative and lift your result.",
    inPractice:
      "Insurers also deduct commission received from reinsurers and may count lost interest on ceded premium.",
    related: ["Reinsurance", "Recovery", "Underwriting result"],
    keywords:
      "herverzekeringssaldo resultaat herverzekering reinsurance result",
  },
  {
    title: "Operating costs",
    screen: "Financial statement",
    source: "ratios",
    meaning:
      "The expense of running the company, including wages, rent, technology and distribution.",
    inGame:
      "Partner commissions and targeted prevention costs go to the relevant portfolios. Shared costs are split across products by insured policy-days, so a large portfolio carries more overhead.",
    related: ["Expense ratio", "Commission", "Policy-year"],
    keywords: "expenses kosten overhead allocated costs toegerekende kosten",
  },
  {
    title: "Short position",
    screen: Screen.Investments,
    meaning:
      "A position that gains when the sector price falls and loses when it rises. Covering a short means buying it back.",
    inGame:
      "Shorts incur borrowing costs and require margin. Auto-cover buys back at the trigger or the next available price. A sudden price jump can therefore cost more than the chosen stop suggests.",
    related: ["Capital", "Required capital", "Trading and interest rates"],
    keywords:
      "short selling long auto cover margin stop loss terugkopen shorts",
  },
  {
    title: "Exposure",
    screen: Screen.DataRoom,
    source: "insurance",
    meaning:
      "How much business is at risk. Count the policies exposed to one event or the time that policies have been insured.",
    inGame:
      "A storm can only cause a covered loss on policies that include storm damage. For comparisons over time, policy-years allow for customers joining or leaving during the year.",
    related: ["Policy-year", "Concentration", "Peril"],
    keywords: "exposed policies blootgestelde polissen",
  },
  {
    title: "Policy-year",
    screen: Screen.DataRoom,
    meaning:
      "One policy providing a full year of cover. A policy-day is one day of cover on one policy.",
    inGame:
      "Two policies covering half a year each add up to one policy-year. Use this unit to compare claim frequency across portfolios that grew at different rates.",
    related: ["Exposure", "Claim frequency", "Earned premium"],
    keywords: "policy years policy days polisjaren polisdagen exposure",
  },
  {
    title: "Concentration",
    screen: Screen.Reinsurance,
    source: "treaty",
    meaning:
      "A large share of your policies can be hit by the same event. One flood may then produce many claims at once.",
    inGame:
      "The weather stress test applies past events to your current portfolio. From year four, heavy local demand for repairs can make severe weather claims more expensive.",
    related: ["Exposure", "Event XL", "Regional offices"],
    keywords: "accumulation cumulatie weather stress test stresstest",
  },
  {
    title: "Claim triangle",
    screen: Screen.DataRoom,
    meaning:
      "A table that follows groups of claims over time. Each row starts with claims reported in one period. Each column shows another period of development.",
    inGame:
      "Read across a row to compare cumulative payments with incurred losses. The gap is the reserve still open. Newer rows are shorter because less time has passed.",
    related: ["Reported losses", "Claim reserve", "Incurred claims"],
    keywords:
      "development triangle claims triangle cohort afwikkelingsdriehoek",
  },
  {
    title: "Risk measure",
    screen: Screen.Products,
    meaning:
      "A policy condition or service designed to prevent losses or keep them small.",
    inGame:
      "A theft study can unlock an approved lock requirement. Adding it to a product changes new and renewed policies. Compare the savings with the cost and any drop in demand.",
    related: ["Peril", "Prices and renewals", "Campaigns and prevention"],
    keywords: "risk measures onderzoek study analyst analist preventie",
  },
  {
    title: "Run-off portfolio",
    screen: Screen.Partners,
    meaning:
      "A book of existing policies that the seller no longer replenishes with new sales.",
    inGame:
      "After a portfolio sale, you need a direct product for those customers to renew with you. Without it they leave as each policy expires.",
    related: ["Portfolio", "Renewal", "Partner contracts"],
    keywords:
      "runoff run-off book portfolio sale portefeuilleoverdracht aflopende portefeuille",
  },
  {
    title: "Intermediary",
    screen: Screen.Partners,
    source: "delegation",
    meaning:
      "A distributor who brings customers to an insurer. Some partners also have authority to accept policies or settle claims.",
    inGame:
      "An intermediary handles sales. An authorised agent takes on acceptance or claims. A managing general agent (MGA) handles both in PREMIUM. Check fees separately for each task.",
    related: ["Delegated authority", "Commission", "Partner contracts"],
    keywords:
      "broker distributor managing general agent MGA authorised agent gevolmachtigd agent bemiddelaar",
  },
  {
    title: "Compliance",
    screen: Screen.Underwriting,
    meaning:
      "Making sure your company follows the rules for selling policies, handling claims and managing money.",
    inGame:
      "The compliance team checks partner invoices and delegated sales. Audit findings can lead to a warning or loss of your licence. Complaints help the regulator decide when to investigate.",
    related: [
      "Applications and complaints",
      "Delegated authority",
      "Solvency checks",
    ],
    keywords:
      "audit regulator regulator watch toezichthouder toezicht naleving",
  },
  {
    title: "Year to date (YTD)",
    screen: "Financial statement",
    meaning:
      "The period from 1 January up to the current date in the same year.",
    inGame:
      "The counter starts again each January. Compare similar periods, especially for seasonal risks. Cumulative company profit also includes earlier years.",
    related: ["Net profit", "Earned premium", "Claims paid"],
    keywords: "year-to-date YTD dit jaar",
  },
  {
    title: "Percentage point (pp)",
    screen: Screen.Partners,
    meaning: "The difference between two percentages, measured by subtraction.",
    inGame:
      "A fee rising from 10% to 12% increases by 2 percentage points. Relative to the original fee that is a 20% increase. A negotiated 20% cut on a 10% fee leaves 8%.",
    related: ["Commission", "Partner contracts", "Renewal rate"],
    keywords: "pp percentage points procentpunten",
  },
  {
    title: "Key performance indicator (KPI)",
    screen: "Annual reports",
    meaning:
      "A measure used to track how one part of your company is performing.",
    inGame:
      "Read the combined ratio for insurance profitability, solvency for your capital buffer and renewal rate for customer loyalty. Compare the same periods and portfolios.",
    related: ["Combined ratio (COR)", "Solvency", "Renewal rate"],
    keywords: "KPI KPIs kengetallen prestatie-indicator",
  },
];

export const rules: GuideEntry[] = [
  {
    title: "Product licences",
    values: () => [grouped(licenceSolvency), grouped(licenceReleaseDays)],
    table: () => [
      [tr("Direct product limit"), tr("Qualifying policies")],
      ...[0, ...licenceVolumes].map((total, i) => [
        grouped(i + initialProducts),
        grouped(total),
      ]),
    ],
    screen: Screen.Products,
    meaning:
      "Ranked companies start with two direct products available. The regulator raises the limit at day end if solvency reaches {0}% and enough active policies have had uninterrupted direct cover for 365 days.",
    inGame:
      "Partner policies use no slots and do not count towards the thresholds. Retiring a product ends its direct policies immediately. The slot becomes available after {1} days. Licences are optional in Sandbox.",
    related: ["Solvency", "Renewal", "Portfolio"],
    keywords:
      "slots licence license unlock limits licenties vergunningen producten vrijspelen",
  },
  {
    title: "Solvency checks",
    values: (g) => [grouped(g.p.solvency)],
    table: (g) => [
      [tr("From warning"), tr("Closing solvency")],
      [tr("Check A after 3 months"), tr("Above the warning day’s level")],
      [tr("Check B after 6 months"), tr("Above {0}%", grouped(g.p.solvency))],
    ],
    screen: "Solvency breakdown",
    meaning:
      "The first day you close at or below {0}% solvency triggers a single warning. Both deadlines run from that day.",
    inGame:
      "Missing either target costs you your licence. Once you pass check B, another close at {0}% or below ends the company immediately. Conduct audits follow separate rules.",
    related: ["Solvency", "Headroom", "Compliance"],
    keywords:
      "warning regulator licence check A check B waarschuwing vergunning",
  },
  {
    title: "Partner contracts",
    screen: Screen.Partners,
    meaning:
      "The purchase price is a one-off expense. Commission continues as you earn premiums. Compare both with the seller’s claims history and your analyst’s estimate.",
    inGame:
      "An accepted bid still needs your signature. Continuing agreements come up for renewal every 365 days. You have 30 days to agree new terms before the partner starts taking its business elsewhere at expiry.",
    related: [
      "Commission",
      "Delegated authority",
      "Run-off portfolio",
      "Gross and net",
    ],
    keywords: "due diligence boekenonderzoek onderhandelen negotiate",
  },
  {
    title: "Reinsurance renewal",
    screen: Screen.Reinsurance,
    meaning:
      "Cover starts in January and lasts one calendar year. Choose again each year. Prices and limits depend on your portfolio when cover starts.",
    inGame:
      "If the portfolio grows after January, a smaller share of each new claim may qualify. Late settlements still use the original contract. A year without cover resets the rate adjustment for that cover.",
    related: ["Event XL", "Annual stop-loss", "Annualised premium"],
  },
  {
    title: "Headquarters and time",
    values: (g, minutes) => [grouped(minutes), grouped(g.p.years)],
    screen: Screen.Country,
    meaning:
      "Compare the four gold capitals. Opening your HQ starts the clock at 1×. Press Space to pause. Each year takes {0} minutes at that speed. Your term is {1} years unless the company fails or is taken over.",
    inGame:
      "Your headquarters reaches all local prospects. Only the original capital grants its hiring and operating advantages. Regional offices expand access elsewhere.",
    related: ["Regional offices", "Market share"],
    keywords: "HQ pause clock speed speed controls spatie pauze klok",
  },
  {
    title: "Regional offices",
    table: () => [
      [tr("Office"), tr("Access"), tr("Build time")],
      ...officeNames
        .slice(0, 3)
        .map((name, i) => [
          tr(name),
          grouped(access[i] * 100) + "%",
          i === 0 ? "—" : tr("{0} days", grouped(constructionDays[i - 1])),
        ]),
    ],
    screen: Screen.Country,
    meaning:
      "Access is the share of local prospects you can reach for new direct quotes. Your headquarters reaches 100% in its own province. Offices elsewhere leave renewals and partner sales unchanged.",
    inGame:
      "A branch upgrades an existing sales office. Both cash and cumulative underwriting profit must cover the price. Investments → Office network shows payback and claims workload. Select a location in Country to order construction.",
    related: ["Underwriting result", "Market share", "Concentration"],
    keywords:
      "regional office branch expansion sales office regiokantoor verkoopkantoor uitbreiden",
  },
  {
    title: "Prices and renewals",
    screen: Screen.Products,
    meaning:
      "New prices and cover apply to new quotes and renewals. Pending applications keep their original terms. A low price can trigger a price war as your market share grows.",
    inGame:
      "Rivals and partners adjust rates for inflation and market cycles. Review replacement costs each January. Compare projected demand and loss ratio with actual results in Performance & loyalty.",
    related: [
      "Renewal rate",
      "Loss ratio",
      "Product licences",
      "Reputation and new customers",
    ],
  },
  {
    title: "Reputation and new customers",
    screen: Screen.Products,
    meaning:
      "When your price is close to the rival average, a reputation above 50 helps you win direct sales and renewals. Below 50 it costs you customers. This effect fades as the price gap grows and disappears at 15% in either direction.",
    inGame:
      "Market awareness campaigns bring uninsured households into the market. Reputation above 50 also makes these shoppers more likely to choose you. Local access still matters and rivals can win them too.",
    related: ["Renewal rate", "Campaigns and prevention", "Quarterly results"],
  },
  {
    title: "Applications and complaints",
    screen: Screen.Underwriting,
    meaning:
      "A Decline rule overrides Review. Applications under review wait up to seven days. An underwriter checks conditions automatically and sends overflow to the weekly batch.",
    inGame:
      "With no underwriter, flagged applications that would otherwise pass join the weekly batch from 5,000 policies. Customer service helps prevent complaints. Complaints from the past year increase audit risk.",
    related: ["Underwriting", "Compliance", "Reputation and new customers"],
  },
  {
    title: "Claim interviews",
    screen: Screen.Claims,
    meaning:
      "In an interview, compare the incident, the customer’s story and independent records. A receipt proves value. Check that the damage belongs to this customer. Save a turn for any proof the policy requires.",
    inGame:
      "Check quantities, prices and duplicate job numbers before spending a turn on an itemised bill. Use a survey to distinguish old damage from new damage. You can decline an excluded loss without accusing the customer of fraud.",
    related: ["Fraud", "Exclusion", "Claim reserve"],
    keywords: "investigate disputed bills bewijs betwiste facturen",
  },
  {
    title: "Legal handling and LexAid",
    screen: Screen.Workforce,
    meaning:
      "Claims checks cover first. Jurists then assess liability. In Workforce → Legal handling, compare the cost of outsourcing with hiring. Hybrid sends excess work to outside jurists. In-house keeps it in the queue, where delays can hurt reputation.",
    inGame:
      "Build Ticket system and then Legal advice desk. Spare jurist capacity can attract more direct liability customers. Keep LexAid claims and have the desk and a jurist in place 90 days before renewal. Check the shared case discount if your team can cover the work. Enter the offered cut under Distribution before you sign.",
    related: ["Liability", "Commission", "Partner contracts"],
  },
  {
    title: "Campaigns and prevention",
    screen: Screen.Campaigns,
    meaning:
      "Awareness campaigns attract shoppers. Your First Policy brings them in quickly. Discover the Value of Insurance boosts sales more and lasts longer. Prevention campaigns aim to reduce claims on policies you already hold.",
    inGame:
      "The prevention forecast subtracts campaign costs from estimated claim savings on today’s policies. History shows actual spending and observed losses. Country → Weather also offers three-day public alerts.",
    related: ["Campaign ROI", "Risk measure", "Reputation and new customers"],
  },
  {
    title: "Systems and maintenance",
    screen: Screen.Research,
    meaning:
      "Developers work through the backlog in priority order. Projects cost money when work starts. A failed test adds rework and pushes back the delivery date.",
    inGame:
      "Between projects, routine maintenance targets the system with the most technical debt for up to 14 days. A maintenance sprint lets you choose the system. Check 90 days of staffing data before cutting jobs after automation.",
    related: ["Instant settlement (STP)", "Workload", "Operating costs"],
    keywords:
      "R&D ICT technical debt technische schuld development ontwikkeling",
  },
  {
    title: "Quarterly results",
    screen: Screen.Claims,
    meaning:
      "The quarterly review in Claims & fraud covers handling and projected sales for the last eight quarters. Campaigns shows the estimated savings from prevention over the same period.",
    inGame:
      "Above 50, reputation fades each month and good service earns less credit. False flags, slow payments and long waits still hurt in full.",
    related: ["Campaign ROI", "Reputation and new customers", "Claims paid"],
  },
  {
    title: "Trading and interest rates",
    screen: Screen.Investments,
    meaning:
      "Buying bonds or shares increases the capital you must hold. Purchases must leave enough cash to meet the requirement after fees.",
    inGame:
      "In Market Pulse → Sector outlook, check the bank rate and sector news. A rate rise can lower the value of existing bonds and increase borrowing costs on shorts. In Ranked, place orders on the same day before the 90-day trading lock.",
    related: ["Bonds", "Short position", "Required capital", "Net profit"],
  },
  {
    title: "Decisions and emergencies",
    screen: "Game settings",
    meaning:
      "Routine requests appear beside Live news. If time runs out, the default response applies. An emergency pauses the clock for a response in The Daily Paper.",
    inGame:
      "Muted emergencies automatically use “Offer advice”. Game settings lets you unmute messages or cancel a repeating choice.",
    related: ["Headquarters and time", "Reputation and new customers"],
    keywords: "news paper krant nieuws",
  },
];
