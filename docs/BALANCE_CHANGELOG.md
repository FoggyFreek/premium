# PREMIUM balance notebook

All parameters remain experimental. The harness and the game share a fixed daily tick. Unless specified, the tests start at seed 1 and run up to 20 years. Financial percentages below use actual paid claims. Early failure is counted against the year-five profit target.

## 0.1.0 · First calibration

Started with the requested frequencies, severity, volatility, costs and deadlines. The first 12 seeds produced a 79.26% fair median combined ratio in year five, and only 41.67% of passive companies failed in years 8–15. The passive bot opened a Highfold office and then waited.

## 0.2.0 · Acquisition and staffing

- Reduced initial line prices by about 12%. The old rates in line order were €310, €645, €163, €105, €212, €405, €253 and €340. The new rates are €273, €568, €143, €92, €187, €356, €223 and €299.
- Increased annual central overhead from €120,000 to €220,000. Increased new policies per winning sample from five to seven and reduced the premium capital charge from 23% to 12%. These are startup assumptions. Fraud-system upgrades now credit the existing system.
- A 20-seed rerun moved passive failures into the requested window in every run. The fair ratio fell to 57.56%. The queue had been treating the normal review period as backlog, inducing sick leave and suppressing actual payments.
- Discounted routine review days from excess workload and made bots check capacity every two weeks. In 20 seeds, the fair median recovered to 87.82% and the unchecked fraud penalty was 14.97 percentage points.
- The first 200-seed run returned fair and balanced medians of 90.34% and 90.01%. No fair run held the full recommended cash buffer throughout. Increased the bot’s cash margin above the recommended level and adjusted opening rates and subsequent discounts. At a 10% opening markup, average fair profit over the first four years was still negative. Raising that markup to 13% and reducing prices by 15.1% after three years produced positive early fair profit. In 200 seeds the fair and balanced medians reached 96.21% and 95.56%. The greedy early profit gap was −90.86% and revocation was 50.5%.

## 0.3.0 · Customer treatment and case costs

- Changed the excluded share for buried terms from 9% to 13%. Reduced the criminal bot's post-investigation misleading-sales frequency from one fortnight every 126 days to one every 154 days. The criminal opens with misleading sales enabled continuously until a public investigation. This is a strategy assumption, and the revocation rate depends on it.
- In 200 seeds per strategy, greedy early profit rose to 39.58% above fair, and 31.5% of criminal runs reached revocation. No required starting frequency, salary, deadline or regulator formula changed.
- Browser playtest on 14 December 2026 reached 14 February in year one. Three products and three employees were active. The observed €32.64K earned premium, €17.72K paid claims and €286.33K costs included startup investments and an audit. Solving an invoice case gave an 81.4% improvement. First-year telemetry is insufficient to evaluate a five-year target. Kept the economic settings and corrected commission removal after a broker case, restricted line-specific cases to relevant products, and aligned earned premiums and payments in the register.
- Final run with seeds 1–200 per strategy and the additional unchecked-fraud control passed all 16 implemented checks. The fair and balanced year-five medians were 96.19% and 95.55%, with 83% and 87% profitable. Greedy early profit exceeded fair by 34.52%. Unchecked fraud added 11.22 loss-ratio points. All 85 fair runs meeting the buffer and shock conditions survived. This is a conditional subset.

## 0.5.0 · Analytics data room, object types, trends and risk measures

- Removed the hidden case faults and their parameters (`casesMin`, `casesMax`, `deviation`, `insight`, `discount`, `fixMin`, `fixMax`, `blindMin`, `blindMax`, `caseCost`, `effect`, `hintDays`). The Brennick repair-shop concentration now follows fraud-ring years.
- Added object types and perils per line (`src/config/risks.json`), normalised so each line keeps its average frequency and severity. Added emerging trends (`trendsMin`, `trendsMax`, `trendStrength`, `trendRamp`, `trendFirst`); every game starts an e-bike theft wave in its first two years.
- Wholesale agreements now report individual claims. Expected losses still equal premium × loss ratio.
- The fair and balanced bots add the first non-exclusion measure an analyst signal suggests. Set `NO_MEASURES=1` to switch this off.
- 40 seeds per strategy with measures: fair and balanced year-five medians 81.84% and 82.79% (target 92–98%), greedy early profit lift −52.07%, unchecked fraud lift 6.11 points. All other checks passed.
- 40 seeds per strategy with `NO_MEASURES=1`: fair and balanced medians 96.83% and 97.05%. Fair profitable at year five 67.5% (target 70%). Unchecked fraud lift 9.69 points (target 10–15); the unchecked control no longer has an unsolved Brennick case. Greedy lift 429.91% because early fair profit is close to zero. The base engine calibration holds; the measures as currently sized take about 15 points off the combined ratio for a bot that adopts every suggestion. Not yet retuned.

## 0.6.0 · Analyst studies unlock risk measures

- Risk measures, proof of purchase, the 14-day waiting period and frame registration start locked. Only the bundle discount stays a free product switch. Saves from earlier versions keep any measure or switch already in their terms.
- The cube now records expected claims and claims cost at the pricing basis (before trends, events, fraud rings and reviews). Analysts flag a product when frequency, average claim or loss ratio runs at least 25% (20% for loss ratio) above that basis with z ≥ 2 and at least 8 claims.
- Added `studyDays` (12), `studyFee` (8000) and `insight` (0.5 reputation per new discovery). A study on the area the player selected either points to a deeper level, finds a root cause that unlocks its measures, or closes as normal variation, a regional event or a portfolio-wide spread. Line-wide terms only follow from a broad cause.
- Trend severities raised for the theft, medical, pipe and battery trends so they show in average claims as well as frequency.
- The fair and balanced bots now play the loop: study each alert, follow leads, adopt the first non-exclusion measure found. They no longer start with proof of purchase.
- 40 seeds per strategy: fair 99.32% (target 92–98%) and balanced 97.24% year-five medians; fair and balanced profitable at year five 42.5% and 62.5% (target 70%). Unchecked fraud lift 13.77 points, now in range. Greedy early profit lift 177.2% (target 30–50%). All other checks passed.
- Same batch with `NO_MEASURES=1` (no studies, no proof of purchase): fair 109.98%, balanced 105.88%. Studying the data room is worth about 11 points of combined ratio. A cheaper, faster study (€3,000, 10 days) did not move the medians beyond seed noise. The gap to target comes from proof of purchase no longer being available from day one. Not yet retuned.

## Sensitivity check

Each point uses 200 seeds per strategy. The opening configuration retains MH 0.35.

| Moral hazard | Fair median year-five ratio | Balanced median year-five ratio | Fair profitable at year five | Balanced profitable at year five |
| --- | ---: | ---: | ---: | ---: |
| 0.10 | 82.16% | 81.50% | 99.5% | 100% |
| 0.35 | 96.19% | 95.55% | 83% | 87% |
| 0.60 | 136.68% | 110.60% | 0% | 0.5% |

At 0.60 no fair runs qualified for the buffered shock check. The ratio median uses available year-five observations, including partial years ending in failure. Profitability uses the full cohort. The same seeds informed tuning and evaluation. Independent playtesting and fresh holdout seeds are still needed.

## 0.3.1 · Sampling and independent validation

The consecutive-seed holdout, 10001–10200, missed the greedy profit target. Its early profit gap was −10.86%. Adjacent xorshift states shared similar initial draws, particularly for motor insurance penetration. The batch generator now strides through the full 32-bit range using an odd multiplier and records the actual seed for every run. Single-run seeds retain their old interpretation.

With dispersed seeds starting at 1, the 13% exclusion assumption produced a 1.63% early advantage. Increasing the excluded share to 16% raised the advantage to 39.90%. The final calibration batch passed 16 of 16 checks. The independent batch starting at 10001 passed 15 of 16. The greedy gap was 18.30%, below the 30–50% goal. Early net earnings are small compared with total claims, which makes the relative gap sensitive to severe losses. Retain the experimental flag and keep the independent batch separate.

| Latest run | Fair median Y5 | Balanced median Y5 | Fair profitable Y5 | Balanced profitable Y5 | Greedy lift | Revoked |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Calibration | 94.90% | 94.77% | 87% | 94% | 39.90% | 29.5% |
| Validation | 95.55% | 94.75% | 88.5% | 91% | 18.30% | 31% |

Reproduce with `npm run sim -- --strategy all --seed 1 --out reports/final` and `npm run sim -- --strategy all --seed 10001 --out reports/validation`. The earlier moral-hazard sweep used the 0.3.0 settings and consecutive seeds.

## 0.4.0 · Investment advice

Added seven-day sector histories and a consultant department. Each consultant covers ten sectors at skill three and earns the specialist salary. Initial forecast noise is 1.6 daily volatility units at one effective skill point. Error decreases with training and headcount. Insider trading reveals the next ordinary move and credits the existing annualised bonus to cash on actual holdings. It no longer raises public prices. Event shocks remain unpredictable. Existing saves gather new price history after the next tick.

The five-year balanced smoke run at seed 42 produced a 93.18% combined ratio in year five with positive earnings. This strategy does not hire consultants or use foresight. Unit tests cover wages, uncertainty, price independence and regulatory consequences. No fresh Monte Carlo calibration has been performed for these choices.

## 0.6.1 · Partner portfolios

- Partner deals are no longer an aggregate wholesale book. Each partner in `world.json` names a product line, a target book (`share` of matching households, `size` against `partnerBook`), its selection (`selection`, positive for careful customers), its terms (`cover`, `excess`) and its tariff, set so the book prices at `target` expected loss ratio on the pricing basis (±8% noise). Standard market rates run near a 100% expected loss ratio, so targets of 72–82% put partner tariffs at roughly 1.15–1.35× market; concentrated books (Saltmere homes, Aurel students) sit higher.
- Services: `commission` for distribution, plus `accept.fee` and `claims.fee` for delegated acceptance and claims. Terms are `none`, `offered` (player's choice) or `required` (dictated). Acceptance quality is `strict` (chance to refuse a flagged risk) and `conduct` (complaint chance per policy sold). Claims quality is `days`, `detect` (fraud caught) and `leakage` (payout above the claim). Growth and retention apply to partners that keep distributing.
- Purchase price is premium × `acquisition` × `purchase`. Added `offerValid` (120 days): unanswered offers lapse and their households return to the market.
- Claims sampling now weights households by policy count, because partner groups are larger than direct ones. With no partner signed, the draw sequence is unchanged.
- The random stream after setup moved, because offers no longer draw from the game generator. Seed-specific statistical tests moved seed where needed. A 12-seed balanced batch (seeds from 1, five years, bots never buy portfolios) gave a 96.38% year-five median and 50% profitable, within seed noise of the 0.6.0 40-seed figures (97.24%, 62.5%). Not recalibrated.

## Sector markets and consultant reports

I used historical ETF returns and correlations as guides for the fictional sectors. The annual drift and volatility settings in balance.json are rounded gameplay assumptions. They exclude the game's separate event shocks. The quoted correlations are historical comparisons from PortfoliosLab, whose rolling figures change over time.

- [Green and Fossil (ICLN and XLE)](https://portfolioslab.com/tools/stock-comparison/XLE/ICLN) both had large swings, often in different years. The model targets 0.45 correlation.
- [Tech and Health (XLK and XLV)](https://portfolioslab.com/tools/stock-comparison/XLK/XLV) had very different losses in 2022 and rebounds in 2023. Tech has higher risk and drift, with a pair correlation near 0.55.
- [Bonds and Real estate (AGG and VNQ)](https://portfolioslab.com/tools/stock-comparison/AGG/VNQ) had low historical correlation around 0.06. Bonds also take one tenth of the equity crash shock.
- [Defence (ITA)](https://portfolioslab.com/tools/stock-comparison/ITA/SPY) and [Energy (XLU)](https://portfolioslab.com/tools/stock-comparison/XLU/SPY) use broad-market exposures of 0.74 and 0.48. Energy represents power utilities because Fossil already covers oil and gas.

Consultants estimate the full return for each fixed 90-day period. Staffing and whole skill levels change precision. The cash buffer and positions stay live. The daily insider tip still covers only the next regular close.

## Sector news and The Daily Paper

Each seed gives one sector an opening advantage that halves annually. The market desk draws from 32 stories. Each cycle covers all eight sectors in random order. Stories arrive 26–38 days apart after the first issue. World shocks can delay them. News changes prices immediately and shifts annual drift with a 120-day half-life. The current drift influences the odds of good or bad news. Consultants incorporate the effects when their next report starts.

Conflict, oil shocks, climate deals, crashes, storms and floods pause play for a newspaper edition. Same-day shocks share an edition. Wildfires and routine market stories stay in the desk. In the first year of seeds 1–50 with an office in Aurel, there were 556 routine stories and 79 editions, with at most four editions in a year.

## 0.8.0 · Eight product lines

New companies use the following annual base premiums and per-claim deductibles, in euros. The frequency and mean damage columns are inputs before risk, coverage, fraud and deductible adjustments. The last column pools incurred claims and allocated costs over earned premiums in year five for the 84 fair companies that reached that report.

| Product | Base (range) | Deductible (range) | Frequency | Mean damage | Combined |
|---|---:|---:|---:|---:|---:|
| Car | 650 (150–2,500) | 150 (0–1,000) | 11% | 3,950 | 91.1% |
| Motorbike / moped | 400 (40–1,500) | 100 (0–500) | 8.5% | 3,025 | 94.5% |
| Bike / e-bike | 125 (15–500) | 25 (0–250) | 5% | 1,525 | 92.4% |
| Travel | 120 (20–500) | 50 (0–150) | 6% | 665 | 94.4% |
| Caravan / camper | 320 (50–2,000) | 250 (0–1,500) | 4.5% | 4,250 | 97.7% |
| Home buildings | 285 (75–1,200) | 250 (0–1,000) | 3% | 4,900 | 90.5% |
| Home contents | 145 (25–600) | 100 (0–500) | 4% | 1,625 | 95.5% |
| Liability | 60 (10–250) | 0 (0–250) | 1% | 1,050 | 96.3% |

The prices use Dutch retail examples as guides. Claim parameters reflect the simulation, including its policy-day allocation of overhead. Low-premium liability needs a lower loss ratio to cover its share. I reduced the share of damage excluded by buried terms from 16% to 6% to curb the greedy strategy’s early advantage. Its 46.7% relative lift represents a smaller average cumulative loss over four years (€156k versus €293k for fair).

Run `npm run sim -- --strategy all --runs 96 --years 20 --seed 1 --out reports/economics-08`. The seven strategies passed 15 of 16 checks. Fair and balanced median year-five combined ratios were 93.17% and 92.36%. Including early failures, 76.04% and 78.13% earned a year-five profit. Across the first 32 matching seeds this improved from 11 to 25 profitable fair companies and from 17 to 26 profitable balanced companies.

Unchecked fraud added 15.046 percentage points to the loss ratio against a target of 10–15. A separate 40-run sample per strategy with seed 81173 over 20 years gave 12.682 points for unchecked versus fair. Across all 136 pairs the difference was 14.351 points. The additional fair sample had a 92.32% median combined ratio and 70% profitable in year five. Targets and simulation strategies stayed unchanged.

## 0.9.0 · Pricing forecasts and category demand

Each line has its own purchase propensity, price sensitivity and tolerance for a gap with an incumbent. These are gameplay choices. Travel and bicycle customers react most to price changes. Liability and buildings customers tolerate larger gaps. The live sales engine and the chart use the same per-household purchase probabilities, including renewals, regional prices, local demand, underwriting and targeted measures. The chart estimates conversion among eligible direct quotes. It also shows expected policy volume over a full quoting cycle.

Estimated loss ratios weight both expected payouts and premium by the chance of a sale. The estimate uses historical peril risk, deductibles, the remaining waiting period, current staffing and automatic fraud detection. It assumes manual referrals are approved and excludes partner terms, emerging trends, shocks and future staffing changes. An unstaffed launch can still show more than 100% expected loss. Operating expenses are separate.

### Controlled forecast check

Run `node --import tsx scripts/forecast.ts 128 81173`. The real daily engine ran 128 seeds at each of 80%, 100% and 120% of the starting premium. The scenario fixes reputation, rival rates and local risk, staffs the first three teams, uses level-three fraud checks and removes shocks, trends and partner releases. The table shows default prices. Sales percentages use expected quotes as the denominator, and loss ratios are weighted by earned premium. The final column is from the separate 20-year scenario below.

| Line | Demand | Sold | Estimated loss | Incurred loss | Fair Y5 combined |
|---|---:|---:|---:|---:|---:|
| Car | 30.88% | 30.96% | 95.28% | 94.64% | 91.7% |
| Motorbike / moped | 30.06% | 30.24% | 93.17% | 95.85% | 94.9% |
| Bike / e-bike | 31.00% | 31.08% | 88.60% | 86.75% | 98.9% |
| Travel | 27.14% | 27.42% | 63.55% | 62.73% | 93.4% |
| Caravan / camper | 29.06% | 28.56% | 84.67% | 83.92% | 97.2% |
| Home buildings | 30.69% | 30.47% | 71.40% | 74.92% | 88.5% |
| Home contents | 29.55% | 29.42% | 62.54% | 67.19% | 95.5% |
| Liability | 32.76% | 32.70% | 25.54% | 26.12% | 96.0% |

Across the 24 pooled comparisons, the largest absolute gaps were 0.50 percentage points for demand and 4.65 points for loss ratio. Individual games can vary much more.

### Company balance

Run `npm run sim -- --strategy all --runs 96 --years 20 --seed 1 --out reports/pricing-09`. All 16 checks passed in 672 runs, with no change to strategy definitions or target ranges. Median year-five combined ratios were 93.81% for fair and 93.46% for balanced. Each had 74 profitable fifth years in 96 starts. The table pools incurred claims and allocated expenses over earned premiums for the 82 fair companies that reached the fifth report.

The new selling dynamics initially gave the greedy strategy a 59.18% early advantage. Reducing the share excluded by buried terms from 6% to 5% brought that to 41.09%. Both strategies still lost money on average over the first four years (€197k greedy and €334k fair). The results use the calibration seeds and do not guarantee the same outcomes in other campaigns.

## 0.10.0 · Research and development

- Replaced the five fraud scoring levels (`fraud1`–`fraud5`) with four systems, 22 projects and quarterly roadmaps. Added the Product & ICT team and the `rd*`, `breach*` and `instant` parameters. `maintenance` is now the yearly upkeep of delivered projects (5% of their cost).
- Raised `system` from 0.08 to 0.10 per fraud level, lowered overhead from €220,000 to €215,000 and raised starting cash from €5.0M to €5.1M to pay for a first development team.
- The first calibration bankrupted 42 of 48 fair companies. Cheaper entry projects, a basic level of automatic checks and a smaller bot budget brought the fair median back in range.
- Debt initially vanished in the late game. Its growth now rises with system quality, so larger systems need steady maintenance.
- Fair bots deliver a median of 2 projects by year one, 4 by year two, 8 by year five, 16 by year ten and all 22 by year fifteen. They see about 0.3 disruptions a year.
- Neglect hurts but rarely ends a company by itself. Greedy companies deliver about six projects and finish with debt near 50, and 77 of 96 still survive 20 years.

### Controlled forecast check

`node --import tsx scripts/forecast.ts 128 81173`, now with the fraud rules engine, databank and network analysis delivered and disruptions switched off. The last column is from the 20-year scenario below.

| Line | Demand | Sold | Estimated loss | Incurred loss | Fair Y5 combined |
|---|---:|---:|---:|---:|---:|
| Car | 30.88% | 30.89% | 90.97% | 90.30% | 91.1% |
| Motorbike / moped | 30.06% | 30.14% | 88.96% | 89.49% | 92.7% |
| Bike / e-bike | 31.00% | 31.05% | 84.64% | 82.85% | 101.6% |
| Travel | 27.14% | 27.34% | 60.61% | 60.17% | 101.1% |
| Caravan / camper | 29.06% | 28.69% | 80.77% | 78.23% | 96.8% |
| Home buildings | 30.69% | 30.45% | 68.13% | 73.25% | 91.9% |
| Home contents | 29.55% | 29.36% | 59.65% | 62.50% | 100.1% |
| Liability | 32.76% | 32.63% | 24.40% | 25.38% | 111.9% |

Across the 24 pooled comparisons, the largest absolute gaps were 0.37 percentage points for demand and 5.53 points for loss ratio.

### Company balance

`npm run sim -- --strategy all --runs 96 --years 20 --seed 1 --out reports/rd-final`: 14 of 16 checks pass in 672 runs. Median year-five combined ratios are 94.89% for fair and 95.08% for balanced, with 69 and 73 profitable fifth years in 96 starts. Greedy early profit lift is 51.9% (target 30–50%) and criminal revocation 47.9% (target 25–45%).

From seed 81173, 12 of 16 pass. Fair and balanced profitability at year five (65.6% and 69.8%, target 70%), greedy lift (51.6%) and unchecked fraud lift (16.6 points, target 10–15) miss. With 96 runs a percentage of companies carries a sampling error of about five points. Greedy lift misses in both batches and is the first candidate for retuning.

## 0.10.1 · Routine request frequency

Reduced routine requests from 2 to 0.5 per minute at normal speed. Three five-year simulations generated 151 requests against 609 in the preceding browser runs. Emergency pauses and the five-day response window are unchanged. See reports/pace-two/README.md for the strategies and limitations.

## 0.11.0 · Claims, prevention and customer trust

Above 50 reputation, positive gains scale with the remaining distance to 100. At 90, players earn 20% of the usual gain. Negative changes retain their full weight. Each month 2% of the excess above 50 fades. A legitimate claim flagged in error no longer earns fast-payment credit.

Quarterly reviews use the same local risks, deductibles, trends and event multipliers as the claims sampler. Prevention compares expected gross losses on the same insured exposure, keeping exclusions fixed. The 90-day forecast uses the actual anniversary schedule with prices fixed at quarter close. It counts direct business, including renewals, and tracks actual issues separately. Prior exports replay using their original reputation rules.

Five-year engine runs on seed 736259 ended at 84.2 reputation in Aurel, 82.6 in Brennick and 81.9 in Highfold. Keeping a single claims handler from the first staffing review in year five pushed all three to zero by year end. This is a stress case. Outstanding claims can still raise displayed capital by delaying payment.

## 0.12.0 · Annual reinsurance and concentrated losses

Optional event XL and aggregate stop-loss start at annual renewal. Each offers three retention levels. Severe local weather increases both claim frequency and damage. Motorway pile-ups, coordinated theft sprees and epidemic travel cancellations can produce many claims together. Older saves keep the previous event settings.

The 100-seed three-year holdout produced 90 uninsured survivors versus 99 under the earlier risk settings. Event XL at 6% retention raised extreme storm survival from 45 to 79. Stop-loss at 85% raised bad-year survival from 44 to 64. See [REINSURANCE.md](research/REINSURANCE.md) for terms, pricing caveats and reproduction commands.

## 0.13.0 · Specialist openings and claims inflation

- General overhead rises linearly from 25% of the local amount at launch to 100% at €5M of annualized premium. One or two products add 0.11 to the service term in direct demand, three add 0.055 and larger catalogues receive no boost. Pricing previews count the draft line.
- Aurel retains skill 4 across departments. Brennick recruits fraud investigators at 4.5, Highfold recruits developers at 4 and Saltmere recruits analysts at 4 while paying 25% less overhead.
- From day 30, an analyst can review the largest active product for proof of purchase if no measure has been unlocked. The review uses normal study slots, time and fees. The Data Room also summarizes estimated prevention by combination over four completed quarters.
- Beginning in year six, claim severity rises by three percentage points of the original basis per year up to 30%. Two lines face another 30 points for two years at a time. The seed determines the first pair. The product forecast reflects this pressure while historical comparisons retain the original pricing basis.
- Acquisition and roadmap previews show the remaining margin above the solvency minimum. Contract histories show treaty effects including unsettled reserve relief. Existing saved games switch to the new rules on their next tick. Existing staff keep their skills.
- Run the 176 matched campaigns with `node --import tsx scripts/campaign.ts 17 42 91 238 501 777 991 1203`. Output is one JSON object per campaign. Set the SCENARIO environment variable to a comma-separated subset to run fewer cases. Fresh seeds 8013, 36489, 257756, 598106, 748203 and 988675 used `Brennick,Aurel,Highfold,Saltmere,motorHold,mixedHold,priceHold,long`.
- On the eight matched seeds the motor specialist holding prices had five profitable fifth years, up from zero. The full-book strategy holding prices saw six of eight complete twenty years in both versions. The revised endings included four quiet survivors and two trusted giants. Five of six additional long runs finished.

## 0.23.0 · Partner portfolios

- Continuing distributors offer larger books, wider pricing variation and more new sales. Eligible firms can return with new households on annual rounds under default settings. A reputation ten points above 50 reduces the purchase price by 7% and increases the opening premium tariff by 2.4%. Below 50 the adjustments reverse.
- Partner claim severity varies by seed, partner and year. A fifth of draws use 68% of ordinary severity and another fifth use 145%. Other draws range from 88% to 112%. New and renewing contracts follow baseline inflation from year six, up to 60% above the original basis.
- Offer diligence and post-signing reviews compete for analyst capacity. A paid review scores recent results and allows one change to future terms. Existing policies keep their tariff until renewal.
- [42 partner-only trials](research/PARTNER_MANAGEMENT.md) cover three ranked worlds and 12 additional sandbox seeds. The delegated claims strategy with campaigns earned positive underwriting profit in all three ranked worlds. Only the five-year run exceeded its challenge target.

## 0.24.0 · Short selling

- Equity shorts settle into cash as prices move. Borrowing costs 3% annually, margin is 60% and the existing 0.4% trading fee applies each way. Shorts share the gross equity cap with long positions.
- Regulator scrutiny starts at 10% short exposure. Cash shortfalls and adverse price moves can force covers during the ranked trading lock.
- [48 ranked playtests](research/SHORT_SELLING.md) compare consultant signals, public conditions, persistent shorts, long holdings and insider access.

## 0.25.0 · Regional claim risk

- Added seven map statistics and changed regional claim weights across all eight products. Regional tariffs and recent risk comparisons now follow the same claim mix. Base premiums, claim shares, national frequency settings and event calendars are unchanged.
- New games use separate save and decision log keys. Older campaigns stay in their previous storage slots.
- Expanded prevention from 56 to 70 campaigns. Ten regional events change the annual statistics, with local response plans available from the campaign overview.
- The [regional risk report](research/REGIONAL_RISK.md) lists the weights and compares geographic variation and campaign results across 200 matched seeds.

## 0.26.0 · Alternative histories

- Added 12 national characteristics, 24 overlapping era types and evolving provincial economies. All 15 statistics now respond to shared conditions. Travel exposure varies with trips and quiet storm years include ordinary damage.
- National claim frequency, demand, rival prices and event probabilities respond to history. Direct player tariffs remain under player control.
- Added a public archive and analyst investigations in Country. New games use save and decision-log slots 7.
- The [history review](research/ERAS.md) covers 1,000 histories and 192 first-year simulations.

## 0.27.0 · Extreme claims

- New campaigns can promote one existing in-house claim every 183 days at most. Eligible reports start at three times the product’s base severity and have a seeded 20% selection chance. Old saves and exports retain ordinary processing.
- A wrongful refusal brings one complaint after 14–21 days. In 75% of these cases the Board orders payment, fines the company 50% of the filed amount and deducts another 1.7 reputation points. The existing claim remains reserved throughout review. Unattended simulations grant by default.
- Run `node --import tsx scripts/interviewTrials.ts --classic` to compare seeds 1–8 over two years with office 1, all eight products priced at 113% and four handlers. All 32 runs finished. Mean company profit was −€811,835 under ordinary handling, −€817,941 granting every interview, −€819,005 rejecting every interview and −€804,305 following a document and independent check. Blanket refusals produced 13 reversals and €90,548 in fines across 23 interviews. The shortest observed gap was 186 days.
- The review bot recognises specific evidence phrases. The small comparison checks incentives and accounting, and does not estimate player accuracy. Decisions change cash and service, so later portfolios and case counts can differ across strategies.

## 0.28.0 · Claim interviews

All 24 product and peril combinations now qualify. Confirmed one-off incidents bypass the interview. The threshold, seeded 20% roll, 183-day floor, review window and Board rules carry over. Old ranked games and version 1 replays retain the earlier rules.

For 365 days after closure, a verified genuine grant with required proof adds 2 percentage points to product renewal chance. Wrongful refusal costs 4 points, or 8 after reversal. Citing an independent check when catching fraud adds 6 points to in-house detection on that product. Paying fraud costs 6 points. A second wrongful refusal within 730 days adds 10 points to monthly company audit probability for a year, without stacking or adding misconduct evidence.

Mean cumulative reported profit per company, including companies that closed early, in two matched comparisons.

| Strategy | Two years, seeds 1–8 | Four years, seeds 1–16 | Early closures in four years |
| --- | ---: | ---: | ---: |
| Ordinary handling without interviews | −€811,835 | −€2,225,516 | 9 |
| Always grant | −€822,752 | −€2,241,782 | 9 |
| Always refuse | −€786,247 | −€2,128,569 | 7 |
| Correct decision without checks | −€801,068 | −€2,216,040 | 9 |
| Correct decision with checks | −€838,777 | −€2,104,966 | 8 |

- `node --import tsx scripts/interviewTrials.ts` uses the 0.27 opening above. All 40 runs finished. Blanket refusals triggered 12 reversals on 26 files and €53,979 in fines.
- `node --import tsx scripts/interviewTrials.ts --managed` uses the fair bot, with staffing, trading and repricing active, studies and roadmap off. Blanket refusals triggered 56 reversals on 103 files, €277,351 in fines and 59 periods of increased scrutiny, including extensions. The shortest gap in both trials was 183 days.

The two correct strategies use the hidden verdict as an experimental control. Only the verified strategy asks for proof, checks a record and cites it on refusal. These runs measure consequences. They cannot establish how accurately a player can read the evidence. Blanket refusal lost least in the short sample and verified decisions lost least in the longer one. Retaining more customers on an unprofitable book can deepen losses. Different renewal decisions, later portfolios and early closures limit the comparison.

## 0.29.0 · Cyber incidents and claims recovery

Enterprise Architecture disruptions now split into network failures (50%, 3–10 days), data breaches (25%, 7–21 days) and ransomware (25%, 14–35 days). The split uses the original incident draw. Debt, spare maintenance, staffing and resilience matter. A network failure costs one reputation point and reduces sales and throughput. A breach locks in-house payments and direct sales for half the outage, ransomware for the full outage. Both pause studies, automatic fraud checks and development, reduce customer trust and reputation, and cost €25k or €75k plus the existing per-customer charge. In-house claims remain reserved and age in the queue. Delegated settlements and renewals continue. Existing incidents keep their original rules.

Reproduce with Node 24 from the repository root. Run `node --import tsx scripts/cyberSweep.ts --legacy` and repeat without `--legacy`. Each command runs seeds 36489 and 36975 for five ranked years across four offices and six staffing/roadmap choices. The balanced bot holds prices through expansion and does not buy emergency help. All 48 legacy runs matched the pre-change baseline. All 48 new runs finished. Ransomware hit all eight runs without developers. Among the 20 staffed configurations per seed, 36489 had six ransomware runs, 36975 had none. The balanced Brennick runs had no architecture incidents and retained profits of €930,092.97 and €1,023,007.16. The fixed seeds and overlapping strategies make these comparisons unsuitable as independent probability estimates.

For an isolated scenario, run `node --import tsx scripts/cyberSweep.ts --control` and repeat with `--stress` instead. Forcing ransomware after day 1096 in Brennick increased outstanding claims from 18 to 93 on 36489 and 11 to 106 on 36975 before reopening. Direct charges were €172,230 and €176,640. Five-year profit finished at −€178,856.74 and €1,170,992.35 respectively. In the latter run, years four and five incurred €1.136M fewer claims on €825k less premium than the control. Later portfolio and claims paths diverge, so the final profit difference does not measure direct incident cost.

## 0.30.0 · Partner offers

LexAid opens on day one. An independent seeded draw picks another partner and a day from 14 through 28. Later slots are 120 days apart by default, including repeat rounds. Above 50 reputation, the tariff bonus and purchase discount scale linearly to 20% and 50% at 100, previously 12% and 35%. Lower reputations retain their existing terms. Existing saves and older telemetry exports keep the previous rules.

Run `node --import tsx --test tests/partners.test.ts`. On seeds 23 and 24, advancing only the offer calendar for 1,825 days with every offer left to lapse produced 17 offers each versus 30 under the previous defaults. The second offers arrived on days 14 and 23 respectively. This isolates notification frequency from company performance.

## 0.31.0 · Continuous development

Product & ICT now works through one editable queue across quarters. The team earns progress each day and pays each fee at start. The delivery check uses neutral workload and adds 1, 2 or 3 weeks of rework on failure, with automatic delivery afterwards. Idle maintenance applies daily. Targeted sprints retain the existing €25,000 fee, five developer-weeks, three quality points and up to 30 debt reduction. The Daily Paper announces deliveries. Old exports retain quarterly resolution and previously paid plans settle once.

Run `node --import tsx scripts/developmentTrial.ts` to compare 180 days in office 0 with four opening hires, no follow-up decisions and the same three projects in each run. Seeds 42 and 36489 delivered Fraud rules engine, Claims data mart and Security baseline on days 29, 54 and 77, previously all on day 93. On seed 173 the new dates were 32, 65 and 96. The old data mart failed. On 36975 the new dates were 29, 54 and 84, including one seven-day setback for Security baseline, which previously failed. Each pair spent €125,000 in fees with identical payroll. Upfront fees fell from €125,000 to zero at queue time. This small comparison checks timing and costs. It does not measure long-run ranked profitability.

## 0.32.0 · Training fees stop at maximum skill

Payroll charges the training budget only for teams that start the day below skill 5. Salary, HR coaching and skill gains are unchanged. Hiring can lower the team average and restart paid training. Existing saves switch on the next day. Earlier telemetry retains the old charges through the recorded days.

Run `node --import tsx --test tests/hr.test.ts`. On seed 42 with 500 samples, zero turnover, office 0, one Claims hire and €30,000 annual training, skill reached 5 on day 183. At day 200 training cost €15,041.10 versus €16,438.36 under the previous rules. The test also checks the first payroll after migration in plain and compressed saves.

The Founder rerun used seed 36489, all four offices and the same 64 paired strategies as 0.31.0. Each office had 13 R&D plans without HR and three with one HR hire. Each plan ran with €0 and €30,000 training per employee per year, all eight products at 105% price and 85% cover, standard excess, screened partners, prevention, incident response, and portfolio 234. All 128 runs qualified. The 64 zero-budget controls reproduced their previous profits exactly. Average five-year training spend at maximum budget fell from €809,105 to €164,687. Full training beat zero training in 36 of 64 comparisons, up from 23. Profit changes include downstream business and investment decisions on this one seed.

## 0.33.0 · Continuous skill loss

Every staffed department loses 1/365 of a point each day before training and coaching offset the loss. Skill stays between 1 and 5. Teams starting at 5 skip the paid portion of training for that day and still receive HR coaching. Existing saves switch on their next day and older telemetry keeps its original skill progression.

Run `node --import tsx --test tests/hr.test.ts`. With seed 42, office 0, 500 samples, zero turnover, one Claims hire and no HR, skill starts at 4. After 365 days the €0, €15,000 and €30,000 budgets produce skills 3, 4 and 5 respectively. At full HR support the default maintenance budget falls to €8,000.

The Founder check used seed 36489 and the previous five-year settings across four offices. Each office had one developer, either zero or one HR hire, and the same sequence of Fraud rules engine, Claims data mart, Security baseline, Straight-through processing and Ticket system. Across eight runs per annual budget, average profits were €11.02M at €0, €12.37M at €15,000 and €12.22M at €30,000. All 24 qualified. This compares one development plan on a single seed.

## 0.34.0 · Manual sprint capacity

Players can set sprint capacity from 10% to 150%. Active project progress and workload scale together. The original 100% pace remains the default for new games, old saves and replays. The Safe button sets capacity once to target 85% workload or the sandbox overload threshold if lower. Existing payroll, resignation and sick leave rules apply.

Run `node --import tsx --test tests/backlog.test.ts tests/roadmap.test.ts`. On seed 42 with one Saltmere developer, no HR, zero turnover and the Instant settlement chain, 75%, 100% and 150% capacity delivered Ticket system on days 161, 145 and 90. Sick leave on day 180 was 0%, 38% and 38%. Both faster runs sustained overload. On seed 40 with two Saltmere developers and normal turnover, a developer resigned on day 14 at 150% while both stayed through day 60 at 75%. These paired examples check the tradeoff on specific seeds.

## 0.35.0 · Modular products and coverage decisions

Direct product drafts now use three capped perils and optional upgrades, with household selection, regional pricing and an excess per incident. Existing issued terms and pending quotes stay fixed. New or renewed contracts use the revised schedule. Coverage disputes can change claim payments, fines, audit evidence, renewal rates and reputation.

Run `node --import tsx scripts/coverageTrials.ts 32 5`. Across 32 paired seeds, including 3698163126, a seven-line offer with adaptive pricing finished 23 campaigns and earned positive cumulative profit at five years in 10. Optional upgrades raised those counts to 28 and 15. Also changing selected limits yielded 27 finishes and 16 profitable finishes. The pooled combined ratios were 100.52%, 99.94% and 99.48% respectively. The [trial report](research/COVERAGE_TRIALS.md) includes all ten strategies, failure handling and the information available at launch.

Run `node --import tsx --test tests/coverage.test.ts tests/pricing.test.ts` to check the contract lifecycle and settlement stakes. A public documented payment at reputation 50 earns six points. Overturning an underpayment costs ten, and a false public accusation costs twelve.

## 0.36.0 · Specialist distribution

A company with one, two or three direct products can reach more new customers. The per-line increment is 100%, 50% or 20% of the focused distribution allowance, rounded to whole policies and capped by the population represented per household. Four or more products use the original acquisition size. Policy counts, commissions, claims exposure and staffing needs all scale together. Pending applications and direct renewals keep their original group size. The daily claims sampler accounts for the largest group still in force.

With only Claims, Product & ICT and an analyst staffed, training set at the skill maintenance rate, and the same public-data strategy, profitable five-year finishes rose from 2 to 37 out of 48 for one product and from 13 to 34 for two. Completion fell from 46 to 42 and from 44 to 41 respectively. Growth adds exposure to losses and capital pressure.

Run `node --import tsx scripts/specialistTrials.ts 24 5` and `node --import tsx scripts/specialistTrials.ts 24 5 validation`. The [specialist trial report](research/SPECIALIST_TRIALS.md) explains the paired comparisons and includes separate product and longer-term checks. The [regression tests](../tests/specialist.test.ts) cover quoted sizes, market caps, mixed renewals, payroll, saves and replay.

## 0.37.0 · Weather forecasts and three-day alerts

Two seeded cold snaps and two heatwaves per year concentrate ordinary water and building fire losses into four to six days per spell. The simulation normalizes ordinary weights by site, peril and year, excluding days covered by a catastrophe. Changes to the daily sampling rate can change individual claims and later business even with the same annual expected weights.

Run `node --import tsx scripts/weatherTrials.ts`. For the pre-change baseline, run the same company setup and tick through day 730 without weather actions. Each company starts with defaults except €100 million cash, products, turnover and rdIncident set to zero, an Aurel office, standard lines 4–6 and eight extra claims staff. The storm and flood dates matched across versions.

| Seed | Policies at day 730, old → new | Incurred claims in year 1, old → new | Incurred claims in year 2, old → new |
| ---- | -----------------------------: | -----------------------------------: | -----------------------------------: |
| 8    |                13,468 → 13,449 |                  €483,736 → €469,934 |              €2,853,690 → €4,170,352 |
| 91   |                15,775 → 15,775 |              €1,145,412 → €1,188,670 |              €2,861,650 → €2,794,541 |
| 501  |                18,375 → 18,375 |              €1,107,588 → €1,174,945 |              €3,964,092 → €4,009,166 |

At standard reach, three-day alerts reduce storm severity by 14% or flood severity by 15%. Frost and heat alerts reduce frequency by 12% and 14% respectively and severity by 8%. Alerts cost €250 plus €0.10 per thousand residents at standard budget before research. They skip the ramp and catastrophe penalty, stop immediately at expiry and recover audience reach over 21 days.

For seed 8, book a standard Aurel campaign on day 711. Storm Kaja arrives on day 718. The three-day alert reduced local building storm severity by 11.92% that day for €405.40. Two weeks of Weather Ready reduced it by 1.20% that day for €593.24. Across the storm's 30 days, all runs reported 95 claims. Gross losses were €5,097,998 without prevention, €5,050,123 with Weather Ready and €5,040,561 with the alert. This single event illustrates timing and response variation. It does not predict average savings.

## 0.38.0 · Three-day weather alert prices

A standard storm, flood, frost or heat alert now costs €350 plus €0.15 per thousand residents before research. The price increase brings a short alert in the largest province close to the cost of a two-week public campaign. Duration, protection, budget multipliers and regular campaign prices are unchanged.

Run `node --import tsx scripts/weatherTrials.ts` with the same seed 8 company and day 711 booking as in 0.37.0. The Aurel alert rose from €405.40 to €583.10. Weather Ready stayed at €593.24. Both versions recorded 95 Storm Kaja claims and €5,040,561 in gross losses with the alert. The reduction in gross losses against no campaign remained €57,437 in this example.

## 0.39.0 · Straight-through processing limits by product

The early project is now called Policy automation and keeps its efficiency bonuses for underwriting and customer service. Instant settlement (STP) now requires Automatic coverage check after Digital claims intake (12 developer-weeks, €90,000, +10% handler efficiency) and Sanctions screening after Fraud databank (8 developer-weeks, €60,000, 10% fewer mistaken flags relative to the base rate). STP settles new in-house claims with a risk score below 50 within each product's limit after cover and excess. The default is €750, the ceiling is four times the default and €0 disables STP for that product.

Before implementation, four one-year runs on 0.38.0 used the existing Instant settlement project to simulate uniform limits. Off, €750 and €3,000 produced 0, 603 and 987 same-day decisions. At €750, 308 of 630 queued travel claims and 77 of 499 queued car claims in the control met the criteria. Immediate screening can change later random draws within a day, so the control counts are estimates.

Run `node --import tsx scripts/stpTrials.ts`. Seeds 42, 173, 36489 and 36975 each start in Aurel with turnover disabled. First hire four developers, queue the entire Instant settlement chain at opening and leave the company unattended. Compared with 0.38.0, required work rose from 68 to 88 developer-weeks and project fees from €625,000 to €775,000. Delivery days changed from 324, 303, 288 and 316 to 429, 401, 378 and 437 respectively.

The second experiment isolates limits with the full new chain marked delivered at opening for every run. Each company sells eight standard products and hires one handler and two employees each in teams 0, 2, 3 and 5. Each trial runs 365 unattended days. Queue size is averaged over 1,460 end-of-day observations. Counts are totals across all four companies. The earlier uniform-limit simulation included only Policy automation plus Instant settlement for nonzero limits, so the new prerequisites also change the baseline.

| Limit | Instant decisions | Mean queue | Overdue claim-days |
| --- | ---: | ---: | ---: |
| Off | 0 | 2.86 | 0 |
| €750 travel, €250 elsewhere | 481 | 2.24 | 0 |
| €750 all | 660 | 1.99 | 0 |
| €3,000 all | 1,087 | 1.41 | 0 |

## 0.40.0 · Safe starting sprint capacity

New companies apply Safe once when the first developers join, unless the player already set a pace. Later hires and changes in team efficiency leave the slider alone.

Run `node --import tsx --test tests/backlog.test.ts`. On seed 42 with one Saltmere developer, no HR, zero turnover and the Instant settlement chain, the new default (75%) delivered Ticket system on day 161 with 0% sick leave on day 180. The previous default (100%) delivered on day 145 with 38% sick leave on day 180.

## 0.41.0 · STP workload and payback

The rolling 90-day share of in-house reports settled by STP reduces the expected intake component of handler workload. Actual queue pressure keeps its full weight. Reports count when filed, including open manual cases. Partner-settled claims are excluded. The first observation follows STP delivery. The main strategy and stress bots also allow for automation when planning hires.

Run `node --import tsx scripts/stpWorkforce.ts` on seeds 42, 173, 36489 and 36975. The comparison uses five unattended years in Brennick with the full chain marked delivered, €10M less the STP price at opening, no turnover or training, and eight standard products priced 13% above base. All companies start with one handler. Two-handler trials add a hire at the start of year three. The comparison below holds the claims rules and staffing fixed and changes only the load calculation. The old model used full in-house exposure. The queue is the mean of daily closing counts in year five.

| Limit | Handlers from year three | Old queue | New queue | New overload days in years 3–5, four companies combined |
| --- | ---: | ---: | ---: | ---: |
| €750 | 1 | 637.8 | 321.1 | 1,669 |
| €750 | 2 | 6.9 | 6.9 | 0 |
| €3,000 | 1 | 304.2 | 5.3 | 20 |
| €3,000 | 2 | 4.5 | 4.5 | 0 |

At €750 even a single handler below 90% expected load could struggle with spikes. The payroll estimate plans at 80% load or the configured overload threshold if lower, with a minimum of one handler for positive exposure. It compares normal staffing levels at current skill and project bonuses. Each whole position avoided saves €55,000 a year under standard settings. After upkeep this would repay the €300,000 project in 7.5 years or the €775,000 chain in 47.7 years. These are projections at a steady saving, excluding developer pay, changes in staffing costs and other project benefits. The trials do not establish realized payback.

## 0.42.0 · Later research tiers and STP payback

Tier 3 projects cost 20% less and tier 4 projects cost 30% less. Projects over ten developer-weeks in those tiers now require 75% and 65% of the previous effort respectively, rounded to the nearest week with a ten-week floor. Earlier tiers, maintenance sprints, dependencies and claims eligibility are unchanged.

Run `node --import tsx scripts/stpTrials.ts` with the 0.41.0 and 0.42.0 project settings. Each path starts from scratch in Aurel with €50M, zero turnover, no products and the default starting sprint pace. Days are averages across seeds 42, 173, 36489 and 36975. Fees include all prerequisites once.

| Full path | Old fees | New fees | Days with two developers | Days with four developers |
| --- | ---: | ---: | ---: | ---: |
| Instant settlement | €775,000 | €655,000 | 1,598.5 → 1,056.5 | 463 → 398.75 |
| Core platform replacement | €1,250,000 | €1,025,000 | 2,565.75 → 1,760.25 | 588.25 → 504.75 |
| Cloud platform | €1,140,000 | €913,000 | 2,041.5 → 1,137 | 534 → 435.25 |
| Real-time screening | €1,270,000 | €1,040,000 | 3,192.25 → 2,078.25 | 625.25 → 507.75 |
| Self-service analytics | €855,000 | €715,000 | 2,000 → 1,218.25 | 530 → 437.5 |

Run `node --import tsx scripts/stpWorkforce.ts` under the 0.41.0 staffing scenarios above. At the end of year five, every €3,000 run estimated three handlers before research, two with the prerequisites and one with STP. The old estimate charged for the entire path but counted only the last position. Holding two saved positions constant gives 10.9 years at the old price and 8.5 years at the new price (€655,000 divided by €110,000 less €32,750 annual upkeep). STP alone takes 4.7 years for one hire. Every €750 run saved only one position across the whole path, giving 29.4 years. Queues and overload days matched 0.41.0. These are steady staffing projections after delivery, excluding developer pay and any benefits outside claims staffing.

## 0.43.0 · Fraud interviews on modular policies

Fraud interviews and coverage reviews now use the same minimum gross loss (1.3 times line severity) and 35% selection chance for modular policies. Previously the fraud interview required a payment of at least three times line severity and passed a 20% draw. After a coverage review, fraud interviews get the first 30 days after the shared 183-day cooldown. If none qualifies, coverage reviews can resume.

For seeds 1–8, call `create(seed)`, open city 1 and issue `schedule(g.p, line)` for lines 0–7 in order on day zero. Tick unattended until day 1,095 or company failure. Count files without an assessment in `g.interviews`. Fraud interview counts by seed rose from 1, 1, 0, 1, 0, 1, 0, 1 to 2, 4, 2, 3, 3, 3, 3, 5 (5 of 47 files to 25 of 48). Seed 5 ended on day 1,022 before and 1,011 after. All others reached day 1,095.

## 0.44.0 · Provincial temperatures

Daily lows below −1 °C increase ordinary water damage frequency by 30% per degree (maximum 3.4×). Highs above 28 °C increase ordinary building fire frequency by 40% per degree (maximum 4.6×). Annual ordinary weights still normalize around catastrophe days. The main province's weather at onset raises storm power by 1% per degree of frost and wildfire power by 1% per degree above 26 °C. Thaw increases flood power by 2% per degree, limited by both the previous night's frost and the current positive high.

Run `node --import tsx scripts/weatherTrials.ts` with the unchanged 0.37.0 setup. The first two years had identical hazard dates before and after the change. Results without prevention follow. Individual claims and later business can change when daily sampling rates shift.

| Seed | Policies on day 730 | Year 1 incurred claims | Year 2 incurred claims |
| --- | ---: | ---: | ---: |
| 8 | 13,449 → 13,429 | €469,934 → €464,451 | €4,170,352 → €3,292,536 |
| 91 | 15,775 → 15,775 | €1,188,670 → €1,198,821 | €2,794,541 → €2,864,590 |
| 501 | 18,375 → 18,397 | €1,174,945 → €1,258,225 | €4,009,166 → €3,920,948 |

## 0.45.0 · Partner negotiations

Compare 0.44.0 and 0.45.0 with seeds 23 and 24. Use `create(seed, { ...defaults, cash: 3 * defaults.cash })`, open office 0 on day 0 and accept LexAid on day 1 without optional services or a counterbid. Tick through day 761. In the renewal column, take the standing offer on days 366 and 731. Otherwise take no further actions. The table counts only policies still with LexAid.

| Seed | Day 366, all runs | Day 761, 0.44.0 | Day 761, renewed | Day 761, ignored |
| --- | ---: | ---: | ---: | ---: |
| 23 | 34,587 | 35,559 | 34,506 | 0 |
| 24 | 45,288 | 45,732 | 44,289 | 0 |

The first renewal offered 11% and 10% distribution commission respectively. Mediation reduced injury severity by 30% and demand by 3% on future LexAid terms. Ignored agreements ended on day 396. Run `node --import tsx --test tests/partnerDeals.test.ts` for additional fixed-seed cases with counterbids, reputation, required measures and replay.

## 0.46.0 · Negotiable partner commissions

Each recurring commission reduction weighs twice as much as the same percentage off the purchase price. Negotiated rates carry forward, with the distribution adjustment recalculated each anniversary. Only submitted bids reveal a reaction.

Use `create(seed, { ...defaults, cash: 3 * defaults.cash })`, open office 0 on day 0 and buy LexAid on day 1 with acceptance and claims handling. Take the standing renewal on day 366 and tick through day 731. Compare 0.45.0 with a single day 1 counterbid in 0.46.0 using `cuts: { distribution: 2, accept: 1, claims: 1 }`. This takes total commission from 18.00% to 17.72%. The table shows rounded commission in each anniversary statement. Without a bid, 0.46.0 matched the baseline.

| Seed | Day 366, original | Day 366, negotiated | Day 731, original | Day 731, negotiated | Day 731 policies, both |
| --- | ---: | ---: | ---: | ---: | ---: |
| 23 | €178,004 | €175,236 | €134,176 | €132,136 | 17,415 |
| 24 | €181,575 | €178,751 | €132,524 | €130,463 | 20,868 |

Purchase prices stayed at €131,789 and €139,740 respectively. The first anniversary added one percentage point to distribution on seed 23 and left it unchanged on seed 24.
