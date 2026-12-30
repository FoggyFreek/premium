# Working on PREMIUM

A browser insurance-company game. The UI, replay and bots share one mutable, seeded TypeScript simulation (React 19, Vite 7, PixiJS 8, Node test runner).

- [Setup and experiments](README.md)
- [Game rules](docs/PLAYING.md)

It is a game: when realism and fun conflict, choose clear choices and player levers over strict real-world accuracy.

Keep visible text in the game UI to a minimum. Always prefer stats and icons over prose. Separate items with spacing, rows or columns. Never use a middle dot (`·`) as a separator. Use (i) buttons and hover tooltips for explanations. Make tooltips available on keyboard focus and tap too.

## Commands

Use Node 24 or 22.x (22.12+).

```sh
npm ci                                                    # fresh checkout
npm run dev -- --host 127.0.0.1 --port 5288 --strictPort   # local game
node --import tsx --test tests/engine.test.ts tests/save.test.ts   # quick regression check
node --import tsx --test tests/<name>.test.ts             # one focused test file
npm test                                                  # all tests
npm run build                                             # tsc --noEmit + vite build
npm run balance:3                                         # quick balance check, also balance:7 and balance:15
node scripts/bench.mjs                                    # full strategy benchmark, see below
npx prettier --write <touched files>                      # format only what you changed
```

Don't run `npm run format`, which rewrites all of `src`, `scripts` and `tests`. Generated output belongs in `dist/` or `reports/`.

## Launch the game

When asked to launch PREMIUM, open the game in a visible desktop browser and leave it running.

1. Reuse this checkout's Vite server if it's already running. Otherwise run the local game command above from the project root in a long-lived session. On Windows with restricted networking, request `require_escalated` for the loopback server and readiness check on the first attempt so the browser can reach it. If another project owns port 5288, choose a free port and use it throughout.
2. Check the URL printed by Vite. In PowerShell, `(Invoke-WebRequest -Uri 'http://127.0.0.1:5288/' -TimeoutSec 5).Content` should contain the PREMIUM title and `/src/main.tsx`.
3. Open that URL once and verify that company setup or the saved game appears. A cold start can outlast the first navigation timeout. Check the same tab before retrying. Keep the tab open for the player and share the URL.

## Definition of done

- **Code:** focused tests for the system you touched (see the system map below), then `npm test` and `npm run build` both pass.
- **Balance or simulation:** also run the [balance check](#balance-checks) for each affected term, all three when unsure. Every rule must pass. Report the change from the baseline.
- **UI:** check the change in a real desktop browser against `npm run dev`, in Dutch and English. Desktop first; mobile only when it is in scope.
- **PixiJS map:** check zoom drift at `/tests/map-performance.html` in a foreground Vite tab.
- **Atlas artwork and labels:** compare the vector and WebP layers at 1×, 2×, 4× and 6× in [the reference page](tests/atlas-reference.html) on Vite (add `?lang=en` for English). In Country, check that closing the guide fills the available width and enlarged text stays legible.
- **Docs only:** check links and any commands you changed.
- Report anything you couldn't verify.

## Boundaries

- **Always:** send player decisions through `dispatch`. Keep previews free of side effects. Update the Dutch catalog with every English string.
- **Ask first:** removing older save-restore helpers wholesale, changing ranked challenge rules, and anything that pushes or deploys.
- **Never:** force-push, mutate `republic(seed)` output, change random stream IDs or draw order without replaying fixed seeds, or import React, storage or timers in `engine/`.

## Architecture

Inside `src/`, a file may import from its own layer or any layer to its left. Features cannot import sibling features. Put shared UI in `components/` and compose features in `app/`. [`tests/architecture.test.ts`](tests/architecture.test.ts) enforces this.

`config ← engine ← lib ← stores ← components ← features ← app` (entry `main.tsx`)

- **Engine modules:** runtime imports inside `engine/` never form a loop, and the same test enforces it. Import shared helpers from where they live: `core` (config, randomness), `formulas` (pricing and claims maths), `state` (read-only questions about a game), `systemStatus`, `posting` (news, money, reputation), `policies`, `settlement`, `partnerReach` and `partnerAgreements`. `model`, `actions`, `systems` and `partners` re-export them for code outside the engine. Use `import type` for types from `model`.
- **New player action:** extend `Action` in `engine/model.ts`, route it through `act` (`engine/actions.ts`) to the system that validates and applies it, describe it in `engine/journal.ts` and give it a shape in `engine/validAction.ts`. `act` returns whether it accepted the decision, and a refusal must leave the game untouched. Components read `useGame()` and call `dispatch` in `stores/game.ts`, which logs, acts, notifies and autosaves. Refused decisions stay out of the timeline and replay log.
- **Browser day:** `stores/day.ts` plays one day and lists the reasons to stop, without a clock, storage or screen. The timer and the player's screen stay in `stores/game.ts`.
- **Store tests:** set up jsdom before importing `stores/game.ts`. Importing it loads saves and starts the clock. Browser pauses and the unattended `tick` defaults are separate paths, so test each.
- **Tutorial:** a lesson is a scripted company plus steps in `lib/tutorial/lessons.ts`. `visitCompany` parks the player’s own game, so nothing in a lesson may save, archive or award. Each step needs a `solve`, `click`, `visit` or `days` so the tests can finish it. A new player feature needs a lesson or a step. After changing a lesson, the simulation or `balance.json`, run `node --import tsx scripts/tutorialDatasets.ts` to refresh the outcome charts in `config/tutorial.json`. `minimumGain` in `tests/tutorial.test.ts` sets the least each charted lesson must gain. When one falls short, strengthen the lesson before lowering its number.
- **New screen:** append a stable ID and label in `lib/screens.ts` (sessions and telemetry depend on them). Then update `app/panels.ts`, `app/Sidebar.tsx`, `features/learning/lessons.ts` and `tests/navigation.test.ts`. Load colocated CSS through `app/styles/index.css`, keeping its order.
- **Map rendering:** when the fixed geography or artwork through the rivers changes, regenerate `src/features/map/terrain.webp` from the reference page's terrain export using the encoder settings in [its source](tests/atlas-reference.html). Check the displayed grain seed against `grainSeed` in `atlas.ts`. Roads, translated labels and paper grain are drawn at runtime. Run `atlas`, `labelLayout`, `mapSelection` and `demographics` tests.

## System map

Modules are `src/engine/*.ts`. Tests are `tests/*.test.ts`.

Read [the simulation guide](docs/SIMULATION.md) for daily stage order, state ownership and replay checks. [tick.ts](src/engine/tick.ts) orders the stages. [model.ts](src/engine/model.ts) combines fresh state from each system into one flat `Game` to preserve the save format.

| System                    | Start here                                                                | Focused tests                                                      |
| ------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Atlas and history         | `geo`, `republic`, `eras`, `eraResearch`, `eraContext`                    | `statistics`, `eras`, `eraResearch`, `eraContext`, `historyReplay` |
| Perils                    | `risk`, `localRisk`, `seasonality`, `regionalEvents`, `concentration`     | `localRisk`, `seasonality`, `concentration`                        |
| Weather and events        | `weather`, `temperature`, `events`                                        | `weather`, `decisions`                                             |
| Shared engine helpers     | `core`, `formulas`, `state`, `posting`                                    | `architecture`, `engine`, `refusals`                               |
| Products and pricing      | `productResearch`, `coverage`, `moduleBook`, `underwriting`               | `pricing`, `regionalPricing`, `coverage`, `specialist`, `demand`     |
| Applications and partners | `policies`, `renewals`, `partners`, `partnerOrigins`, `partnerReach`, `partnerDeals`, `partnerAnalysis` | `underwriting`, `partners`, `partnerOrigins`, `partnerDemand`, `partnerUI`, `accounting` |
| Claims and disputes       | `claims`, `settlement`, `assessment`, `interviews`, `interviewImpact`     | `claimStreams`, `coverage`, `interviews`, `interviewUI`            |
| Accounts and treaties     | `accounts`, `performance`, `statement`, `reinsurance`, `review`           | `accounting`, `statement`, `reinsurance`, `performance`            |
| Data room and studies     | `studies`, `analytics`, `cohorts`, `triangle`, `recommendations`          | `analytics`, `filters`, `triangle`, `dataRoom`                     |
| Prevention campaigns      | `initiatives`, `prevention`, `awareness`, `impact`                        | `prevention`, `awareness`, `impact`                                |
| Staffing                  | `workforce`, `hr`, `growth`                                               | `hr`, `resignations`, `workforce`, `backlog`                       |
| R&D and outages           | `systems`, `systemStatus`, `../config/systems.json`                       | `systems`                                                          |
| Trading and news          | `investments`, `markets`, `allocation`, `marketNews`                      | `markets`, `shorts`, `allocation`, `paper`                         |
| Conduct and audits        | `regulation`, `audit`, `posting`                                          | `audit`, `decisions`                                               |
| Companies and rankings    | `campaign`, `validAction`, `../config/challenges.ts`, `../lib/runs.ts`    | `campaign`, `scores`, `sharedBoard`, `runs`                        |
| Tutorial                  | `../lib/tutorial/lessons`, `../stores/tutorial.ts`, `../features/learning/Coach.tsx` | `tutorial`, `tutorialStore`                 |
| Daily loop                | `model` (`create`), `tick`, `calendar`, `replay`, `../stores/day.ts`      | `engine`, `dailyLoop`, `day`, `clock`, `journal`                   |
| Saves and archives        | `../stores/save.ts`, `../stores/archive.ts`                               | `save`, `saveReset`                                                |

## Simulation invariants

- **Determinism:** `create` (`model.ts`) builds a `Game` and `tick` (`tick.ts`) advances one day. Keep the stage order, random stream IDs and draw order. Previews must leave state and the RNG untouched. `stream` (`core.ts`) restarts the generator from the seed, day, channel and entity. Claims use one stream per household, so a change to one customer cannot reroll the others. Give a new source of chance its own channel. After touching any of these, replay fixed seeds and action logs across the affected boundary.
- **History:** `republic(seed)` caches future years, so never mutate its output. Read history with `countryStatistics(g)` and the `published(g.period)` cutoff. Base player-facing estimates on published data only.
- **Policies:** each household stands for `count` policies. Product edits leave pending quotes and issued terms unchanged. Specialist reach affects new direct sales only. Direct renewals keep group size. Keep book slots, module totals, exposure, fees and delegated work in step.
- **Claims:** reserve both claim queues at report and release each amount exactly once. Disputed balances stay reserved through review. Late settlements use the original treaty.
- **Money:** the Data room uses reported losses and statements use incurred losses. Only the claim triangle follows settlement in the Data room. Release reserves through `releaseReserve` (`settlement.ts`) so it stays reconciled with the ledger. Route every expense through `cost` (`posting.ts`) and give it a category in `statement.ts`. Totals count closed years plus the open ledger once, even when the run fails.
- **Balance:** for ranked challenge or simulation changes, bump `version` in [balance.json](balance.json) and record reproducible comparisons (same seeds and settings) in [BALANCE_CHANGELOG.md](docs/BALANCE_CHANGELOG.md).

## Balance checks

Validate changes with these quick checks. Each term runs on its own and takes about 10, 30 and 75 seconds on 16 threads. Each uses every core, so run one at a time.

```sh
npm run balance:3                         # The Founder
npm run balance:7                         # The Challenger
npm run balance:15                        # The Guardian
npm run balance:3 -- --set rent=0.12      # trial value from balance.json
npm run balance:3 -- --save               # accept the current results as the baseline
```

- **Strategies:** both companies open the same business on the official seed and 11 more. **Idle** never acts again. **Engaged** manages staff, prices, claims, partners, studies, R&D, campaigns, offices and investments. Each term has its own entry in `balanceChecks` in [benchStrategies.mjs](scripts/benchStrategies.mjs).
- **Baseline:** the first run saves `reports/check3-last.json`, `reports/check7-last.json` or `reports/check15-last.json`. Later runs compare each seed with it and leave it alone until `--save`. Save on the old code before a change, then again once you keep the change. The files are local to each checkout.
- **Rules:** Idle never wins, Engaged wins on at least one seed, and Engaged beats Idle on average and on most seeds. A failed rule exits with an error. A pass doesn't mean the balance is unchanged, so read the comparison column too. `unchanged` means every seed matched to the cent.
- **Noise:** 12 seeds show large shifts. Use `--seeds 24` on both sides when a change is close.

## Balance benchmarks

Use the full benchmark to compare strategies, such as products, partners, offices, legal services or reinsurance, and to draw timelines. It isn't needed to validate a change.

`node scripts/bench.mjs --years 3 --seeds 1 --keep` compares all 28 opening product pairs on the official Founder seed without updating the reference. The default seed count is 24, starting with the term's official seed from [challenges.ts](src/config/challenges.ts). The runner prebuilds the current source, so engine and config edits need no extra step.

### Configure strategies

Edit [scripts/benchStrategies.mjs](scripts/benchStrategies.mjs). Each term has its own list in `benchmarks`. The first entry is the baseline. The Founder varies only `openingPair` and the strategy name. The two longer terms share four opening controls.

| Field      | Meaning                                                                                                               | Default |
| ---------- | --------------------------------------------------------------------------------------------------------------------- | ------- |
| `name`     | Unique label. Renaming it loses the comparison with earlier runs                                                      | needed  |
| `city`     | Headquarters: 0 Aurel, 1 Brennick, 2 Highfold, 3 Saltmere                                                             | needed  |
| `offices`  | Three targets in city order outside HQ. 0 none, 1 sales office, 2 regional branch. Each step needs profit and cash | needed  |
| `reviewExpansion` | Check payback, capital and claims staffing every 91 days. Order at most one project at a time | `false` |
| `legal`    | 0 Outsourced, 1 Hybrid, 2 In-house                                                                                    | 0       |
| `lines`    | Product indices such as `"0567"`, or `"historyFour"` for four low local risk ratios                                                                 | all     |
| `idle` | Take no actions after launch | `false` |
| `partners` | Use `true` for any book, `false` for direct only or `"sameLines"` for books matching `lines` | `true` |
| `priceReviews` | Compare plans using projected customer demand and the analyst’s estimate of claims at review | `false` |
| `retainClaims` | Keep claims unless the partner requires delegation. Acceptance remains delegated where offered | `false` |
| `roadmap` | Omit for general development. `"lean"` uses one developer and a short list. `"legal"` starts with two developers for Ticket system and Legal advice desk, then keeps one | omitted |
| `training` | Fund company-wide skill maintenance at launch. Community also funds it | `false` |
| `cover` | Reimbursement percentage on direct products | 85 for Founder, 80 otherwise |
| `pricing` | Omit for the original tariff. `"fixed"` and `"research"` use the editor's included modules. Research revisits prices twice a year | omitted |
| `splitPricing` | With research pricing, adjust capital and outskirts rates separately using their published three-year risks | `false` |
| `annualPricing` | Adjust direct base prices each January using general inflation since launch. Use with a fixed tariff. Research already follows market rates | `false` |
| `studies` | Commission studies, including analyst leads with research pricing | `true` |
| `bikeExclusions` | Review the last complete half-year of bike claims with the Claims data mart. Research targeted exclusions and use them when the product editor forecasts a higher contribution. | `false` |
| `manageFrom` | First year for the optional study, outage and partner review changes below | 4 |
| `costWatch` | Prioritise whole-product severity studies when the current rise reaches 15% and at least five claims are available | `false` |
| `outageHelp` | Replace manual hotfixes with automatic calls on breaches and ransomware (1) or all outages (2) | omitted |
| `stopReviews` | Stop paid performance reviews and plan changes, keeping renewal bids and signatures | `false` |
| `campaigns` | `"standard"`, `"none"`, `"targeted"` by reported peril and payback, or `"community"` with sponsorship, training and selective investigations | `"standard"` |
| `reinsurance` | Annual elections from year two, e.g. `{ xl: 6, stop: 95 }`. Set either retention to zero to skip it | uninsured |
| `negotiate` | Counter on price or fees when buying and renewing partner books | `false` |

The shared bot lives in [scripts/rankedLab.mjs](scripts/rankedLab.mjs). [Decision helpers](scripts/benchDecisions.ts) use published history, reported losses and player previews. A new player lever needs bot behaviour, a field in the `bench` batch and a strategy that uses it. Keep the existing controls for paired comparisons.

### Run and read

```sh
node scripts/bench.mjs                      # three years, compared with the last three-year run
node scripts/bench.mjs --years 7           # The Challenger
node scripts/bench.mjs --years 15           # The Guardian
node scripts/bench.mjs --seeds 1 --keep --only Travel  # baseline plus the seven Travel pairs
node scripts/bench.mjs --seeds 8            # quicker and rougher
node scripts/bench.mjs --keep --set rate7=70 --set rent=0.12   # trial values, reference unchanged
```

- **Reference:** `vs last run` compares each strategy seed by seed with `reports/bench3-last.json`, `reports/bench7-last.json` or `reports/bench15-last.json`. Every run without `--keep` updates the relevant reference, so run once before a change and use `--keep` while trying alternatives. Delete the file to start over.
- **Overrides:** `--set` takes numeric keys from `balance.json`. Office prices and access (`engine/offices.ts`), legal fee and jurist capacity (`engine/legal.ts`) and specialist salaries (`engine/markets.ts`) are code: edit them and rerun.
- **Columns:** compare the ranked score on the official seed, median net and underwriting profit, mean change and share of seeds better. Ranked terms require premiums every year, cumulative COR below 100% and final market share of at least 0.025%, 1% or 1.5% for 3, 7 or 15 years respectively. For expansion, compare median final policies, the number of builders and their median first order day. One early change can send partner deals and claims down another path, so use multiple seeds to assess balance.
- **Timeline:** each run writes `reports/timeline3.html`, `reports/timeline7.html` or `reports/timeline15.html` for the official seed. Runs without `--only` or `--set` also update that term's `benchmark*.html`. The batches are `bench3`, `bench7` and `bench15`. To draw another batch, add `--timeline` to `node --import tsx scripts/rankedLab.mjs <batch>` and pass its `reports/rank-<batch>.jsonl` to [scripts/timeline.ts](scripts/timeline.ts).

When keeping a balance change, bump `version` in `balance.json` and record the balance check or benchmark table and its command in [BALANCE_CHANGELOG.md](docs/BALANCE_CHANGELOG.md).

## Saves and storage

- `stores/save.ts` regenerates households from seed and initial parameters and stores only the positional `mutable` rows, which must have exact lengths. Changing rows, config indices, persistent IDs or packed cohort keys/scales breaks existing saves.
- Browser autosaves keep closed months compressed under `premium:months`, one line each (`stores/monthHistory.ts`), and pass their count to `serializeGame`. Treat a closed month as final. Expiring its `modules` is the only later change the cache detects.
- Don't write migration or legacy-restore code. When the format changes, raise `saveVersion` in `stores/save.ts`. **This deletes older active saves and logs on load.**
- After save changes, run `save`, `saveReset` and the replay tests, covering plain and compressed round trips.
- Keep IndexedDB archives (`stores/archive.ts`), career awards (`stores/career.ts`) and telemetry separate. [Score sharing](functions/api/scores.ts) is opt-in: Vite dev uses SQLite and Pages uses the D1 binding `SCORES`. A finished company's decisions are archived with it and sent along, so `scripts/verifyScores.ts` can [replay the score](README.md#checking-shared-scores).

## Dutch and English

Dutch is the browser default. Follow the [localization guide](src/lib/locales/README.md) for terminology and catalog registration.

- Translate at render time with `translator("<module>")` from `lib/i18n.ts`, using complete English sentences as keys. Format numbers, money and dates with `lib/format.ts`.
- Every new English string needs its Dutch entry in `src/lib/locales/nl/`, including help text, chart labels and accessible names. Keep placeholders and player names unchanged.
- Engine-generated text is translated at display time. Keep older `nl/engine/` templates so old logs still render, and add rendering tests for new generated messages.
- `premium:language` is a separate local-storage preference, not part of saves or rules.
- Run `node --import tsx --test tests/i18n.test.ts` and check both languages on desktop.

## Publish

Keep work local until asked to push or publish. **Publish** authorizes testing, committing, pushing and live verification. Every production push deploys publicly.

1. Review `git status -sb`, diffs and outgoing commits. Confirm `origin` is `FoggyFreek/premium` and the production branch is `master` (GitHub's default and the Cloudflare Pages production branch). Bring only the requested changes onto production and leave unrelated work alone.
2. Run the definition of done and check the release version in `balance.json`. Fix failures, stage only intended files, review the staged diff and commit.
3. Before pushing a balance change, run `gh workflow run verify-scores.yml --ref master` and wait for that run to succeed. If the workflow is not live yet, check the production SCORES queue with the cf CLI and replay pending runs from their matching release before pushing. Unless HEAD is already live, run `git push origin master`. Cloudflare Pages builds and publishes `dist/` automatically.
4. Poll `cf pages projects deployments list --project-name premium-inc` until the production deployment for `git rev-parse HEAD` succeeds. If it fails, inspect the logs and fix it.
5. Open [PREMIUM](https://premium-inc.pages.dev/) and check that it renders and that the change works where practical. Report the URL, short SHA, result and any verification gaps.
