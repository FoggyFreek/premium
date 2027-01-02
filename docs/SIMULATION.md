# Simulation architecture

[Project README](../README.md) · [Systems and focused tests](../AGENTS.md#system-map) · [Run simulations](../README.md#run-simulations)

The browser, bots and replays share one mutable `Game` per company. [`create`](../src/engine/model.ts) builds it from a seed and parameters. [`act`](../src/engine/actions.ts) applies a decision at the current date. [`tick`](../src/engine/tick.ts) advances one day. It does nothing before the first office opens or after the company ends.

## What happens in a day

The browser clock lives in [game.ts](../src/stores/game.ts). [day.ts](../src/stores/day.ts) calls `tick`, records the day and identifies reasons to pause. The browser pauses for a claim interview that needs a decision. A bot can answer before calling `tick`. If it leaves the interview unanswered, the engine grants the claim **before advancing the date**.

| Stage | What runs, in order |
| --- | --- |
| Open the day | Advance the date. [Calendar](../src/engine/calendar.ts) handles period changes, treaty charges, research progress and opening prices. Resolve due claim reviews, then process [events and hazards](../src/engine/events.ts). |
| Update the book | [Review rival rates and requirements](../src/engine/rivalReview.ts) and [renew policies](../src/engine/renewals.ts) before accruing earnings and exposure on the active book. Advance studies, collect premiums and update [partner offers](../src/engine/partnerAnalysis.ts). |
| Report losses | [Generate household claims](../src/engine/claims.ts), process [partner settlements](../src/engine/partners.ts) and expire offers. Reports from mass incidents arrive earlier, during the hazard stage. |
| Run operations | [Workforce](../src/engine/workforce.ts) calculates pay and processes resignations. Process the in-house claims queue, post operating costs and advance consultant experience. |
| Review the company | Update [investments](../src/engine/investments.ts) and announce trends. On the last day of the month, apply reputation decay, flag loss trends and [review conduct](../src/engine/regulation.ts). Check unreviewed complaints every day. Reaching the threshold forces a single [audit](../src/engine/audit.ts), including on monthly and closing review days. |
| Close the day | Close prevention activity and [check solvency and close accounts](../src/engine/accounts.ts). Open [completed offices](../src/engine/offices.ts) only if the company is still running. |

Three timing details matter when moving code between stages.

- **Resignation day.** Payroll and commission rates use the opening staff. Claims use the staff who remain. Moving payroll calculation after resignations would drop a day's pay for departing employees.
- **Month end.** The first monthly review runs on day 31. [Analytics](../src/engine/analytics.ts) archives that month at the start of day 32, before new accruals. Use `isMonthEnd` for last-day work and `beginDay` for rollover.
- **Year end.** Licence revocation on day 364 produces a partial report and leaves the ledger open. On day 365 the full year rolls over even if the company fails. [`totals`](../src/engine/state.ts) counts closed years and the open ledger once.

## Competitors

[Rival strategies](../src/engine/rivals.ts) use day zero, channel 21 and the household owner ID. A local generator recreates four preferences from the company seed without advancing the game stream. Reviews keep the channel 6 draw per carrier and product. `rivalReview` stores published requirements, the latest news, the leading price contest and the number of staffed observations. Use `rivalReport` for player-facing preferences.

[Opening rival books](../src/engine/rivalHistory.ts) use seeded founding years from 1995 through 2010 and distinct home markets. After seller books are reserved, the historical model allocates the other insured households by product, region, repeat claims and value. The first carrier starts with the shared business. Once both operate, each quarterly review competes for a quarter of the year's shoppers. The annual shopping rate starts at 12%, adjusted for demand and population growth. Home markets multiply sales reach by 1.75. Dedicated history channels keep the original household and partner draws intact.

[Entry decisions](../src/engine/rivalMarket.ts) begin after the younger firm has traded for ten years. Two to four products start with one carrier. Car and Home contents start shared. Historical carrier cohorts anchor the opening split and are released for regular renewals before day one. The same thresholds, streaks and four-review cooldown carry across the last historical review (0) and the first live review (1). Market share uses insured rival households on their main line, matching the Country bars. High prices are measured against the inflation- and risk-adjusted rate before the market cycle. Entry opens quotes without transferring existing policies.

Reviews take effect before that day's renewals. [Portfolio sales](../src/engine/rivalSales.ts) follow renewals on review days. Each carrier tracks its share over five reviews, persistent pressure, prior product and province combinations and the next eligible listing date. Only insured households free of partner agreements and pending applications are eligible. The seller reserves their IDs through the exclusive window. Forecasts use current tariffs, expected claims and a 13% expense allowance.

A refusal, seller walkout or expiry tests the other carrier’s willingness to pay against its strategy, current rival share and the seller’s entry threshold. An acquisition can open a new product. Signing or a rival purchase starts a regional quote pause on the transfer date. A failed transfer releases the households to renew with their original owner. One discounted retry can use the original eligible IDs at least 270 days after listing and 180 days after refusal if pressure persists and at least four households and 40% of the original group remain. Both the listing and the result can open a Daily Paper edition on the same day.

Forecasts and direct sales use `rivalOptions` to check which insurers will quote that household. At launch the price index opens at the benchmark. At subsequent reviews a missing insurer contributes the public benchmark to the index and cannot win business. Customers passing on the player stay with an eligible incumbent within switching tolerance unless selected for the annual 12% shopping sample.

## Mass incident reports

[Pile-ups, theft sprees and epidemics](../src/engine/concentration.ts) sample the opening book once, before renewals. Each resulting claim keeps its ID, incident day, original valuation, delegation and treaty terms. Channel 15 draws two dates per claim. Epidemics use the first date, uniformly distributed over 30 days. Pile-ups and theft sprees use the earlier of the two dates over seven days. Both windows include the incident day and end at the campaign deadline if it comes sooner. If the company fails early, the remaining reports enter the closing accounts.

`incidentReports` holds the unreported files. Reporting starts the handling clock, adds reserves and updates the map and Data room. The original event keeps its claims and settlements across quarter boundaries. Partner turnaround and instant screening still consume their original draws during sampling so the next loss stays reproducible. Automation enabled after the incident uses channel 16.

## Where to change state

Each call to `create` builds fresh arrays and records. It spreads the results of `createPolicyBook`, `createWorkforce`, `createStudies`, `createInvestments`, `createRegulation` and `createAccounts` into the same flat `Game`. This preserves the save format. Keep related updates in the module that maintains those fields. Use narrow types for helpers with few dependencies. For example, [`invested`](../src/engine/state.ts) takes `Pick<Game, "stocks">` because it only needs the portfolio.

| Change | Where it belongs |
| --- | --- |
| Hire, dismiss or replace staff | [workforce.ts](../src/engine/workforce.ts) keeps headcount, hire dates, onboarding and consultant experience aligned. Dismissals and resignations share `removeEmployees`. |
| Issue, renew or retire policies | [policies.ts](../src/engine/policies.ts) keeps contracts, fees, exposure and delegated work in step through `adjustBook`. A lapse can fill the vacant slot with the last household. Retiring a product preserves the order of the surviving book. |
| Start or advance a study | [studies.ts](../src/engine/studies.ts) checks prerequisites, starts work and records completion. Partner analysis has its own [offer lifecycle](../src/engine/partnerAnalysis.ts). |
| Place a trade or move prices | [allocation.ts](../src/engine/allocation.ts) handles trades and short positions. [investments.ts](../src/engine/investments.ts) applies daily market moves. |
| Post an expense or settle a claim | [posting.ts](../src/engine/posting.ts) updates cash and the ledger through `cost`. [settlement.ts](../src/engine/settlement.ts) releases reserves and handles recoveries. |

For a new player decision, send it through [`dispatch`](../src/stores/game.ts) in the browser. Route it from `act` to the owning system and validate it before changing state. A refusal must leave the company unchanged. See the [coding guide](../AGENTS.md#architecture) for the action type, journal and validation steps.

## Reproduce a run

[`replay`](../src/engine/replay.ts) advances to each recorded day, then applies that day's decisions in log order. [Ranked verification](../src/lib/runs.ts) checks each [action shape](../src/engine/validAction.ts) first and rejects a run if the engine refuses any decision. For example, a bot hiring two claims handlers after opening an office can record both hires on day zero.

```json
[
  [0, { "kind": "office", "city": 2 }],
  [0, { "kind": "staff", "team": 1, "delta": 1 }],
  [0, { "kind": "staff", "team": 1, "delta": 1 }]
]
```

Each ranked staffing decision changes headcount by one. A single `delta: 2` fails validation even if a local simulation accepts it.

[`stream`](../src/engine/core.ts) resets the random generator from the seed, day, channel and entity. Household claims use channel 8 with entity `householdId + 1`. Partner settlements use entity 0. Removing a customer or reordering the book leaves other households' random draws intact. Preserve the order of draws within each stream. The reset to channel 11 runs every day, including days without a monthly review, because the closing generator state is saved.

Customer reactions to misconduct use [separate streams](../src/engine/conduct.ts). Channel 19 draws once per application within a household. Channel 20 draws for each valid claim reduced by a hidden exclusion, keyed by claim ID. A wrongful automatic refusal always triggers both reactions without a draw. Publishing a rumour consumes no random draws.

## Check a refactor

Run these focused tests from the project root.

```sh
node --import tsx --test tests/dailyLoop.test.ts tests/day.test.ts tests/claimStreams.test.ts
node --import tsx --test tests/runs.test.ts tests/save.test.ts tests/saveReset.test.ts
```

For a change that should preserve behavior, replay the same seed, initial parameters and [decision log](../README.md#saves-and-replay) on both revisions. Compare daily cash, policy counts and generator state to find the first day that differs. Check [serialized saves](../src/stores/save.ts) around month and year boundaries and resume a save from the earlier revision.

Household records are positional. Loading regenerates households from the seed and initial parameters, then restores their mutable fields in the saved order. Review the [save compatibility rules](../AGENTS.md#saves-and-storage) before changing that order.
