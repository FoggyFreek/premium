# Working on PREMIUM

PREMIUM is a browser-only insurance game. The UI, telemetry replay and offline bots share one mutable TypeScript simulation. See [README.md](README.md) for setup and experiments and [PLAYING.md](PLAYING.md) for player-visible rules.

## Run and verify

Use Node 24 or 22.x (at least 22.12) with npm. From the repository root, run `npm ci` on a fresh checkout and `npm run dev` for Vite.

- Start with a focused regression test. For example, run `node --import tsx --test tests/engine.test.ts tests/save.test.ts`. Tests use `node:test` with tsx. UI tests also use jsdom and Testing Library.
- For code changes, run `npm test` and `npm run build`. The build type-checks `src/`, `scripts/` and `tests/` before bundling. For docs-only changes, check links and any commands you change.
- Design and verify UI changes in a desktop browser first. Prioritize desktop usability when layouts compete. Mobile layout work and compact-screen checks are optional unless the task specifically concerns them.
- For map rendering, open `/tests/map-performance.html` on the dev server in a foreground tab. It checks marker drift during zoom separately from `npm test`.
- Keep diffs focused. `npm run format` rewrites all of `src/`, `scripts/` and `tests/`. Use Prettier on specific files where needed. Keep generated output in ignored `dist/` or `reports/`.

## Follow the existing boundaries

- Within `src/`, modules can import from their own layer or one to its left below. Features cannot import sibling features. Compose them in `app/` or extract shared UI into `components/`. Import files directly. See [architecture.test.ts](tests/architecture.test.ts).

  `config ← engine ← lib ← stores ← components ← features ← app` (entry point `main.tsx`)

- Keep React, browser storage and timers out of `engine/`. Components read `useGame()` and send simulation decisions through `dispatch` in `stores/game.ts`. The store logs the decision, calls `act`, notifies subscribers and schedules a save. Direct UI writes bypass replay. In UI tests, set up the browser environment before importing the store. It reads storage and starts the clock timer at module load.
- For a new decision, extend `Action` in `engine/model.ts`, handle it in `engine/actions.ts`, and describe it in `engine/journal.ts`. Validate it in the engine so scripts and replay follow the same rules as the UI.
- For a management screen, append a stable ID and label in `lib/screens.ts`, register the panel in `app/panels.ts` and set navigation order in `app/Sidebar.tsx`. IDs persist in sessions and telemetry. Colocate feature CSS and load it through the ordered imports rooted at `app/styles/index.css`. Check [navigation.test.ts](tests/navigation.test.ts).

## Protect saved and replayed games

- `create` in `engine/model.ts` defines `Game`. `engine/tick.ts` advances one day. Preserve stage order, seeded stream IDs and draw order. Keep previews and selectors free of mutations and random draws from live state. Test with a fixed seed and actions across the relevant day, quarter or year boundary.
- `republic(seed)` caches a world including future years. Use the published cutoff and `eraResearch.ts` public projections for player-facing history. Use `countryStatistics(g)` for awareness-adjusted statistics. Keep live risk distinct from estimates based on completed years.
- `stores/save.ts` regenerates household traits from the seed and initial parameters. Append mutable `Person` fields to the positional `mutable` list and supply restore defaults. Treat config indices, project and initiative IDs, and packed keys/scales in `cohorts.ts` as save data. Plan migrations before changing them.
- Check plain and compressed save round trips, old saves and `engine/replay.ts` when state changes. A full company snapshot in `stores/archive.ts` and a telemetry export are separate formats. A storage key change can hide existing games.
- When ranked challenges or simulation rules change, bump `version` in [balance.json](balance.json) as specified in `engine/campaign.ts`. Record balance changes and reproducible evidence in [BALANCE_CHANGELOG.md](BALANCE_CHANGELOG.md). Use the same seeds and settings for comparisons. A smoke run only checks execution.

## Where to start

Paths below are relative to `src/engine/`. Test names expand to `tests/<name>.test.ts`.

| Change | Check first | Focused tests |
| --- | --- | --- |
| Quotes, renewals, partner books | `underwriting.ts`, `partners.ts`, `issue` and `adjustBook` in `actions.ts`. Keep issued terms, book slots, exposure, fees and delegated work in sync. | `demand`, `pricing`, `underwriting`, `partners`, `accounting` |
| Claims and finance | `claims.ts`, `performance.ts`, `reinsurance.ts`. Reserve both queues at report and release once at settlement. Route expenses through `cost` and register categories in `statement.ts`. | `accounting`, `performance`, `statement`, `reinsurance` |
| World, risks and events | `republic.ts`, `eras.ts`, `localRisk.ts`, `seasonality.ts`, `concentration.ts`, `marketNews.ts` | `eras`, `eraMarket`, `historyReplay`, `localRisk`, `paper`, `decisions` |
| Data room and prevention | `analytics.ts`, `cohorts.ts`, `risk.ts`, `prevention.ts`, `awareness.ts`, `impact.ts` | `analytics`, `filters`, `dataRoom`, `prevention`, `awareness`, `impact` |
| Staff and research | `hr.ts`, `growth.ts`, `systems.ts`, `../config/systems.json` | `hr`, `resignations`, `growth`, `systems` |
| Investments, audits and scoring | `markets.ts`, `allocation.ts`, `audit.ts`, `campaign.ts`. Count closed years plus the open ledger once, including on early failure. | `markets`, `allocation`, `shorts`, `audit`, `campaign` |
