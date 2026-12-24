# Working on PREMIUM

A browser insurance-company game. The UI, replay and bots share one mutable, seeded TypeScript simulation (React 19, Vite 7, PixiJS 8, Node test runner). [Setup and experiments](README.md) · [Game rules](docs/PLAYING.md)

It is a game: when realism and fun conflict, choose clear choices and player levers over strict real-world accuracy.

## Commands

Use Node 24 or 22.x (22.12+).

```sh
npm ci                                                    # fresh checkout
npm run dev                                               # Vite dev server
node --import tsx --test tests/engine.test.ts tests/save.test.ts   # quick regression check
node --import tsx --test tests/<name>.test.ts             # one focused test file
npm test                                                  # all tests
npm run build                                             # tsc --noEmit + vite build
node scripts/bench.mjs                                    # balance benchmark, see below
npx prettier --write <touched files>                      # format only what you changed
```

Don't run `npm run format`, which rewrites all of `src`, `scripts` and `tests`. Generated output belongs in `dist/` or `reports/`.

## Definition of done

- **Code:** focused tests for the system you touched (see the system map below), then `npm test` and `npm run build` both pass.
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

- **New player action:** extend `Action` in `engine/model.ts`, validate and apply it in `act` (`engine/actions.ts`) and describe it in `engine/journal.ts`. Components read `useGame()` and call `dispatch` in `stores/game.ts`, which logs, acts, notifies and autosaves.
- **Store and UI tests** use [tests/chartWindow.ts](tests/chartWindow.ts). Call `createTestWindow()` or, for charts, `createChartWindow()` before dynamically importing Testing Library, `stores/game.ts` or components that load the store. Close the window in teardown. Importing the store loads saves and starts the clock. Test browser pauses separately from unattended `tick` defaults.
- **New screen:** append a stable ID and label in `lib/screens.ts` (sessions and telemetry depend on them). Then update `app/panels.ts`, `app/Sidebar.tsx`, `features/learning/lessons.ts` and `tests/navigation.test.ts`. Load colocated CSS through `app/styles/index.css`, keeping its order.
- **Map rendering:** when the fixed geography or artwork through the rivers changes, regenerate `src/features/map/terrain.webp` from the reference page's terrain export using the encoder settings in [its source](tests/atlas-reference.html). Check the displayed grain seed against `grainSeed` in `atlas.ts`. Roads, translated labels and paper grain are drawn at runtime. Run `atlas`, `labelLayout`, `mapSelection` and `demographics` tests.

## System map

Modules are `src/engine/*.ts`. Tests are `tests/*.test.ts`.

| System                    | Start here                                                                | Focused tests                                                      |
| ------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Random streams            | `random`, `eras`, `tick`, `marketCycle`, `marketNews`                     | `random`, `engine`, `marketCycle`, `historyReplay`                 |
| Atlas and history         | `geo`, `republic`, `eras`, `eraResearch`, `eraContext`                    | `statistics`, `eras`, `eraResearch`, `eraContext`, `historyReplay` |
| Perils and events         | `risk`, `localRisk`, `seasonality`, `regionalEvents`, `concentration`     | `localRisk`, `seasonality`, `concentration`                        |
| Weather                   | `weather`, `temperature`                                                  | `weather`                                                          |
| Products and pricing      | `productResearch`, `coverage`, `moduleBook`, `underwriting`               | `pricing`, `coverage`, `specialist`, `demand`                      |
| Applications and renewals | `underwriting`, `actions`, `tick`, `renewalReviews`                       | `underwriting`, `underwritingUI`, `renewalReviews`, `accounting`   |
| Partner books and deals   | `partners`, `partnerDeals`, `actions`, `review`                           | `partners`, `partnerDeals`, `partnerUI`, `accounting`              |
| Claims and disputes       | `claims`, `assessment`, `interviews`, `interviewStory`, `interviewImpact` | `coverage`, `interviews`, `interviewUI`                            |
| Accounts and treaties     | `performance`, `statement`, `reinsurance`, `review`                       | `accounting`, `statement`, `reinsurance`, `performance`            |
| Data room and studies     | `analytics`, `cohorts`, `triangle`, `recommendations`                     | `analytics`, `filters`, `triangle`, `dataRoom`                     |
| Prevention campaigns      | `initiatives`, `prevention`, `awareness`, `impact`                        | `prevention`, `awareness`, `impact`                                |
| Staffing, R&D and outages | `hr`, `growth`, `systems`, `../config/systems.json`                       | `hr`, `resignations`, `workforce`, `backlog`, `systems`            |
| Trading, news and audits  | `markets`, `allocation`, `marketNews`, `audit`                            | `markets`, `shorts`, `allocation`, `paper`, `decisions`, `audit`   |
| Companies and rankings    | `campaign`, `../config/challenges.ts`, `../lib/scores.ts`                 | `campaign`, `scores`, `sharedBoard`                                |
| Daily loop and saves      | `model` (`create`), `tick`, `replay`, `../stores/save.ts`                 | `engine`, `clock`, `save`, `saveReset`, `journal`                  |

## Simulation invariants

- **Determinism** starts with `create` in `model.ts`. Each `tick` advances one day. Preserve stage order, stream IDs and draw order. Previews must leave game state and random streams untouched. After changing any of these, replay fixed seeds and action logs across the affected boundary.
- **Random draws** live in [random.ts](src/engine/random.ts). `random` stores unsigned state and `normal` consumes two draws. News and market cycles use `marketDraw` with signed state. `mix32` returns a signed integer and callers handle zero seeds. Use `sample01` for a keyed value without advancing a stream. [Reference sequences](tests/random.test.ts) catch changes that replaying twice on the same build can miss.
- **History** comes from `republic(seed)`, which caches future years. Never mutate its output. Use `geo.segmentDistance` for point-to-segment distances and `provinceRate` or `nationalRate` in `republic.ts` for exposure-weighted rates. Base player-facing estimates on published data only, using `countryStatistics(g)` and the `published(g.period)` cutoff.
- **Applications** from direct sales and partner books share `request` in [underwriting.ts](src/engine/underwriting.ts). It keeps the terms supplied by the caller. Run [`syncMeasureFlags`](src/engine/risk.ts) only on newly built terms. Product edits must leave pending quotes and issued policies unchanged. Use `expireRequests` to remove and record expired referrals.
- Each **household** represents `count` policies. Specialist reach affects new direct sales only. Direct renewals keep group size. Use `issue` and `adjustBook` in [actions.ts](src/engine/actions.ts) to keep book slots, module totals, exposure, fees and delegated work in step. Capture the original channel before removing a contract so `moveToRival` attributes any lapse to the right book.
- **Partner deadlines** use `offerExpiry(g, offer)` in [partnerDeals.ts](src/engine/partnerDeals.ts) for purchases and renewals. Reject bids and signatures from that day onward. Display the previous day as the [last day to sign](docs/PARTNER_DEALS.md#deadlines).
- **Claims:** reserve both claim queues at report and release each amount exactly once. Disputed balances stay reserved through review. Late settlements use the original treaty.
- **Money:** the Data room uses reported losses and statements use incurred losses. Only the claim triangle follows settlement in the Data room. Release reserves through `releaseReserve` (`actions.ts`) so it stays reconciled with the ledger. Route every expense through `cost` (`actions.ts`) and give it a category in `statement.ts`. Totals count closed years plus the open ledger once, even when the run fails.
- **Balance:** for ranked challenge or simulation changes, bump `version` in [balance.json](balance.json) and record reproducible comparisons (same seeds and settings) in [BALANCE_CHANGELOG.md](docs/BALANCE_CHANGELOG.md).

## Simulation tools

[scripts/trials.ts](scripts/trials.ts) supplies argument parsing, `trialSeed` and the worker pool for `sim.ts`, `economyLab.ts` and `marketLandscape.ts`. A single simulator job runs directly. Workers return results in completion order, so compare runs by seed and strategy. See [simulator and market experiments](README.md#simulator-and-market-experiments) for the options each tool accepts.

## Balance benchmarks

`node scripts/bench.mjs` plays 27 named strategies on the five-year ranked challenge. Use `--years 10` or `--years 20` for the separate six-strategy benchmarks. Each term uses its own official seed plus 23 more by default and the target from [challenges.ts](src/config/challenges.ts). The runner prebuilds the current source, so engine and config edits need no extra step.

### Configure strategies

Edit [scripts/benchStrategies.mjs](scripts/benchStrategies.mjs). Each term has its own list in `benchmarks`. The first entry is the baseline. The four shared strategies use the same definitions across terms.

| Field      | Meaning                                                                                                               | Default |
| ---------- | --------------------------------------------------------------------------------------------------------------------- | ------- |
| `name`     | Unique label. Renaming it loses the comparison with earlier runs                                                      | needed  |
| `city`     | Headquarters: 0 Aurel, 1 Brennick, 2 Highfold, 3 Saltmere                                                             | needed  |
| `offices`  | Three targets in city order outside HQ. 0 none, 1 sales office, 2 regional branch. Each step needs profit and cash | needed  |
| `reviewExpansion` | Check payback, capital and claims staffing every 91 days. Order at most one project at a time | `false` |
| `legal`    | 0 Outsourced, 1 Hybrid, 2 In-house                                                                                    | 0       |
| `lines`    | Product indices to sell as a string, such as `"0567"`                                                                 | all     |
| `partners` | Use `true` for any book, `false` for direct only or `"sameLines"` for books matching `lines` | `true` |
| `retainClaims` | Keep claims unless the partner requires delegation. Acceptance remains delegated where offered | `false` |
| `roadmap` | Omit for general development. `"lean"` uses one developer and a short list. `"legal"` starts with two developers for Ticket system and Legal advice desk, then keeps one | omitted |
| `training` | Fund company-wide skill maintenance at launch. Community also funds it | `false` |
| `pricing` | Omit for the original tariff. `"fixed"` and `"research"` use the editor's included modules. Research revisits prices twice a year | omitted |
| `annualPricing` | Adjust direct base prices each January using general inflation since launch. Use with a fixed tariff. Research already follows market rates | `false` |
| `studies` | Commission studies, including analyst leads with research pricing | `true` |
| `campaigns` | `"standard"`, `"none"`, `"targeted"` by reported peril and payback, `"community"` with sponsorship, training and selective investigations, or `"awareness"` to alternate market campaigns | `"standard"` |
| `onlyKey` | With `"awareness"`, run only `"discover"` or `"firstCover"` on its usual dates | omitted |
| `negotiate` | Counter on price or fees when buying and renewing partner books | `false` |

The shared bot lives in [scripts/rankedLab.mjs](scripts/rankedLab.mjs). [Decision helpers](scripts/benchDecisions.ts) use published history, reported losses and player previews. A new player lever needs bot behaviour, a field in the `bench` batch and a strategy that uses it. Keep the existing controls for paired comparisons.

### Run and read

```sh
node scripts/bench.mjs                      # five years, compared with the last five-year run
node scripts/bench.mjs --years 10           # The CEO
node scripts/bench.mjs --years 20           # The Tycoon
node scripts/bench.mjs --only branches      # baseline plus names containing the text
node scripts/bench.mjs --keep --only liability  # liability specialists, including LexAid and direct controls
node scripts/bench.mjs --seeds 8            # quicker and rougher
node scripts/bench.mjs --keep --set rate7=70 --set rent=0.12   # trial values, reference unchanged
```

- **Reference:** `vs last run` compares each strategy seed by seed with `reports/bench-last.json`, `reports/bench10-last.json` or `reports/bench20-last.json`. Every run without `--keep` updates the relevant reference, so run once before a change and use `--keep` while trying alternatives. Delete the file to start over.
- **Overrides:** `--set` takes numeric keys from `balance.json`. Office prices and access (`engine/offices.ts`), legal fee and jurist capacity (`engine/legal.ts`) and specialist salaries (`engine/markets.ts`) are code: edit them and rerun.
- **Columns:** judge on median net and underwriting profit, mean change, share of seeds better and target hits (€1M, €7M or €14M). Hits require completion, premiums every year, policies at finish and positive underwriting. For expansion, compare median final policies, the number of builders and their median first order day. The official seed alone is mostly noise, because one early change sends partner deals and claims down another path.
- **Timeline:** each run writes `reports/timeline.html`, `reports/timeline10.html` or `reports/timeline20.html` for the official seed. Runs without `--only` or `--set` also update that term's `benchmark*.html`. The batches are `bench`, `bench10` and `bench20`. To draw another batch, add `--timeline` to `node --import tsx scripts/rankedLab.mjs <batch>` and pass its `reports/rank-<batch>.jsonl` to [scripts/timeline.ts](scripts/timeline.ts).

When keeping a change, bump `version` in `balance.json` and record the table and command in [BALANCE_CHANGELOG.md](docs/BALANCE_CHANGELOG.md).

## Saves and storage

- `stores/save.ts` regenerates households from seed and initial parameters and stores only the positional `mutable` rows, which must have exact lengths. Changing rows, config indices, persistent IDs or packed cohort keys/scales breaks existing saves.
- Don't write migration or legacy-restore code. When the format changes, raise `saveVersion` in `stores/save.ts`. **This deletes older active saves and logs on load.**
- After save changes, run `save`, `saveReset` and the replay tests, covering plain and compressed round trips.
- Keep IndexedDB archives (`stores/archive.ts`), career awards (`stores/career.ts`) and telemetry separate. [Score sharing](functions/api/scores.ts) is opt-in: Vite dev uses SQLite and Pages uses the D1 binding `SCORES`.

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
3. Unless HEAD is already live, run `git push origin master`. Cloudflare Pages builds and publishes `dist/` automatically.
4. Poll `cf pages projects deployments list --project-name premium-inc` until the production deployment for `git rev-parse HEAD` succeeds. If it fails, inspect the logs and fix it.
5. Open [PREMIUM](https://premium-inc.pages.dev/) and check that it renders and that the change works where practical. Report the URL, short SHA, result and any verification gaps.
