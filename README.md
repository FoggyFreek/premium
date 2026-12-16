# PREMIUM

A real-time insurance simulation set in Valdoria. The game runs entirely in the browser. It uses React 19 for the management interface, Recharts for analysis and PixiJS 8 through @pixi/react for the country atlas. The engine is plain TypeScript.

## Reinsurance and concentration risk

Open **Management → Reinsurance** after issuing policies. Choose next January’s Event XL, annual stop-loss, both or neither. You can revise the selection until the first tick of the new year. Each contract runs for one calendar year and expires unless you schedule another. Review annual prices and limits before renewal. The quoted euro amounts track your book until inception. The Financial statement groups daily premiums and reimbursements under Operating costs → Reinsurance.

A motorway pile-up can hit multiple motor policies at once. Coordinated urban thefts can hit several products in one province. An epidemic can trigger cancellations across the travel book. Severe storms, floods and wildfires also produce more frequent and more expensive claims. XL pools the losses of each event. Stop-loss protects against a high total for the year after XL. See the [contract terms and balance tests](REINSURANCE.md).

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

## Campaigns and local records

Ranked campaigns share a fixed world per duration and balance version. The Founder runs for five years on seed 36489 with a €1M target. The CEO runs for ten years on seed 91 with a €7M target. The Tycoon runs for twenty years on seed 501 with a €14M target.

Scores equal cumulative earned premiums less incurred claims and costs, plus investment results, rounded once to cents. Reinsurance premiums and recoveries are already included in costs. The office purchase reduces opening cash outside the profit ledger. Complete the selected term under official rules with earned premiums every year, active policies at close and positive cumulative underwriting profit before investment returns to rank. Recruitment costs seven days of salary and severance costs thirty. Consultants qualify after thirty days. Trading fees of 0.4% count as costs on each transaction. Purchases are capped at 35% of capital across equities, 15% per equity sector and 40% for bonds. Investment reserves are 15% and 3% respectively. The final audit covers outstanding evidence even during a cooldown. Each insider access day costs 1% of closing capital before the fine, capped at 30%. Thirty days across the campaign revoke the licence. Scores below target and negative scores still count. Ties favor the earlier finish. Sandbox offers custom seeds, presets and one to 25 years. Select a ranked card and switch to Sandbox to practice that challenge. Developer balance controls (Ctrl + Shift + B) are available during Sandbox play.

Ranked investments use rolling 90-day commitments. Place all orders on the same day. Equity and bond limits also depend on premiums earned over the last 365 days (15% and 25% respectively). Each equity sector earns 40% of gains on the portion above 5% of those premiums at allocation and bears full losses. Automatic sales restore limits every 90 days and at the finish. Sandbox keeps unrestricted trading dates and the capital-based limits.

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
