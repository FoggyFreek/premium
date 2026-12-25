# Reinsurance in Premium Inc.

## Implemented rules · 0.70.0

New campaigns use the expanded catastrophe model. Older saves can buy reinsurance and keep their original hazard settings so decision replays remain reproducible. Event XL and annual stop-loss can be bought separately or together. The first available term begins after the first trading year. Choose in advance and review the selection every December. The engine locks annualized premium B at the start of the term and charges 1/365 of the annual price each day.

| Treaty | Retentions as % of B | Base annual prices as % of B, in the same order | Maximum annual recovery |
|---|---|---|---|
| Event XL | 3%, 6%, 12% per incident | 4%, 2.8%, 1.5% | 30% of B |
| Stop-loss | 85%, 95%, 105% in aggregate | 2.7%, 0.95%, 0.4% | 31.5% of B |

XL pays the entire eligible excess until its annual limit runs out. Stop-loss pays 90% above the threshold on the residual losses. Its price halves with XL because XL absorbs part of that risk. On a €4m book, 6% XL costs €112,000 and retains €240,000 per event. A €1m covered crash would return €760,000 with a fresh limit.

Each layer has its own renewal adjustment. Start at 100% of the applicable base price, including the stop-loss discount when XL is selected. Subtract 10 percentage points for each covered year without a recovery or add 20 points for a year with a positive incurred recovery, between 50% and 150%. For example, a 2.8% XL rate falls to 2.52% after one claim-free year. A recovery in the next year raises it to 3.08%. Paid and outstanding recoveries count at renewal. A later settlement cannot reprice a bound year. Changing retention preserves the adjustment, while a year without that layer resets it.

The covered share of each claim is the smaller of 100% and B divided by annualized premium at notification. Doubling a book midyear therefore covers half of each subsequent claim. An event spanning New Year stays with its original treaty. Pending recoveries reduce required capital. Cash arrives on settlement, with no reimbursement for a rejected claim. The statement shows gross claims and records cash recoveries as negative costs. Old contracts can continue settling. Reported net costs therefore reflect the payment year.

### Concentration risk

Each new incident samples eligible policies before that day’s sales. The event has a single ID across lines and policyholders. Waiting periods, risk measures, excesses, coverage levels and partner handling still apply. The losses arrive together, with a seven-day response window for temporary staffing subject to the emergency card deadline. A surge can hurt service and reputation even if reinsurance covers the money.

| Incident | Annual chance | Exposed book | Mean claims per incident¹ |
|---|---:|---|---:|
| Motorway pile-up | 22% | Cars, motorbikes and campers in one province, maximum 40 vehicles | 21 |
| Coordinated theft spree | 12% | Urban theft and burglary exposures in one province | 58 |
| Epidemic cancellations | 6% | Nationwide travel cancellation cover | 407 |

¹ Standard uninsured sample below. There were 46 pile-ups, 49 sprees and 19 epidemics. These game parameters are illustrative. A province represents the catchment for a motorway incident. The simulation does not track individual travel routes. Spree events are additional to existing longer theft waves.

Weather intensity up to 1.6 keeps previous behavior. Above that level the extra multiplier rises quadratically, reaching 8× at intensity 2.5 for each of frequency and severity. It applies only to the matching local peril. At the maximum, their combined effect can be very large. The seeded weather calendar itself is unchanged.

### Live engine balance test

The initial 160-seed calibration exposed underpriced XL after adding the new incidents. Mid-level XL returned €166,192 on average against €51,939 charged across two terms. After repricing, 100 different seeds ran through the actual engine for each strategy. Counts below are companies surviving three years out of 100. Costs and recoveries are mean cumulative cash flows in the standard scenario, including early exits.

| Strategy | Standard | Extreme storm | Bad year | Premium | Recovery |
|---|---:|---:|---:|---:|---:|
| Uninsured | 90 | 45 | 44 | €0 | €0 |
| XL 3% | 94 | 78 | — | €276,965 | €323,171 |
| XL 6% | 94 | 79 | 47 | €193,136 | €229,218 |
| XL 12% | 94 | 73 | — | €103,240 | €121,792 |
| Stop-loss 85% | 92 | — | 64 | €183,875 | €212,949 |
| Stop-loss 95% | 91 | 51 | 56 | €64,726 | €60,619 |
| Stop-loss 105% | 90 | — | 49 | €27,215 | €11,009 |
| XL 6% + stop-loss 95% | 94 | 78 | 60 | €226,318 | €242,501 |

The previous uninsured balance yielded 99 survivors with these seeds. Under the expanded model, 38 uninsured companies saw at least €500,000 of gross claims for one event within a quarter in years two or three. In the standard scenario 62 companies paid more than they recovered for XL 6%, 77 for stop-loss 95% and 65 for both. Large recoveries pushed average XL payouts above premiums in this sample. XL may still be cheap for exposed books. A one-company difference is weak evidence.

The bot uses office index 1, all eight products at 113% of base, fortnightly staffing, first response choices, no partner purchases and no investments. It elects cover for years two and three. The storm test adds a year-three storm on day 150 at intensity 2.5 using the historical storm reaching the most settlements. The bad year raises base severity 30% across all lines in year three. Dashes indicate untested combinations. These stresses are separate experiments. The test does not measure full-campaign survival or optimal play.

Run the following from the project root. Index 0 generates individual results, and −1 summarizes them. The 1 selects one worker. Omit --holdout for the calibration seed series. Results go to reports/mixedBalanceHoldout and reports/mixedStormHoldout.

~~~powershell
node --import tsx scripts/treatyBalance.ts 100 1 0 --holdout
node --import tsx scripts/treatyBalance.ts 100 1 -1 --holdout
node --import tsx scripts/treatyBalance.ts 100 1 0 --holdout --storm
node --import tsx scripts/treatyBalance.ts 100 1 -1 --holdout --storm
~~~

---

## Archived feasibility study · before implementation

The original experiment below used a separate cash-flow replay and preliminary prices. The implemented rules and final balance results are above.

Offer **optional event excess of loss (XL)** first if catastrophes become a material threat. Give the player a choice of retention at annual renewal and show the maximum recovery, annual premium and remaining capital after a sample event. Offer annual stop-loss separately for sustained claims pressure. Under the current balance, keeping cash was usually sufficient. Neither treaty merits a mandatory purchase.

## What the contracts do

[Munich Re’s glossary](https://www.munichre.com/ca-non-life/en/solutions/glossary.html) distinguishes protection against one occurrence from protection against a period’s aggregate losses. Stop-loss is itself a form of non-proportional XL. A storm can produce hundreds of small claims that together trigger event cover. Unrelated claims throughout the year can trigger stop-loss even if no storm qualifies. Quota share would also cede routine business, making it a less direct fit for the goal of retaining normal profits while limiting exceptional losses. [Swiss Re’s guide, pp. 25–26](https://www.swissre.com/dam/jcr%3A1ec8b4cd-dafc-411f-aafd-385d6517ccfd/pub_proportional_non_proportional_en.pdf#page=26) describes applying aggregate protection to losses retained after other cover.

For a company starting the year with €4m of annualized direct premium, the test terms work as follows.

- **Event XL** pays losses above €200k per named hazard, up to €1.2m total for the year. A €1.4m event leaves €200k plus the treaty premium with the player. The limit is then exhausted.
- **Stop-loss** pays 90% of annual paid claims between €4m and €5.4m. At €4.8m it pays €720k. The player retains 10% within the layer and everything above it.
- **Combined** applies event cover first and counts only retained losses toward stop-loss. The combined premium reflects that overlap.

The test fixes euro amounts at renewal using opening annualized premium B. Event retention is 5% of B and the annual limit is 30%. The aggregate layer starts at B and ends at 135% of B. This avoids moving thresholds as the book grows. It is a paid-loss approximation, with no adjustment for actual earned premium.

## Paired results

Each cell counts companies that stayed above or at the daily solvency floor throughout year three, out of the same 240 companies. Recoveries arrive immediately in this table. The annual prices assume the stress mix described below.

| Cover | Mean price | Ordinary | Day 180 shock, 20% of B | 35% | 50% | All payments +40% |
|---|---:|---:|---:|---:|---:|---:|
| None | €0 | 239 | 207 | 127 | 33 | 136 |
| Event XL | €91,202 | 238 | 235 | 235 | 203 | 126 |
| Stop-loss | €145,259 | 238 | 210 | 135 | 34 | 172 |
| Combined | €180,416 | 238 | 235 | 235 | 207 | 169 |

The 35% shock averaged €1.50m. Event XL saved 108 companies and left €1.20m more capital on average after premium. Stop-loss paid €899k on average over the full year, yet saved only 12 and caused four additional failures. Many companies breached the floor before cumulative claims reached the threshold. In the bad year, stop-loss saved 37 and cost one, averaging €743k in net recoveries. Event XL saved two and cost 12. Full-year cash comparisons include post-breach payments to isolate treaty economics.

**Timing matters.** With a 30-day delay, event XL survival under the 35% shock dropped from 235 to 150. Bad-year stop-loss survival dropped from 172 to 145. For gameplay, consider crediting confirmed recoveries against outstanding claims before the daily bankruptcy check, then clearing the credit on payment. Otherwise explain that players need cash to bridge the delay. Avoid double counting cash and credit.

## Pricing and balance

The stress price assumes 90% ordinary years, 5% with a 35% shock and 5% with 40% higher payments. The two other shock sizes are sensitivity tests at unchanged prices. Each premium rate equals 130% of weighted total recoveries divided by total B on 120 calibration seeds. The resulting rates were 2.13%, 3.38% and 4.20%. These frequencies, loading and terms are design assumptions, not market quotes or measured game frequencies.

**Using only existing game risk** to price cover gave very different results. Average annual premiums were €7,378 for event XL, €37,367 for stop-loss and €41,418 combined. Average recoveries were €2,129, €23,596 and €25,517. Survival was 239, 238 and 238 versus 239 uninsured. With opening surplus capped at 15% of B, the counts were 190, 179 and 179 versus 189 uninsured. A premium can exhaust a thin buffer before protection triggers. One or two failures are too few to establish an ordinary-year survival advantage.

## Reproduction and scope

Run from the repository root with dependencies installed.

~~~powershell
node --import tsx scripts/reinsurancePaths.ts 0 360
node --import tsx scripts/reinsurance.ts
~~~

The first script writes daily paths to reports/reinsurance. The second writes native.json and stress.json. Seeds 0–119 by index price the treaties, indices 120–359 test them. Mean test B was €4.29m. The bot uses office index 1, all standard lines priced 13% above base, fortnightly staffing, first card choices and no investments or partnerships.

The replay holds operations fixed, charges 1/365 of the annual premium daily and adds cumulative recoveries before testing capital against required capital. Event payments use hazard IDs from year-three reporting quarters. Aggregate payments include all claims paid that year. The shock adds a single immediate payment. The bad year scales each payment, leaving claim counts and pending reserves unchanged. Gross paths continue after a bankruptcy so every option sees the full year. A breach remains a failure even if capital subsequently recovers.

This isolates one year of financial survival. It does not simulate changes to player behavior, takeover, licence loss, feedback into staffing or underwriting, reinsurer default, or multiyear renewal pricing. Before shipping, test different books and stress frequencies and reconcile recoveries with pending reserves in the live ledger.

