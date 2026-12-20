# Working on PREMIUM

The UI, replay and bots share one mutable TypeScript simulation. [Setup and experiments](README.md) · [Game rules](docs/PLAYING.md)

## Run and verify

- Use Node 24 or 22.x (22.12+). Run `npm ci` on a fresh checkout and `npm run dev` for Vite.
- Start with a regression test like `node --import tsx --test tests/engine.test.ts tests/save.test.ts`. For code changes run `npm test` and `npm run build` (type-check and bundle). For docs only, check links and changed commands.
- Prioritize desktop browser design and testing. Mobile is optional unless in scope. For PixiJS map rendering, check zoom drift at `/tests/map-performance.html` in a foreground Vite tab.
- Use Prettier on touched files only. Keep generated output in `dist/` or `reports/`.

## Architecture

Within `src/`, import directly from the same layer or one to its left. Features cannot import siblings. Share UI in `components/` and compose features in `app/`. See [architecture tests](tests/architecture.test.ts).

`config ← engine ← lib ← stores ← components ← features ← app` (entry `main.tsx`)

- Read `useGame()` and send decisions through `stores/game.ts` → `dispatch` for logging, `act`, notifications and autosave. Extend `Action` in `engine/model.ts`, validate in `actions.ts` and describe in `journal.ts`.
- Keep React, storage and timers outside `engine/`. Initialize jsdom before importing the store, which loads saves and starts the clock. Check browser pauses and unattended `tick` defaults separately.
- Append stable screen IDs and labels for sessions and telemetry in `lib/screens.ts`. Update `app/panels.ts`, `app/Sidebar.tsx`, `features/learning/lessons.ts` and [navigation tests](tests/navigation.test.ts). Load colocated CSS through `app/styles/index.css` in order.

## System map

Module names refer to `src/engine/*.ts` and tests to `tests/*.test.ts`.

| System | Start here | Focused tests |
| --- | --- | --- |
| Atlas and history | `geo`, `republic`, `eras`, `eraResearch`, `eraContext` | `statistics`, `eraResearch`, `historyReplay` |
| Perils and events | `risk`, `localRisk`, `seasonality`, `regionalEvents`, `concentration` | `localRisk`, `seasonality`, `concentration` |
| Products and pricing | `productResearch`, `coverage`, `moduleBook`, `underwriting` | `pricing`, `coverage`, `specialist` |
| Applications and partners | `partners`, `issue` and `adjustBook` in `actions` | `underwriting`, `partners`, `accounting` |
| Claims and disputes | `claims`, `assessment`, `interviews`, `interviewStory`, `interviewImpact` | `coverage`, `interviews`, `interviewUI` |
| Accounts and treaties | `performance`, `statement`, `reinsurance`, `review` | `accounting`, `statement`, `reinsurance` |
| Data room and studies | `analytics`, `cohorts`, `recommendations` | `analytics`, `filters`, `dataRoom` |
| Prevention campaigns | `initiatives`, `prevention`, `awareness`, `impact` | `prevention`, `awareness`, `impact` |
| Staffing, R&D and outages | `hr`, `growth`, `systems`, `../config/systems.json` | `hr`, `resignations`, `backlog`, `systems` |
| Trading, news and audits | `markets`, `allocation`, `marketNews`, `audit` | `shorts`, `allocation`, `paper`, `decisions`, `audit` |
| Companies and rankings | `campaign`, `../config/challenges.ts`, `../lib/scores.ts` | `campaign`, `scores`, `sharedBoard` |

## Simulation and persistence

- `create` in `model.ts` defines `Game`. `tick` advances one day. Preserve stage order, random stream IDs and draw order. Previews must leave state and RNG untouched. Replay fixed seeds and actions across affected boundaries.
- `republic(seed)` caches future years. Never mutate it. Use `countryStatistics(g)` with the `published(g.period)` cutoff for history. Base estimates on published data.
- Each household represents `count` policies. Product edits leave pending quotes and issued terms intact. Specialist reach changes new direct sales only. Preserve group size at direct renewal. Keep book slots, module totals, exposure, fees and delegated work aligned.
- Reserve both claims queues at report. Release each amount once. Keep disputed balances reserved through review and apply the original treaty to late settlements.
- The Data room uses reported losses. Statements use incurred losses. Route expenses through `cost` and categorize in `statement.ts`. Count closed years plus the open ledger once, even on failure.
- `stores/save.ts` regenerates households from seed and initial parameters. Positional `mutable` rows require exact lengths. Plan migrations for row changes, config indices, persistent IDs and packed cohort keys/scales. **Raising `saveVersion` deletes older active saves and logs on load.** Check `save`, `saveReset` and `engine/replay.ts`, including plain and compressed round trips.
- Keep IndexedDB archives (`stores/archive.ts`), career awards (`stores/career.ts`) and telemetry separate. [Score sharing](functions/api/scores.ts) is opt-in. Vite dev uses SQLite and Pages uses D1 (`SCORES`).
- For ranked challenge or simulation changes, bump `version` in [balance.json](balance.json). Record reproducible comparisons with matching seeds and settings in [BALANCE_CHANGELOG.md](docs/BALANCE_CHANGELOG.md).

## Dutch and English

Dutch is the browser default. Follow the [localization guide](src/lib/locales/README.md) for terminology and catalog registration. Use `translator("products")` or the matching feature translator at render time with complete English keys, separate values and `lib/format.ts`. Update the matching Dutch catalog, including help, charts and accessible names. Preserve placeholders and player names.

Keep `premium:language` separate from saves and rules. Translate generated text at display time and retain older `nl/engine/` templates. Add rendering tests for new generated messages. Run `node --import tsx --test tests/i18n.test.ts` and check both languages on desktop.

## Publish

Keep work local until asked to push or publish. **Publish** authorizes testing, committing, pushing and live verification. Every production push deploys publicly.

1. Review `git status -sb`, diffs and outgoing commits. Confirm `origin` is `FoggyFreek/premium` and production is `republic-map-and-seeded-history` (GitHub defaults to `master`). Bring only requested changes onto production. Preserve unrelated work.
2. Verify the release version as above. Fix failures, stage only intended changes, review the staged diff and commit as needed. Never force-push.
3. Unless HEAD is already live, run `git push origin republic-map-and-seeded-history` from production. Pages builds and publishes `dist/` automatically.
4. Use `cf pages projects deployments list --project-name premium-inc` until the production deployment for `git rev-parse HEAD` succeeds. Inspect logs and fix failures.
5. Open [PREMIUM](https://premium-inc.pages.dev/) in a browser. Verify rendering and the change where practical. Report the URL, short SHA, result and any verification gaps.
