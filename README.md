# PREMIUM

A real-time insurance simulation set in Valdoria. The game runs entirely in the browser. It uses React 19 for the management interface, Recharts for analysis and PixiJS 8 through @pixi/react for the country atlas. The engine is plain TypeScript.

## Reinsurance and concentration risk

Open **Management → Reinsurance** after issuing policies. Choose next January’s Event XL, annual stop-loss, both or neither. You can revise the selection until the first tick of the new year. Each contract runs for one calendar year and expires unless you schedule another. Review annual prices and limits before renewal. The quoted euro amounts track your book until inception. The Financial statement groups daily premiums and reimbursements under Operating costs → Reinsurance.

A motorway pile-up can hit multiple motor policies at once. Coordinated urban thefts can hit several products in one province. An epidemic can trigger cancellations across the travel book. Severe storms, floods and wildfires also produce more frequent and more expensive claims. XL pools the losses of each event. Stop-loss protects against a high total for the year after XL. See the [contract terms and balance tests](REINSURANCE.md).

## Seasonal claims

Expect more car collisions and household pipe damage in winter. Motorcycle accidents, bicycle damage and theft, and caravan collisions rise in the warmer months. Leisure travel has a February medical peak and a larger summer rush, with cancellations rising before departures. Commuter scooters vary less than touring bikes, and business travel stays steady. Contents burglary rises during holidays and darker months. Household fires and liability claims spike around Christmas and New Year.

The Data Room includes these patterns in expected claims. Prevention forecasts account for when a campaign reaches its audience. Annual pricing stays unchanged. Each object type and peril keeps its expected annual claim count and cost for a stable book with fixed risk factors. The [seasonal weights](src/engine/seasonality.ts) are game balance assumptions. Storms, floods, wildfires and theft waves retain their existing impact on affected sites and perils. Only days outside those events are reweighted. One-off incidents are drawn separately.

## Play

Use Node 22.12 or newer. Run `npm ci` and `npm run dev` and open the local Vite URL. The first visit opens company setup. Name the company and pick Ranked or Sandbox before choosing your headquarters on the atlas. Scroll to zoom, drag to pan, and click a city to compare locations. Opening an office starts the clock. Space pauses or resumes. Each year has 365 days and lasts 20 minutes at 1× with default settings.

Launch a product, hire a claims handler and watch the first renewals. A product can optionally carry a price factor per province, from −30% to +50% in 5% steps. Set it in the product editor or in the tariff table that opens when you click a settlement or province on the map. That table puts each line's priced location factor beside the last three years, so you can raise prices where tariffs lag. Like other terms, the factor applies to new policies and renewals. Rivals keep national rates, so demand in that province moves with it. Monitor capital and allow for salaries, office rent and open claims. The top bar shows available cash. Investments count toward total capital. The combined ratio measures incurred claims and underwriting expenses relative to earned premium. Pending claims affect performance before cash leaves the company. Click premium, incurred or costs in the sidebar to open the financial statement. Expand any line to see premium and incurred claims for each product, its own book and each partner book within it, or costs by category down to each team's salaries and each partner's commission. Earlier years are listed too.

In the data room, select any combination of products, provinces, channels, age groups and source books. Multiple choices in one filter include any of those choices. Policies must match every active filter. Choose **Split by** separately to compare groups within the selection. For example, filter to Car and Aurel, then split by channel. The key figures, chart, monthly table, scorecard and customer register follow the filters. Bars show monthly totals and lines show rolling three-month ratios. **Clear filters** restores the whole portfolio.

The analyst desk studies the selection. Select a bar or line to narrow it to that group. Follow-up leads retain the other filters. A filtered study can identify a concentration of excess claims but cannot attribute it to a particular object or peril. Select a single product and clear the other filters to investigate its object types, perils and risk measures. Older saves retain product history and start recording detailed combinations at the next monthly rollover.

The basic data warehouse splits by product and province and keeps twelve months on screen. The other splits, longer periods, the object type and peril deep dive, partner portfolios and the trend radar open with data warehouse projects.

Risk measures start locked; only the bundle discount is a free product switch. Analysts compare actual claims with the pricing basis and flag products whose claim frequency, average claim or loss ratio runs well above it. Point them at an area by selecting a bar, line or matrix cell. When a figure there is significantly high, ask them to find out why. A study costs data fees and analyst time and comes back with a lead to a deeper level (a product, object type or peril), a root cause, or a verdict of normal variation, a regional event or a portfolio-wide spread. A root cause unlocks the measures that address it: a lock, tracker or exclusion for a specific object type and peril, or proof of purchase and a waiting period for a broad excess. Measures become policy terms. New customers get them at once and existing customers at renewal, so frequency and claim size fall over the following year. Gold chart markers show when measures changed. Three analysts unlock the fraud map.

Research and development improves the four systems every company starts with: policy administration, fraud detection, enterprise architecture and the data warehouse. Developers (Product & ICT) set how many weeks of work fit in a quarter. At the start of each quarter the clock waits until you commit a roadmap or choose maintenance only; the first quarter is optional. Projects follow a progression graph and succeed or fail at the end of the quarter. The chance depends on developer skill, a staffed expert team, the system's technical debt and how full the quarter is booked. Booking up to 130% is allowed and lowers every chance. Delivered projects make teams faster, catch more fraud, keep staff and customers, or open data room features. A failed project costs its budget and adds debt, and its next attempt takes less work.

Each system has a quality, a data load and technical debt. More policies and archived records need higher quality, or the system slows down. Debt grows every quarter; spare developer weeks, delivered projects and refactoring reduce it. Debt and overload raise the chance of a disruption: no new customers, slow claims handling, no fraud checks, an offline data room, a workplace outage or a data breach with costs, complaints and lost reputation. External specialists halve the time left. Outages and slow systems lower staff satisfaction, and unhappy staff leave sooner.

Partners offer their portfolios during the year; an offer stays open for a few months. Each offer is a book of real households on one product line: LexAid (liability), StudyGo (student travel), Coast Guild (Saltmere homes), Veritas (its Brennick car book), Harbour Mutual (its contents book) and Velora (e-bike cover at checkout). Buying a book costs a purchase price and moves its policies into your register on the partner's terms, keeping their renewal dates. From then on they renew, claim, commit fraud and show in every chart like your own policies, tagged with the partner. Partners that keep distributing earn commission and sell to new customers; a carrier's run-off book moves to your own product at renewal, or leaves if you do not sell that line. A partner can also bind policies on its own rules (acceptance) and settle claims at its own speed and standards. Each service adds commission and takes work off your underwriters or handlers. Some offers dictate the services; for others you choose them and see the resulting commission. Analysts grade a partner's services during diligence, and a study on a partner's book tells you when the partner, not the product, causes the excess. Ending an agreement lets the book leave at its next renewals.

### Running a partner-only insurer

You can earn premiums without launching a direct product. A stronger reputation at the moment an offer arrives earns a higher premium tariff and a lower purchase price. Both stay fixed while you decide. Declined and expired proposals can return with new households on the next annual round. A signed distributor keeps its agreement until you end it. Once its last policies have left, the partner can return in a later round.

Claim amounts vary by partner, seed and year. Renewal tariffs follow broad inflation from year six, while local shocks still affect your results. After 90 days on a continuing agreement, choose **Partners & offers → Review performance**. Both diligence and reviews use analyst time and a Data Room study slot, and pause during a data outage. A review costs €30,000 at standard settings and takes 50% more analyst time than diligence before rounding.

The grade covers up to 12 calendar months, including the current partial month. It compares reported claims and allocated expenses with earned premiums. A is below 80%, B is 80% to under 95%, C is 95% through 100%, and D is above 100%. Check the loss and cost split, launch a targeted campaign, or change terms once within 180 days of a completed review. Another review becomes available after that window.

| Plan | Indexed premium | Retention change | Sales reach |
|---|---:|---:|---:|
| Standard | 100% | None | 100% |
| Restore margin | 118% | −7 percentage points | 70% |
| Grow the book | 94% | +4 percentage points | 135% |

Plans replace each other. Existing policies keep their original terms until renewal. The [partner simulations](PARTNER_MANAGEMENT.md) include a turnaround and a comparison across seeds.

## Prevention campaigns

Open **Management → Campaigns** to plan a voluntary intervention. The catalogue covers every insured product and includes eight cross-product initiatives. Search for a peril or start from an analyst alert or a signed partner's portfolio. You can target a partner even if you don't sell that line yourself. Choose the audience, duration, budget, subsidy limit and start date.

**Public awareness.** Once you have an office, you can advertise before launching the product. Ads reach the selected population across all insurers and uninsured households. A provincial ad stays local. A national ad reaches all four provinces. The product, peril and object type still control which risks change. A new customer receives the remaining benefit, even if they switch from another insurer. Both rivals account for reduced losses at their next price review and pass half the expected saving through in their normal rate quotes.

For awareness, the portfolio selection controls spending attribution and the savings you track. Switching portfolios never resets public fatigue. Ad costs depend on the target population, even with no policies. A standard eight-week national campaign covering all object types costs €500 upfront and €126 per week at the default population before research discounts. The campaign planner values current policies only. The product editor includes active and fading ads in its first-year claims forecast.

**Country → Map key → National awareness** shows year-to-date estimates by product and peril. Select a settlement for the province report. At year-end, compare published collisions, vehicle and bike thefts, burglaries and house fires with estimates of what would have happened without ads. The map, timeline and local records use the adjusted counts. Damage-only ads lower the cost of incidents without changing how many occur. Perils without a matching map layer appear in the awareness report.

The planner estimates avoided claims over the next year from launch, or the remaining game if shorter. It uses today's insured risks, contractual measures, emerging trends and overlaps with existing campaigns. Compare that estimate with the total cost. Customers can leave, new losses can emerge, and a campaign can still lose money. The forecast gives no monetary value to awareness, reputation, acquisition or retention beyond the modelled claims impact.

Campaigns start on a daily tick and recheck the book and available slots at launch. Setup is charged once. Communication costs accrue daily, with grants charged as redeemed. Cancellation stops new spending. For private interventions, existing policies receive protection as participation builds and lose it on leaving the target book. The effect halves at the interval shown and expires below 1/128 of its peak. Overlapping initiatives reduce remaining risk up to 40% for frequency and 35% for severity. Severe events receive only 35% of the usual intervention strength. Contract terms, premiums and claims already reported stay unchanged.

**Time your follow-ups.** Repeating the same initiative immediately after a complete run retains 25% of normal reach in the overlapping audience. After 26 weeks of rest it retains 62.5%, returning to 100% after 52 weeks. Every previous run recovers independently and the factors multiply. Cancelling before launch has no effect, and stopping early counts only the share delivered. A local campaign followed by a national one leaves the other provinces at full reach. Changing budget or duration does not reset fatigue. Check the planner's policy count, net estimate and **Preview full reach** date before committing.

Two slots are available initially. Employ two analysts and reach 25,000 policies for another. Seven research projects improve targeting, costs, forecasting, persistence, capacity and advance warning. Fading campaigns use no slots. The Overview and History tabs distinguish modelled savings from observed claims before, during and after the campaign. The statement groups spending under Campaigns and the product and partner reports allocate it to targeted policies.

See the [campaign playtest report](PREVENTION_PLAYTESTS.md) for all ranked challenges, sandbox stress tests and isolated trials of every initiative.

## Campaigns and local records

Ranked campaigns share a fixed world per duration and balance version. The Founder runs for five years on seed 36489 with a €1M target. The CEO runs for ten years on seed 91 with a €7M target. The Tycoon runs for twenty years on seed 501 with a €14M target.

Scores equal cumulative earned premiums less incurred claims and costs, plus investment results, rounded once to cents. Reinsurance premiums and recoveries are already included in costs. The office purchase reduces opening cash outside the profit ledger. Complete the selected term under official rules with earned premiums every year, active policies at close and positive cumulative underwriting profit before investment returns to rank. Recruitment costs seven days of salary and severance costs thirty. Consultants qualify after thirty days. Trading fees of 0.4% count as costs on each transaction. Purchases are capped at 35% of capital across equities, 15% per equity sector and 40% for bonds. Equities add 39% of market value to required capital in ranked games and 15% in sandbox. Bonds add 3% in either mode. The final audit covers outstanding evidence even during a cooldown. Each insider access day costs 1% of closing capital before the fine, capped at 30%. Thirty days across the campaign revoke the licence. Scores below target and negative scores still count. Ties favor the earlier finish. Sandbox offers custom seeds, presets and one to 25 years. Select a ranked card and switch to Sandbox to practice that challenge. Developer balance controls (Ctrl + Shift + B) are available during Sandbox play.

In all three ranked campaigns you can invest as soon as you open an office. You keep all gains and losses. Place all orders on the same day, then wait 90 days to trade again. Every 90 days from your last order and at the finish, the game automatically trims holdings above the capital limits. Sandbox keeps unrestricted trading dates.

Choose **Short** beside an unowned equity sector to profit from falling prices. Preview the margin and fees before confirming. **Cover** buys back one lot and **Exit** closes the entire position. Short exposure counts toward the 35% equity cap, with a 10% limit per sector and 15% overall. The regulator watches at 10% total. Shorts require 60% margin and cost 3% a year to borrow. The game can force a buyback during a trading lock. See [short selling and ranked playtests](SHORT_SELLING.md).

Click **Solvency** in the top bar to see capital divided by required capital, expressed as a percentage. Capital includes cash and the market value of bonds and equities. Required capital includes the operating minimum, the premium reserve, open claims and investment risk, less reinsurance credit. For example, a €100,000 ranked equity purchase reduces capital by the €400 fee and raises required capital by €39,000. The same bond purchase raises it by €3,000. Purchases must leave enough cash to cover required capital after fees. Market moves change both the value of your holdings and the associated risk charges. See the [ranked equity risk simulations](EQUITY_RISK.md) for all three campaign lengths.

The active company autosaves locally. Reloading pauses time. A run starts when an office opens. Starting over retires an active company after confirmation. Every finish, failure and retirement gets a separate read-only snapshot in IndexedDB. Open Company history to review or export the full state. Records stay in this browser profile and site origin. Clearing site data removes them. Pre-campaign saves remain playable and unranked.

To reproduce the challenge search, run these commands from the project root. They emit JSON lines and do not write to browser standings.

```sh
node --import tsx scripts/leaderboards.ts 17 42 91 238 501 777 991 1203
node --import tsx scripts/challengeSweep.ts 17 42 91 238 501 777 991 1203
node --import tsx scripts/challengeSweep.ts --short 8013 36489 257756 598106 748203 988675
```


### Price competition and service

Direct customers compare your price with the current average of the two rivals for that line. Regional adjustments, individual surcharges and eligible bundle discounts apply first. Reputation can shift the comparison within 10% of market. Its influence falls to zero at either edge. A quote at least 50% above market wins no direct applications or renewals, even with high loyalty. Existing contracts run to renewal. Separately priced partner agreements keep their own terms.

Products & pricing shows projected annual direct premium and the expected renewal rate for eligible quotes. A growing book needs enough handlers. With the default settings, each in-house claim still open after seven days costs €2 per day. After 30 days the daily reputation loss is 0.025 times the square root of the number of such claims, capped at 0.5 points per day. Clearing the backlog stops the daily loss. A late payment still carries its existing service penalty.

## Verify

```sh
npm test
npm run build
npm run preview
npm run sim -- --seed 42 --years 20 --strategy balanced --config balance.json
npm run sim -- --strategy all --runs 200 --out reports/batch
npm run sim -- --strategy all --sweep mh --out reports/hazard
npm run sim -- --strategy all --sweep mh,elasticity --out reports/grid
npm run playtest -- path/to/premium-42.json
node --import tsx scripts/rankedStress.mjs 5
npx tsx scripts/priceSweep.ts fixed 24 0,5,10,15,20,25,30,50 managed
npx tsx scripts/priceSweep.ts live 24 0,5,10,15,20,25,30,50 managed
```

The price sweep writes five-year results to `reports/price-response`. Its arguments are market mode, number of seeds, comma-separated markups in percent and strategy. `fixed` freezes competitors and starts with €30M so losses remain observable. `legacy` uses that setup with the earlier pricing and service rules. `live` uses normal capital and rival repricing. All modes hold your starting rates constant. The managed strategy studies alerts, adopts prevention measures and adjusts staffing every two weeks. Compare with `plain` (no studies), `lean` (one developer), `backlog` (one claims handler), `noFraud` (no fraud team or dedicated fraud projects), and `overstaffed` (five extra handlers). The net column deducts opening capital and unpaid claims from closing capital. Check the completion count before comparing averages.

A single strategy defaults to one run. All defaults to 200 seeds per strategy. Monte Carlo batches begin at the specified seed, then stride through 32-bit seeds using an odd golden-ratio multiplier to reduce correlations in the first few random draws. Replay any reported seed by passing it to a single run. Sweeps use the minimum, configured start, and maximum of each key. The command accepts one or two comma-separated keys. A grid runs all combinations and records results in `sweep.json`.

Each batch writes strategy JSON, annual CSV, `checks.json` and a standalone `index.html`. The six strategies are passive, fair, cheap, greedy, criminal and balanced. The seventh series, unchecked, follows fair with no fraud projects, fraud staff or repair-ring fix. The comparison measures loss-ratio differences. Individual bot rules and target definitions are in `scripts/sim.ts`.

Playtest records stay on the device. The browser writes a JSON file in its origin-private file system when supported. **Game settings → Export playtest telemetry** downloads a conventional file. The playtest command replays recorded actions in order, compares relevant outcomes with milestones, and reports time by screen, ignored cards, active risk measures, open analyst alerts, studies run, measures unlocked, projects delivered and system disruptions. Replay requires the same engine version. A single session cannot establish a population probability.

## Project structure

```
src
├── main.tsx      entry point
├── app           shell, navigation, dialogs, screen registry, global styles
├── features      one folder per area: its screens, components, helpers and CSS
├── components    UI shared by several features
├── stores        game store, saving, company archive
├── lib           formatting and screen IDs
├── engine        simulation rules, free of React and browser state
└── config        world, risk, event and system data
```

- Imports only point down this list. A feature never imports another feature: move shared code to `components`, `lib` or `engine`, or combine the features in `app`. `tests/architecture.test.ts` checks both rules.
- Import files directly. There are no barrel (`index.ts`) files.
- To add a screen, create its folder in `features`, add an ID and name in `lib/screens.ts`, then register it in `app/panels.ts` and `app/Sidebar.tsx`.
- Stylesheets sit beside their feature, but load only through `app/styles/index.css`. Keep that order, because later files override earlier ones.

The layout follows [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) and React's advice on [colocation and shallow nesting](https://legacy.reactjs.org/docs/faq-structure.html).

## Model and scope

- `balance.json` contains versioned tuning values, ranges and descriptions. `src/config` holds product and province definitions, object types, perils, risk measures and emerging claim trends (`risks.json`), response text, partner parameters and the systems and projects of research and development (`systems.json`). See [BALANCE_CHANGELOG.md](BALANCE_CHANGELOG.md) for experiments.
- Each of 20,000 sampled households represents a population group. Each sample has one focal line for quotes and annual renewals. Only a subset of its members is reachable by the startup. Each active register row groups identical contracts at the indicated annual price.
- The daily engine samples claim arrivals across the book, tracks policy experience, settles claims against handler capacity and applies regional and market events. Carrier deals accrue their simulated losses daily. Case signals are seeded investigative indices. They are distinct from the empirical paid-loss and fraud charts.
- Each household has one object type for its line, drawn from the seed. Claims pick a peril; object type and peril multipliers keep each line's calibrated average frequency and severity. Every game has three to five emerging trends, always including an e-bike theft wave in the first two years. The engine records a monthly cube per line (province, channel, age group, object type and source-book cells, plus object type × peril claims) and the commission per partner.
- `src/engine/systems.ts` holds the research and development rules. Project results and disruptions use their own random stream, separate from claims and demand.
- The store reads and writes compact agent state. Population traits are regenerated from the seed. City controls dispatch actions and map animation reads state. Daily ticks are light enough to run on the main thread.
- The [EIOPA combined ratio](https://register.eiopa.europa.eu/Publications/Insurance%20Statistics/SQ_Accompanying%20note.pdf#page=7) is 100 × (incurred claims + underwriting expenses) / earned premium. There is no ratio without earned premium. Investments affect profit separately. Terms are fixed through renewal and premium earns daily over 365 days.
- Following [Article 38 of Directive 91/674/EEC](https://eur-lex.europa.eu/eli/dir/1991/674/oj/eng), incurred claims equal cash paid plus closing outstanding claims less opening outstanding claims. The game assumes immediate notification, no reinsurance and a case reserve equal to the full estimated covered amount. Settlement releases the reserve in the open year. Claims handling expenses count once in costs. Partners with claims authority settle on their own schedule; their open claims hold a reserve until then.
- The game allocates shared costs consistently under [EIOPA allocation guidance](https://www.eiopa.europa.eu/qa-regulation/questions-and-answers-database/631_en). Each partner's commission goes to its own book and line. Lines split the other costs by insured policy-days, including expired and retired contracts. These allocation weights are simulation assumptions. The register shows active contracts only.
- Saves from versions before 0.10.0 are not read; they have no system state.
- A year-five median uses available year-five observations. The profit check counts all runs. The cheap share test compares first-year share with fair. The dominance test compares mean cumulative profit, capital, reputation and ethics. Shock survival is conditional on continuous adherence to the recommended buffer. Missing comparison cohorts are reported as insufficient data.
