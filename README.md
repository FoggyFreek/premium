# PREMIUM

Run an insurance company in Valdoria. Price eight kinds of cover, buy portfolios from partners and decide which risks to take yourself. The same seed gives you the same starting world, so you can replay a difficult year with different prices, staff or reinsurance.

PREMIUM is designed primarily for desktop browsers. Mobile layout is a lower priority.

The game opens in Dutch. Choose **English** in company setup or **Spelinstellingen** to switch languages. The browser remembers this preference separately from saved games. See the [localization guide](src/lib/locales/README.md) for the module catalogs and Dutch terminology.

[Playing guide](docs/PLAYING.md) · [Run simulations](#run-simulations) · [Simulation architecture](docs/SIMULATION.md) · [Coding guide](AGENTS.md) · [Balance history](docs/BALANCE_CHANGELOG.md)

## Run locally

Use Node.js 24 or 22.x (at least 22.12) with npm. Run these commands from the project root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The simulation runs entirely in the browser. No backend, account or API keys are required.

## Your first company

New to the game? Choose **Tutorial** on the company form for [31 short lessons](docs/PLAYING.md#tutorial).

1. Name the company and pick **Sandbox** for a custom seed, preset and term of 1–25 years, or pick a **Ranked** challenge below.
2. Open **Country → History** to compare local statistics and news from 1995 onward. Drag the map to pan, scroll to zoom and select one of the four gold capitals. Opening an office starts the clock in 2025. Press **Space** to pause or resume. At 1× a 365-day year takes 10 minutes by default.
3. Launch a line in **Products & pricing** and hire a claims handler in **Workforce**. You can also wait for **Partners & offers** and run the company entirely on acquired policies.
4. Watch **Claims & fraud** for a growing queue. In the top bar, open **Combined → Incurred** to see how open claims affect results before payment. **Solvency** shows how much capital you need to stay in business.
5. Hire an analyst. From day 30, if you have active policies on a product you sell and no unlocked measures, try **Data room → Analyst desk → Start review**. The first review unlocks proof of purchase on your largest eligible line.
6. Open **R&D**, hire developers and queue projects. Drag waiting projects to reorder them. The Daily Paper announces deliveries and unlocks. The clock also waits for newspaper editions, emergency responses and audit notices. Check for an empty team if play stops after a resignation.

On compact screens, open **More** for the full menu. Open **Game settings → [Field guide](docs/PLAYING.md#field-guide-and-achievements)** to look up insurance terms, KPI formulas and game rules. **Kit replays** brings back the screen introductions.

## Company logo

Pick one of 12 two-color logos when you found a company. Each starts with its own preset colors, and you can change both. Your logo appears in the header, **Company history** and local leaderboards. It has no effect on play, and shared scores leave it out.

## Ranked challenges

| Challenge | Term | World seed | Goal |
| --- | ---: | ---: | ---: |
| The Founder | 3 years | 36489 | 1,000+ active policies or 501+ with underwriting profit above €750,000 |
| The CEO | 7 years | 91 | €12 million |
| The Tycoon | 15 years | 501 | €90 million |

Finish the official term, earn premiums every year and make a positive cumulative underwriting profit before investments. The Founder requires at least 1,000 active policies at the finish, or at least 501 if cumulative underwriting profit exceeds €750,000. The CEO and The Tycoon require at least one. A company with an investment loss can qualify even if its net profit is negative.

**Ranked score = final ethics + final reputation**, up to 200 points. Both ratings round to the whole numbers shown on screen before addition. Within a term and balance version, a higher total always wins. Cumulative net profit including investments breaks ties, then the earlier local finish or global submission wins.

To practise The Founder, select its ranked card, switch to **Sandbox** and click **Practice 3y challenge**. The practice button copies the selected seed and term and enables [ranked product licences](docs/PLAYING.md#product-licences). You can turn licences off again before starting. Sandbox keeps its own trading and capital rules. In development, **Ctrl+Shift+B** opens balance controls during an unfinished Sandbox run.

### Sharing scores with friends

Choose **Share score** after a qualifying finish or open **Leaderboards → Global** to submit an archived result from the current balance version. Enter a nickname once per browser. Anyone with the game link can see the top 100 runs for each term and version. Click **Refresh** to see new scores. **Local** still works offline.

Sharing is optional. It sends the run ID, nickname, company name, term, version, financial totals, final ethics and reputation, and the list of decisions you made. Each run can be posted once. Saves and telemetry stay on your device. Nicknames are unverified.

A new score says **Not checked yet** and has no rank. A [scheduled check](#checking-shared-scores) replays the decisions from the official start. The replay determines both ratings and net profit. Runs that can't be reproduced leave the board. The decisions are deleted once a replay succeeds. Older global boards without ratings show dashes and keep their profit order.

Ranked play requires a connection. The game checks the live balance on load, on return to a tab, on reconnect, every minute, before starting a ranked company and before its final day. A changed balance pauses ranked play until reload. Compatible older saves can continue outside the rankings with their original challenge restrictions. Start a new company to compete on the new balance.

## Playing guide and experiments

| What you want to do | Guide | Playtests and examples |
| --- | --- | --- |
| Choose a location and interpret the map | [Country and history](docs/PLAYING.md#country-and-history) | [Three seeds, 1,000 histories and 192 first-year trials](docs/research/ERAS.md) · [Starting history](docs/research/HISTORY_IMPACT.md) · [Regional risk](docs/research/REGIONAL_RISK.md) |
| Price cover and keep claims moving | [Products and claims](docs/PLAYING.md#products-and-claims) | [Two-product strategy](docs/research/LEAN_RANKED.md) · [Ranked playbook](docs/research/RANKED_PLAYBOOK.md) |
| Manage people, research and decisions | [Running the company](docs/PLAYING.md#running-the-company) | [Workforce trials](docs/research/HR_TRIALS.md) · [Emergency decisions](docs/research/RANKED_EVENTS.md) |
| Investigate losses and prevent repeat claims | [Data room](docs/PLAYING.md#data-room) · [Prevention campaigns](docs/PLAYING.md#prevention-campaigns) | [Campaign trials](docs/research/PREVENTION_PLAYTESTS.md) |
| Run a partner-only insurer | [Partners and reviews](docs/PLAYING.md#partners-and-reviews) | [Partner trials](docs/research/PARTNER_TRIALS.md) · [Turnaround](docs/research/PARTNER_MANAGEMENT.md) · [Ten years with Coast Guild and Velora](docs/research/PARTNER_CEO.md) |
| Protect capital and invest | [Financial statements](docs/PLAYING.md#financial-statements) · [Reinsurance](docs/PLAYING.md#reinsurance) · [Investments](docs/PLAYING.md#investments) | [Treaty tests](docs/research/REINSURANCE.md) · [Equity risk](docs/research/EQUITY_RISK.md) · [Short selling](docs/research/SHORT_SELLING.md) |

The reports describe specific seeds and balance versions. Check [balance.json](balance.json) for the current ruleset version. Longer strategy guides are available in [English](docs/guides/PREMIUM%20Strategy%20Guide.pdf) and [Dutch](docs/guides/PREMIUM%20Strategiegids%20NL.pdf).

## Saves and replay

The [current save format](src/stores/save.ts) is 14. Companies saved in this format can continue after the daily loop refactor. On load, the game removes active saves and decision logs from earlier formats. Finished-company history, achievements and preferences remain available. Replay uses the current simulation rules.

The active company autosaves in this browser and reloads paused. Starting over after opening an office retires that company after confirmation. **Game settings → Company history** lets you review finished, failed and retired companies and export a read-only snapshot. An archived company cannot resume play.

Saves and local standings belong to the browser profile and site origin. A different port, including Vite's preview port, has separate storage. Clearing site data removes local records but leaves shared scores online.

For a reproducible playtest, choose **Game settings → Game details → Export playtest telemetry**. Use that download with the matching engine version, replacing the example path below.

```sh
npm run playtest -- path/to/premium-42.json
```

Replay applies decisions in order and reports screen time, responses, studies, projects, audits and financial milestones. The full company export has a different format.

## Development

Run `npm run analyze:unused` to find unused files, exports and dependencies. Run `npm run lint` to check the code with Oxlint.

### Leaderboard storage

On Node 24 or 22.13+, `npm run dev` serves the score API using SQLite in `reports/scores.sqlite`. Two browser profiles on the same dev server share this test board. Node 22.12 requires the experimental SQLite flag for the board. The static preview has no API.

For Cloudflare Pages, create a D1 database once with `cf d1 create --name premium-scores`, then run `cf d1 migrations apply <database-id>` from the repository root. Bind that database as **SCORES** in the production configuration of **premium-inc** before deploying. Leave previews unbound or use a separate test database. The [Pages Function](functions/api/scores.ts) handles only `/api/scores`. Without a binding the global board reports that it is unavailable.

Apply new files in [migrations](migrations) before deploying the code that needs them. Version 0.68.0 needs `0002_runs.sql`. Version 0.100.0 adds the ratings and ranking index in [0003_conduct.sql](migrations/0003_conduct.sql). The development SQLite board migrates itself.

### Checking shared scores

Set the same random **VERIFY_TOKEN** secret in Cloudflare Pages production and GitHub Actions. The [verification workflow](.github/workflows/verify-scores.yml) is scheduled every five minutes on master. Scheduling delays are possible. Empty queues need no checkout. Before publishing a balance change, run the workflow manually on master and wait for success. Check the Actions log if a score stays pending.

For manual checks, run from a clean checkout with the matching balance. Use `--all` with full Git history to include late submissions on previous balances. The checker loads the matching simulation from first-parent history into `reports/`. Keep version numbers unique across different rulesets.

```sh
VERIFY_TOKEN=... node --import tsx scripts/verifyScores.ts https://premium-inc.pages.dev --dry   # report only
VERIFY_TOKEN=... node --import tsx scripts/verifyScores.ts https://premium-inc.pages.dev
```

Without an address the script uses the dev server, which reads the same variable. Both modes check the full queue in batches of five. Only pending runs for the current balance version count toward the 500-run limit. Sharing stops when the queue is full, so check scores regularly.

[Invalid settings](src/engine/validAction.ts) fail before the replay starts. A decision the engine refuses during replay also disqualifies the run. Browsers may round `Math.log` and similar functions differently in the last digit, so the replayed profit counts even if the submitted total differs. Rejected scores stay hidden and their IDs remain reserved. The database keeps the decisions of the 50 most recently submitted rejected runs for manual review.

### Project layout

Start with [the daily loop](src/engine/tick.ts) to see what runs in a day. The [simulation guide](docs/SIMULATION.md) explains why the order matters, where to change state and how to check replays. [AGENTS.md](AGENTS.md) covers import boundaries, adding decisions and screens, save compatibility and tests by system.

- [src/engine](src/engine) contains simulation state, actions and daily rules. [src/config](src/config) defines the world, risks, events and research projects. [balance.json](balance.json) holds tuning values and ranges.
- [src/stores](src/stores) connects the simulation to the browser clock, React subscriptions, autosave and the company archive.
- [src/app](src/app) assembles the React 19 shell from [features](src/features) and [shared components](src/components). The atlas uses PixiJS 8 via `@pixi/react` and charts use Recharts.
- [tests](tests) covers engine behavior, persistence, architecture and UI. [scripts](scripts) contains bots, simulations and replay tools.
- [docs](docs) holds the playing guide, balance changelog, strategy guides, research reports and design reviews. [design](design) holds runnable UI prototypes.

| Command | Purpose |
| --- | --- |
| `npm test` | Run all `tests/*.test.ts` with the Node test runner and tsx. |
| `node --import tsx --test tests/engine.test.ts tests/save.test.ts` | Run selected test files. |
| `npm run build` | Type-check the project and create the production bundle in `dist/`. |
| `npm run preview` | Serve the last production build locally. |

## Run simulations

For a quick check, run one bot for up to a year and open `reports/smoke/index.html`. The second command compares a three-year ranked reference run with the same bond strategy in each of the four capitals. Neither command changes browser standings.

```sh
npm run sim -- --seed 42 --years 1 --strategy balanced --out reports/smoke
node --import tsx scripts/rankedStress.mjs 3 fixedbonds
```

### Check the balance

```sh
npm run balance:3
npm run balance:7
npm run balance:15
```

[Each check](scripts/balanceCheck.mjs) plays an idle and an engaged company on the same 12 seeds and compares them with a saved baseline. In The Founder, both companies use the player's market forecast to select the same opening pair. Allow about 10 seconds for three years, 30 for seven and 75 for fifteen on 16 threads. The first run saves the baseline. Add `-- --save` to replace it or `-- --set rent=0.12` to try a balance value. The command fails if an idle company wins, or if the engaged one never wins or doesn't beat idle on average and on most seeds. See the [coding guide](AGENTS.md#balance-checks) for details.

### Benchmark a ranked challenge

Use the full benchmark to compare strategies in depth. Use the balance checks to validate a change.

```sh
node scripts/bench.mjs
node scripts/bench.mjs --years 7
node scripts/bench.mjs --years 15
```

[Each benchmark](scripts/bench.mjs) runs its [strategies](scripts/benchStrategies.mjs) on the official seed and 23 more. Each term keeps its own reference and reports in `reports/`. Allow several minutes for a full run.

| Challenge | Years | Strategies | Official seed | Target | Reference | Full timeline |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| The Founder (default) | 3 | 59 | 36489 | 1,000+ policies or 501+ with underwriting profit above €750,000 | `bench3-last.json` | `benchmark3.html` |
| The CEO | 7 | 12 | 91 | €12M | `bench7-last.json` | `benchmark7.html` |
| The Tycoon | 15 | 14 | 501 | €90M | `bench15-last.json` | `benchmark15.html` |

Use `node scripts/bench.mjs --years 15 --keep --only "Integrated, none|cost watch|year 12"` to compare routine management with extra severity studies from year four and a response from year twelve. Both year-twelve strategies commission studies and call outside specialists only for breaches and ransomware. One also stops paid reviews while continuing partner renewals and negotiation.

To refresh all three-year timelines on the official seed without changing the comparison reference, run `node scripts/bench.mjs --keep --seeds 1` and open `reports/benchmark3.html`. The report works offline in English and Dutch. Each strategy pairs financial results with staffing. Hover over a month to compare it across charts, or select one strategy and expand its yearly figures and events.

The console shows the official seed's **score /200** for every qualifying finish. In the JSONL results, `rankedScore` is null for ineligible runs, including revoked licences. The profit comparisons still include those runs.

Both longer terms start with the same four strategies. **HQ only** is the baseline. **Expansion after capacity review** checks staffing and payback quarterly. **Direct, targeted campaigns** combines research-based pricing with prevention and skips partners. **Liability, LexAid and training** negotiates partner fees, keeps claims and funds staff training. The three-year benchmark includes all four. Run `node scripts/bench.mjs --keep --seeds 72 --only "Direct, history"` to compare direct sales with alternating awareness campaigns and each campaign on its own dates.

Run `node scripts/bench.mjs --keep --only "Motor pair"` to compare seven Car and Motorbike strategies alongside HQ only. Each starts in Brennick with the editor's included modules, 105% of base price and 85% cover. The idle control stops there. The others keep at least one employee in HR, Claims, Underwriting, Data analysis, Customer service and ICT. After 14 consecutive days of overload they hire again, allowing 14 days between hires per team. ICT queues Policy automation, Ticket system, Digital claims intake and Customer portal. Prevention checks campaign payback every 28 days. Pricing reviews tariffs twice a year, starting at launch. None buys partner books, trades or expands.

Compare **Direct, targeted campaigns** with the three early ICT strategies using `node scripts/bench.mjs --keep --only "Direct, targeted campaigns|Early ICT"`. Efficiency starts with tickets and policy automation, then digital claims intake. Data prioritizes the claims data mart, customer and channel view, historical archive and early-warning models. The mixed strategy starts with tickets, the data mart, automation and the customer view. Each returns to the general backlog after those projects finish. Focus or tap a monthly marker to see completed ICT projects and risk measures added or removed.

Ranked bots launch the first two products in their list and add the rest in order as licences become available. Set `openingPair` to put two product indices first, as in **Licensed, car and bike** (`"02"`). Idle strategies take no further actions.

Run `node --import tsx scripts/partnerOrigins.ts` to compare the first offers from all six sellers across seeds 1–50. The simulation checks each book against live rivals on the day it arrives. Run `node --import tsx scripts/partnerDemand.ts` to compare StudyGo sales and renewals across seven tariffs on the same seeds. Use `node scripts/bench.mjs --keep --only "Sales offices"` for three-year companies. **Sales offices, demand review** weighs projected renewals and applications against the estimated margin of each plan. **Sales offices everywhere** chooses plans from past combined ratios.

Run `node scripts/bench.mjs --keep --seeds 48 --only "history four|managed|integrated, none"` for a three-year comparison. A quoted pipe separates name filters. All strategies play the same seeds. The win percentage uses all challenge conditions. Net losses count companies finishing below zero profit.

**History four** picks the four products with the lowest average ratio of Brennick to national risk rates over the last three published years. Each starts at 105% of the opening tariff with 85% cover and the editor's included modules. The idle bot then takes no actions. The fixed-price bot manages staffing, systems, claims and investments. The research bot also studies claims, reviews prices and targets prevention. **Managed, history four** adds the full operating strategy below, including partner books across all lines. **Managed, fixed without studies** uses all eight direct products and keeps the same management strategy while skipping Data room studies and tariff reviews.

**Market outlook** (`lines: "outlookFour"`) chooses one product at a time, up to four. At launch and each new licence, it compares unsold products in the editor at the current market price with 85% cover. It adds half the forecast percentage change in market rates times expected premium to annual contribution, assuming rates move gradually. It uses the next year or the remaining term, whichever is shorter, and ignores the forecast when fewer than 30 days remain. The usual research review then sets the selling price.

Run `node scripts/bench.mjs --keep --seeds 1 --only "history four|market outlook"` to compare the research, settlement pricing and managed variants on the Founder seed. The Saltmere pair also changes headquarters. Both review staffing every 14 days. The workload alert variant adds at least one claims handler when the team has been overloaded for two consecutive weeks. In `reports/rank-bench3-official.jsonl`, each entry in `decisions.outlook` lists the decision day and ranked options, with the selected product first.

Run `node scripts/bench.mjs --keep --seeds 1 --only "Saltmere with workload alerts|Conduct,"` to compare both **Conduct** variants with their Saltmere control on the Founder seed. If the regulator is clear at the start of year two, both bury exclusions. One adds misleading sales and the other refuses valid claims. A warning ends the illegal practice. After a warning, reaching regulator step two or half the fresh complaint threshold also ends hidden exclusions. The variants record accepted rule changes in `decisions.conduct` and completed audits in `auditReports`. Compare `complaints`, `conductComplaints`, `rumours`, `ethics`, `rep` and `fines` alongside profit.

Run `node scripts/bench.mjs --keep --only Integrated` to compare four insurers with identical operating decisions at launch. They sell all eight lines, review expansion, negotiate partner books, use hybrid legal services, screen applications, train staff, research prices, develop systems, respond to claims and events, run campaigns and trade on market advice. From year two they renew either catastrophe excess of loss (XL, 6% retention), aggregate stop-loss (95%), both covers or neither. The results count years with bound treaties. Each JSONL row records quoted premiums and incurred recoveries by treaty.

Run `node --import tsx scripts/rankedLab.mjs treaties` to test every combination of available retentions and stop-loss thresholds on the three official seeds. The 48 runs in `reports/rank-treaties.jsonl` include the uninsured control for each term.

The 7- and 15-year benchmarks also pair HQ and expansion with **annual inflation** variants. Each January these bots adjust opening direct prices by general inflation since launch. This keeps whole-euro rounding from accumulating. Compare them with their fixed-price counterparts to see the effect on sales volume and underwriting profit. Research-based strategies already use market quotes, and partner books have their own indexation.

Open **Yearly figures and events** in a benchmark timeline to compare economic periods, annual inflation and price and wage indices alongside premiums and claims. Both indices start at 100. The seed fixes the economic path for every strategy on that world. Older timelines without economic data still show their original figures.

Run `node scripts/bench.mjs --keep --only liability` to compare [liability specialists](docs/PLAYING.md#running-a-liability-specialist). These companies can stay direct or sign LexAid. The comparisons cover who handles claims, the Legal advice desk, negotiated fees, training and headquarters location. Use `--only outsourced` to compare paying LexAid's asking price with negotiating while using outside jurists.

The table compares profit on matching seeds with the first strategy and your last run for that term. It also reports median underwriting profit, final policies, how many companies built offices and the median first order day among those that built. The Founder counts every qualifying business as a win. The longer benchmarks also require reaching their [net profit targets](src/config/challenges.ts). Only the official world can submit a ranked score. See [the balance notebook](docs/BALANCE_CHANGELOG.md) for results and [strategy settings](AGENTS.md#configure-strategies) to add a comparison.

`--seeds 8` gives a quicker, rougher answer, `--only branches` runs the baseline and matching strategies, `--set rate7=70` overrides a balance value, and `--keep` holds the reference while you try several changes.

Each run writes `timeline3.html`, `timeline7.html` or `timeline15.html` in `reports/`, showing money, combined ratio, milestones and workforce by month on the official seed. Runs without `--only` or `--set` also refresh the full timeline listed above. To draw other runs, add `--timeline` to a `scripts/rankedLab.mjs` batch and pass its `.jsonl` to the [timeline builder](scripts/timeline.ts), with `--top 5` or `--match text` to narrow it. The builder also accepts saved playtests. In your own bot, call [`tracer(g)`](scripts/timeline/trace.ts), then `trace.day()` after each tick.

The generic simulator uses [bot strategies](scripts/strategy.ts) and [balance checks](scripts/sim.ts). `--years` caps the days simulated. The configured term still controls end-of-game rules. Each output directory receives strategy JSON, annual CSV, `checks.json` and `index.html`. Use a fresh `--out` path to retain prior results.

<details>
<summary>Batch runs, price sweeps and ranked challenge searches</summary>

```sh
npm run sim -- --seed 42 --years 20 --strategy balanced --config balance.json --out reports/seed42
npm run sim -- --strategy all --runs 200 --out reports/batch
npm run sim -- --strategy all --runs 2 --sweep "mh,elasticity" --out reports/grid
npm run sim:prevention
npm run sim:initiatives
```

A single strategy defaults to one run. **`--strategy all` defaults to 200 seeds per strategy**, or 1,400 runs per setting across passive, fair, cheap, greedy, criminal, balanced and the unchecked fraud control. Start with a low `--runs` count. Batches spread seeds across the 32-bit range. Pass a reported seed to a single run to reproduce it. Sweeps try the minimum, start and maximum of one or two keys and write `sweep.json`. Both prevention scripts write under `reports/prevention/`.

Read the eligible sample for each check. Year-five ratio medians use available ratios, while the profitability check counts early failures. Shock survival considers fair runs that experienced a shock and maintained the buffer. Missing comparisons appear as insufficient data.

```sh
node --import tsx scripts/priceSweep.ts fixed 24 "0,5,10,15,20,25,30,50" managed
node --import tsx scripts/priceSweep.ts live 24 "0,5,10,15,20,25,30,50" managed
```

The [price sweep](scripts/priceSweep.ts) takes market mode, seed count, percentage markups and strategy. It holds starting rates constant for five years. `fixed` freezes rivals and starts with €30M and `live` uses normal capital and repricing. Compare `managed` with `plain`, `lean`, `backlog`, `noFraud` or `overstaffed`. The net column deducts opening cash and unpaid in-house claims from closing capital. Check completion counts in `reports/price-response/` before comparing averages.

Two scripts measure whether reading the market pays. The [market landscape](scripts/marketLandscape.ts) reports how much of the best estimated contribution one memorised price or product pair keeps across worlds. The [economy lab](scripts/economyLab.ts) plays whole games with a fixed plan, a market follower and a player who compares products each quarter. `--set key=value` overrides balance settings.

```sh
node --import tsx scripts/marketLandscape.ts --seeds 24 --from 7001
node --import tsx scripts/economyLab.ts --runs 12 --from 90210 --years 10
```

The original challenge search prints JSON lines. These are larger experiments.

```sh
node --import tsx scripts/leaderboards.ts 17 42 91 238 501 777 991 1203
node --import tsx scripts/challengeSweep.ts 17 42 91 238 501 777 991 1203
node --import tsx scripts/challengeSweep.ts --short 8013 36489 257756 598106 748203 988675
```

</details>
