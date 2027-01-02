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

## 0.47.0 · Staffing and partner negotiations

Underwriting, fraud, customer service, compliance, HR and investment consultants handle 20% more work per employee. Claims and analyst capacity stay unchanged. A skill-three ICT employee at full pace now delivers four developer-weeks per quarter instead of five.

Without an underwriter, new applications that pass decline rules wait for manual approval. Hiring affects future applications. Renewals and partners with delegated acceptance keep their existing rules.

Above 50 reputation, each 4.5 points now adds one point of negotiating tolerance, previously five, rounded to the nearest whole point. This applies to initial and renewal counteroffers. On seed 23 with office 0, set reputation before the first tick and ask LexAid for an 18% purchase discount on day 1. At 50 and 70 both versions refused. At 90 the response changed from refused to accepted.

Run `npm run sim -- --seed 42 --runs 10 --years 5 --strategy balanced --out reports/staff-047` on each version, using `reports/staff-046` for the baseline. Both batches used the same ten seeds.

| Version | Year-five statements | Median year-five combined ratio | Profitable in year five |
| --- | ---: | ---: | ---: |
| 0.46.0 | 8/10 | 101.45% | 4/10 |
| 0.47.0 | 9/10 | 102.84% | 4/10 |

The median includes only companies with year-five results. The profitability test counts early failures. Both batches missed the 92–98% combined ratio and 70% profitability targets.

## 0.48.0 · Data room discovery

Studies cost €5,000 instead of €8,000 and take nine rather than twelve base days at skill three. A study with at least one new measure grants one base reputation point, up from 0.5. Proof of purchase reduces frequency by 8%, frame registration by 25%, approved locks reduce theft frequency by 45% and backpacker screening reduces medical frequency by 40%. Base premiums and claim severity are unchanged.

Peril studies open before the claims data mart. The mart unlocks object targeting and devices. A regional concentration no longer ends an investigation when the same object and peril account for at least 30% of the excess and test significant in both halves of at least four closed months. A provincial study can suggest a separate product-wide investigation. Forecasts and observed comparisons use reported losses, while the simulation results below use incurred claims.

Run `node --import tsx scripts/founderDiscovery.ts` with `NO_MEASURES` unset. Use the same script on both versions. All runs start The Founder in ranked mode, seed 36489, and complete 1,825 days. No research skips Data room studies only. All three use the balanced bot’s pricing, staffing and ICT rules. Active discovery also tries a six-month e-bike theft loss-ratio study every 90 days from day 365 until the lock unlocks, then immediately applies available frame registration and lock requirements. Normal study capacity and technology requirements apply.

| Version | Strategy | Studies | Study fees | Five-year loss ratio | Five-year COR | Year-five COR | Five-year underwriting result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.47.0 | No research | 0 | €0 | 80.45% | 108.73% | 102.86% | −€1,967,276 |
| 0.47.0 | Balanced | 33 | €264,000 | 79.06% | 107.30% | 100.54% | −€1,669,347 |
| 0.47.0 | Active discovery | 34 | €272,000 | 72.72% | 101.36% | 92.46% | −€310,344 |
| 0.48.0 | No research | 0 | €0 | 80.45% | 108.73% | 102.86% | −€1,967,276 |
| 0.48.0 | Balanced | 41 | €205,000 | 75.56% | 103.65% | 98.07% | −€835,943 |
| 0.48.0 | Active discovery | 42 | €210,000 | 73.70% | 102.02% | 93.32% | −€461,179 |

Both research strategies unlocked ten measures from six discoveries in 0.48.0. Active discovery adopted the lock on day 979, compared with day 1414 for balanced. Bike claims were €639,841 versus €1,068,268 for balanced and €1,578,205 without research. Across versions, active discovery saved €67,848 in bike claims but other claims rose by €295,211. The overall active underwriting result fell by €150,835. Changing decisions also changes the policies written and subsequent claims. This comparison covers one ranked world.

## 0.49.0 · Product risk measures and analyst advice

Added 18 measures discoverable through studies and three optional services from the Provider network. Each line gains ways to reduce claim frequency and claim size for specific perils. The changes leave base rates, underlying severity, challenge rules and the balanced bot unchanged. See [Following analyst advice](PLAYING.md#following-analyst-advice) for price thresholds and ICT gates.

| Product | New measures and effects on the covered peril |
| --- | --- |
| Car | Brake checks reduce collision frequency 17% and size 6%. Contracted garages cut size 23%. |
| Motorbike / moped | Protective gear reduces accident size 26%. Secure parking reduces vandalism frequency 30% and size 10%. |
| Bike / e-bike | Annual service reduces accident frequency 20% and size 15%. Supervised parking reduces vandalism frequency 32% and size 8%. |
| Travel | Assistance cuts medical size 15%. Backpacker safety rules reduce medical frequency 30%. Documentation reduces cancellation frequency 20%. Baggage limits cut baggage size 25%. Network care cuts medical size 20%. |
| Caravan / camper | Towing checks cut collision frequency 24% and size 9%. Covered storage cuts storm size 28%. |
| Home buildings | Roof checks reduce storm frequency 20% and size 18%. Electrical inspections cut fire frequency 22%. Drying crews cut water damage size 26%. |
| Home contents | Hose replacement reduces water damage frequency 25% and size 15%. Fire-resistant storage cuts fire size 27%. |
| Liability | Repair first cuts property damage size 27%. Pet training cuts pet damage frequency 28% and size 8% for pet owners. Visitor safety checks reduce injury frequency 22%. |

### Balanced five-year reference

Run `npm run sim -- --seed 42 --runs 10 --years 5 --strategy balanced --out reports/staff-discovery049` with `NO_MEASURES` unset. Use the same command with output suffix `048` for the preceding version. The harness spaces seeds from 42. Nine runs per row have a fifth-year statement, including partial years. The profit denominator is all ten starts. Completion means reaching day 1,825.

| Version and policy | Median year-five COR | Profitable in year five | Completed five years |
| --- | ---: | ---: | ---: |
| 0.48.0 balanced | 100.70% | 4/10 | 8/10 |
| 0.49.0 balanced | 99.77% | 5/10 | 7/10 |
| 0.49.0 balanced with regional advice | 100.64% | 4/10 | 7/10 |
| 0.49.0 balanced with full advice | 90.22% | 5/10 | 7/10 |

The standard reference still misses the 92–98% median and 70% profitable targets. Seed 4055616946 went bankrupt on day 1,467, adding a partial fifth year with a 965.30% COR. The advice variants are separate trials. Run `node --import tsx scripts/founderDiscovery.ts --advice --reference reports/staff-discovery049/balanced.json` to reuse the ten seeds. Regional advice applies all flagged provincial targets every 90 days. Full advice also attempts the highest-ranked available peril lead with no matching study in 180 days, prioritises affordable specialist recommendations between development batches and adopts delivered services. No specialist project finished in these five-year advice trials. The lower median with full advice coincided with unchanged profitability and survival counts versus 0.49.0 balanced.

### Ranked five-year comparison

Run `node --import tsx scripts/founderDiscovery.ts` and repeat with `--advice` for the two optional strategies. Same Founder seed 36489, 1,825 days and three reference policies as 0.48.0 above. The loss ratio and underwriting result use incurred claims.

| Strategy | Studies | Discoveries | Measures unlocked | Five-year loss ratio | Five-year COR | Year-five COR | Five-year underwriting |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No research | 0 | 0 | 0 | 80.45% | 108.73% | 102.86% | −€1,967,276 |
| Balanced | 43 | 4 | 10 | 75.68% | 103.83% | 102.23% | −€876,471 |
| Active discovery | 40 | 6 | 12 | 75.30% | 103.59% | 97.66% | −€819,374 |
| Regional advice | 43 | 7 | 13 | 73.79% | 102.90% | 96.69% | −€626,173 |
| Full advice | 42 | 9 | 17 | 70.36% | 99.96% | 90.61% | +€8,558 |

Ranked balanced worsened by 0.18 points cumulatively and 4.16 points in year five versus 0.48.0. Under full advice, earned premium fell by about €1.39m versus 0.49.0 balanced, incurred claims fell by €2.20m and expenses fell by €83k. The change in sales and claims mix matters. One seed cannot isolate the effect of any single measure.

## 0.50.0 · Staffing, underwriting and partner oversight

Reproduce the balanced five-year reference with `node --import tsx scripts/sim.ts --seed 42 --runs 10 --years 5 --strategy balanced --out reports/balanced050`. The table shows cumulative steps in test order. The median uses all available year-five observations, including partial years. The profitable column counts positive year-five profit out of all ten starts. Finishers reached day 1,825. Ranked columns are five-year profit in millions of euros on Founder seed 36489 with separate managed strategies.

| Step | Change | Median Y5 COR | Y5 observations | Profitable | Finished | Weekly | Blind | Staffed | Ignore |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 00 | 0.49.0 | 99.77% | 9 | 5 | 7 | 13.85 | 13.85 | 10.45 | 4.01 |
| 01 | Support recovery and capacity | 94.75% | 8 | 5 | 7 | 11.68 | 11.68 | 9.34 | 3.31 |
| 02 | Flag risks and manual conditions | 115.51% | 7 | 1 | 2 | 11.29 | 10.22 | 6.38 | 3.05 |
| 03 | Weekly flagged queue from 5,000 policies | 119.88% | 7 | 1 | 2 | 11.58 | 10.59 | 6.36 | 7.66 |
| 04 | Underwriters apply matching conditions | 97.65% | 8 | 4 | 6 | 11.58 | 10.59 | 8.15 | 7.66 |
| 05 | Empty service desk loses renewals | 102.84% | 8 | 3 | 6 | 11.20 | 9.31 | 8.15 | 8.25 |
| 06 | Automatic fraud investigations | 100.66% | 10 | 5 | 7 | 11.20 | 9.31 | 11.19 | 8.25 |
| 07 | Compliance oversight, up to 15% commission savings | 100.66% | 10 | 5 | 7 | 11.20 | 9.31 | 10.98 | 8.25 |
| 08 | €20,000 signed-book reviews | 100.66% | 10 | 5 | 7 | 11.39 | 9.50 | 11.17 | 8.22 |
| 09 | €4 staff checks and corrected Data room risk estimates | 97.85% | 9 | 5 | 7 | 11.39 | 9.50 | 11.31 | 8.22 |
| 10 | Maximum commission savings raised to 20% | 97.85% | 9 | 5 | 7 | 11.39 | 9.50 | 11.38 | 8.22 |

The final median meets the 92–98% goal. The 70% profitable goal remains open. Seeds 2415085411, 387276959 and 4055616946 failed on days 1,237, 1,541 and 1,659. Changes in book size affect subsequent filings, research, staffing and investment returns. Step differences measure the entire strategy. Steps 02 and 03 exposed the bot to flag costs before automatic checks were available.

Underwriting and Customer service have a nominal 22,000 policies per person. Support teams use healthy capacity to determine recovery, with sick leave capped at 20%. Repeat claims raise frequency by 20% and high values increase damage by 15% before limits and excess. Their combined expected gross exposure rises 38%. Two missed payments cost 25% of earned premium plus the existing €25 collection fee. Matching conditions neutralise flag effects for €12 manually or €4 automatically per new policy. The team checks 120 policies per unit of effective weekly capacity, replacing broad risk selection when enabled. The direct renewal penalty reaches nine points at 22,000 policies with no Customer service. Fraud acts on visible risk scores of at least 70 and claims of €1,000 or more. Compliance also halves delegated conduct complaints at full strength. Existing regulatory rules still apply. The ranked target, base premiums, base severity, Investment and HR rules are unchanged.

### Managed staffing comparison

Run `node --import tsx scripts/staffingReference.ts` for the four ranked columns. Add `--wide` for individual role removals and eight additional seeds starting at 42 with unsigned stride 0x9e3779b1. Weekly hires three Claims, one analyst and one Product & ICT employee. It handles applications with conditions weekly and investigates qualifying claims manually. Blind takes the same requests without conditions. Ignore leaves the desk unattended. Staffed adds one each in Underwriting, Fraud, Customer service and Compliance, handles the weekly overflow and lets Fraud investigate. All use the same two products, analyst reviews and quarterly portfolio allocation.

| Strategy | Ranked profit | Mean profit on eight other worlds |
| --- | ---: | ---: |
| Weekly | €11.39M | €5.33M |
| Blind | €9.50M | €2.22M |
| Ignore | €8.22M | €3.29M |
| Staffed | €11.38M | €5.05M |
| Staffed, ignore overflow | €12.18M | €4.64M |
| Staffed without Underwriting | €10.84M | €5.93M |
| Staffed without Fraud | €9.85M | €4.57M |
| Staffed without Customer service | €10.56M | €5.53M |
| Staffed without Compliance | €11.31M | €5.48M |

Staffed needed 49 ranked application decisions versus 1,183 for Weekly. Weekly also investigated 353 claims by hand. Fraud was the only one of the four additional roles with positive mean profit contribution in the eight other worlds. Underwriting, Customer service and Compliance each helped on ranked but their return depends on the world. The sample does not establish an optimal team.

### Ranked discovery

Run `node --import tsx scripts/founderDiscovery.ts` and repeat with `--advice`. All five runs finished on day 1,825. Incurred losses include reserve movements. These strategies use the standard balanced bot, separate from the managed partner comparison.

| Strategy | Studies | Five-year loss ratio | Five-year COR | Year-five COR | Five-year underwriting |
| --- | ---: | ---: | ---: | ---: | ---: |
| No research | 0 | 76.25% | 104.22% | 99.48% | −€931,310 |
| Balanced | 38 | 71.27% | 100.17% | 89.08% | −€37,142 |
| Active discovery | 37 | 68.71% | 97.90% | 86.20% | +€459,028 |
| Regional advice | 46 | 68.40% | 99.29% | 91.27% | +€141,041 |
| Full advice | 47 | 68.40% | 99.51% | 92.24% | +€97,101 |

## 0.51.0 · Underwriter verification, broker administration and partner oversight

Automatic checks lower claim frequency by 10% on flagged policies with verified precautions. A manually imposed condition still removes its corresponding penalty. At renewal, active automatic underwriting verifies existing conditions for the next term. Delegated binding stays with the partner. Customer service now reduces broker commission by up to 40% for taking over administration. Compliance reduces partner commission by up to 35%, previously 20%. Net fees accrue daily according to staff skill, illness and workload. The two reductions apply to different expenses. Base premiums, claim severity and the reference strategies are unchanged.

Run `node --import tsx scripts/sim.ts --seed 42 --runs 10 --years 5 --strategy balanced --out reports/balanced051`. Each row includes the previous changes. The final row tests a rejected alternative. The median includes available partial fifth years. Profitability counts all starts, with early failures counted against the target. Staffed profit is the five-year total on the separate managed Founder strategy.

| Trial | Median Y5 COR | Profitable Y5 | Finished | Ranked staffed profit |
| --- | ---: | ---: | ---: | ---: |
| 0.50.0 baseline | 97.85% | 5/10 | 7/10 | €11.38M |
| Underwriter verification at 10% | 97.32% | 7/10 | 9/10 | €12.14M |
| Customer service handles broker administration | 96.99% | 7/10 | 9/10 | €12.23M |
| Compliance maximum savings at 30% | 96.99% | 7/10 | 9/10 | €12.36M |
| **Compliance maximum savings at 35% · retained** | **96.99%** | **7/10** | **9/10** | **€12.43M** |
| Alternative verification at 8% · rejected | 90.30% | 6/10 | 8/10 | — |

The final reference matches the retained trial byte for byte. The standard bot buys no partner books, so the two Compliance trials left its results unchanged. The smaller verification effect changed the mix of subsequent filings and renewals. It missed both the 70% profitable target and the 92–98% median COR range.

### Additional balanced worlds

Repeat the command with `--seed 851 --runs 20` and `--seed 2501 --runs 40` using separate output directories. Both versions ran the same seeds. All 70 worlds were distinct. The final cap also reproduced the 20-world results from the 30% Compliance trial.

| Set | Profitable before → after | Finished before → after | Median Y5 COR before → after |
| --- | ---: | ---: | ---: |
| 20 additional worlds | 12 → 13 | 17 → 20 | 98.15% → 91.42% |
| 40 additional worlds | 30 → 34 | 34 → 35 | 93.69% → 90.72% |
| All 70 including the reference | 47 → 54 | 58 → 64 | 95.79% → 91.64% |

The wider set suggests slightly more generous margins than the target. Results vary with the worlds used. One reference company failed on day 1,534 and two more finished with losses in year five.

### Role comparisons

Run `node --import tsx scripts/staffingReference.ts --wide` with the same managed strategy as 0.50.0. Subtract each single-role removal from the staffed result on the same seed. The staffed team earned €12.43M on ranked and €6.36M on average across the other eight worlds. These are net five-year differences after wages and changes to downstream decisions.

| Role | Ranked benefit | Average benefit on other eight | Positive on other eight |
| --- | ---: | ---: | ---: |
| Underwriting | +€1,298k | +€111k | 4/8 |
| Customer service | +€223k | +€325k | 5/8 |
| Compliance | +€364k | +€38k | 4/8 |

At the 30% cap, Compliance averaged −€4k in the same comparison. The retained cap makes it a marginal choice overall, with more value on books that use partners heavily. A positive sample mean does not guarantee that any of these hires pays for itself in every world.

## 0.52.0 · Market cycles and price wars

Under 0.51.0 one plan suited almost every world. Liability was the best product in 96% of the situations tested and market rates barely moved. Each product now follows its own seeded cycle between soft and hard markets.

- `cycle` (0.2) sets the largest swing of benchmark rates. The path depends on seed, product and date, so random draws, saves and replays keep their order. Companies saved under 0.51.0 keep a flat market.
- `priceWar` (0.004) sets the share of the population insured on one product at which rivals fully match lower rates. They previously matched any discount in full.
- Partner tariffs move with the cycle of their product.
- Opening rates in line order moved from €650, €400, €125, €120, €320, €285, €145 to €720, €480, €150, €112, €365, €300, €130. Liability stays at its rate, with frequency up from 0.010 to 0.014 and severity from €1,050 to €1,600.

The old rules below use this override: `--set cycle=0,priceWar=0,rate0=650,rate1=400,rate2=125,rate3=120,rate4=320,rate5=285,rate6=145,freq7=0.01,sev7=1050`.

### Does one plan fit every world?

`node --import tsx scripts/marketLandscape.ts --seeds 24 --from 7001`. Each share is the part of the best available contribution that a memorised choice still earns.

| Measure | Old rules | 0.52.0 |
| --- | ---: | ---: |
| One memorised price per product | 55.0% | 27.5% |
| One memorised multiple of the market rate | 69.8% | 35.3% |
| One memorised pair of products | 96.6% | 63.3% |
| Situations led by the most frequent best product | 96% | 22% |

### Does reading the market pay?

The economy lab gives three players the same staffing and research. The fixed plan sets four prices on day one. The follower keeps the same four products at 15% above market. The reader compares products and prices each quarter. Figures are median net profit, with the range in brackets.

| Game | Player | Old rules | 0.52.0 |
| --- | --- | ---: | ---: |
| 10 years, 12 worlds | Fixed plan | €3.41M (−1.66 to 6.89) | €1.01M (−3.12 to 9.35) |
| | Follower | €0.80M (−3.49 to 1.95) | €0.88M (−2.78 to 6.15) |
| | Reader | €4.57M (−3.32 to 13.20) | €3.29M (−3.36 to 9.68) |
| 20 years, 10 worlds | Fixed plan | €6.47M (−2.21 to 33.07) | €6.46M (−0.92 to 29.34) |
| | Reader | €13.41M (−0.32 to 26.32) | €12.36M (3.19 to 29.28) |

Run `scripts/economyLab.ts --runs 12 --from 90210 --years 10` for the first set. The second combines `--runs 5 --from 31337 --years 20` and `--runs 5 --from 555000 --years 20`. Over ten years the reader failed in two of twelve worlds under the old rules and three under the new ones. The players neglect campaigns, investments and partners. The spread between worlds is wider than most of these differences.

### Rejected: rivals passing on claims inflation

Early trials let rivals pass on part of the claims inflation that starts in year six. Portfolio-wide risk measures already offset much of that inflation, so higher market rates became free margin. In the five worlds from 555000 the fixed plan's 20-year median rose from €5.7M without the rule to €13.7M at 15% and €24.3M at 30%. The rule was removed.

### Reference runs

`scripts/sim.ts --years 5 --strategy balanced` with 24 runs per set. The 0.51.0 rows use its `balance.json` through `--config`.

| Seeds from | Version | Median Y5 COR (goal 92–98%) | Profitable Y5 (goal 70%) |
| --- | --- | ---: | ---: |
| 42 | 0.51.0 | 96.62% | 54.2% |
| 42 | 0.52.0 | 90.85% | 83.3% |
| 90210 | 0.51.0 | 93.74% | 70.8% |
| 90210 | 0.52.0 | 90.95% | 75.0% |

The standard bot now lands about one point below the COR range. Cutting every opening rate by 3% brought both sets back into it but left only 58.3% and 66.7% profitable, so the rates stayed.

The managed ranked Founder run (`scripts/staffingReference.ts`) earned €10.15M staffed, against €12.43M under 0.51.0. Ranked targets and rules are unchanged.

## 0.53.0 · Fading complaints and simpler parameters

Four parameters did nothing useful or had a misleading name, and old complaints never lost their weight with the regulator.

- `complaints` (100 to 50, range 25–100) now counts roughly the last 12 months: this year's complaints plus a share of last year's that shrinks to nothing by year end. It previously counted the whole run.
- Monthly detection of violations and audits now share one complaint multiplier, capped at ×3. Monthly detection had no cap.
- `brand` became `reputationEdge` (0.06, range 0–0.09), the price edge at reputation 100. It grows evenly from 50. The old formula reached its fixed 6% limit at reputation 98, or earlier at higher settings. At 0.10 or more, price cuts close to the market rate would stop winning customers.
- `price` is gone. It only scaled `elasticity`, which keeps its value of −1.5.
- `cheap` moved to `scripts/strategy.ts`. Only that bot used it.
- `channelBroker` became `directShare`, with the same value.
- The `experimental` flag is gone because every parameter carried it. A test now fails when the engine never reads a parameter.

Saves move to version 12. Active companies and logs from version 11 are deleted on load.

### Neutral changes

With the old reputation and complaint formulas put back, the new code reproduced 0.52.0 exactly in nine five-year runs (balanced, cheap and criminal bots, seeds 42–44).

### Complaint multiplier in monthly detection

Balanced bot over 15 years at year end. Seeds 44 (0.52.0) and 47 (0.53.0) went bankrupt before year 15.

| Seed | Year 10, 0.52.0 | Year 10, 0.53.0 | Year 15, 0.52.0 | Year 15, 0.53.0 |
| --- | ---: | ---: | ---: | ---: |
| 42 | ×2.47 | ×1.18 | ×3.36 | ×1.64 |
| 43 | ×5.17 | ×1.78 | ×8.39 | ×2.70 |
| 44 | ×6.37 | ×3.00 | – | ×1.76 |
| 45 | ×5.10 | ×3.00 | ×6.97 | ×1.08 |
| 46 | ×3.21 | ×2.20 | ×5.76 | ×1.90 |
| 47 | ×4.81 | ×3.00 | ×7.32 | – |

The criminal bot lost its licence in all ten worlds from seed 42 under both versions. Eight ended at the same time and two about seven and fifteen months sooner. At a threshold of 100, two would have lasted longer.

### Reference runs

`scripts/sim.ts --years 5 --strategy balanced`

| Seeds from | Runs | Version | Median Y5 COR (goal 92–98%) | Profitable Y5 (goal 70%) |
| --- | ---: | --- | ---: | ---: |
| 42 | 24 | 0.52.0 | 90.85% | 83.3% |
| 42 | 24 | 0.53.0 | 91.96% | 83.3% |
| 90210 | 24 | 0.52.0 | 90.95% | 75.0% |
| 90210 | 24 | 0.53.0 | 87.90% | 79.2% |
| 7001 | 120 | 0.52.0 | 92.68% | 78.3% |
| 7001 | 120 | 0.53.0 | 90.78% | 78.3% |

In the 115 worlds of the largest set that reached year five under both versions, COR changed by +2.6 points on average (standard error 2.8) and profit by +€0.10M (0.05). That shows no clear shift in COR. The median remains slightly below the goal.

The managed ranked Founder run (`scripts/staffingReference.ts`) still earns €10.15M staffed. Ranked targets and rules are unchanged.

## 0.54.0 · Lying claimants, itemised bills and investigation streaks

Fraudulent losses are twice as likely to be chosen for an interview. The odds for honest losses are unchanged. In 70% of fraud interviews with two spoken key answers, the customer lies in one of them. The record beside that answer agrees with the lie and the other record exposes it. A liar always departs from the manner shown in small talk. A truthful customer does so in 25% of files. An extra turn costs 5% of the claim, from €250 to €2,500, once per file. Consecutive well-investigated files add one percentage point each to the next renewal or detection bonus, up to three.

Coverage reviews now itemise the bill for 22 of the 24 perils. Baggage and storm roofs keep their own puzzles, and roof surveys report facts without naming the remedy.

### Ways of playing

Run `node --import tsx scripts/claimPuzzles.ts --seed 1 --runs 24`. It replays 183 interviews from unattended companies over up to eight years. Of these, 44.8% were fraud. Before the merge with 0.53.0 the share rose from 23.7% to 40.9% on the same seeds.

| Style | Right decision | Well investigated |
| --- | ---: | ---: |
| Always pay | 55.2% | 0.0% |
| Follow one route | 86.9% | 86.9% |
| Read the customer, then choose the record | 98.9% | 98.9% |
| Buy a turn and check both records | 100.0% | 100.0% |

An earlier version opened both records after any single question. Before the merge, that solved 178 of 186 files within the three free turns without reading the customer, so the second record now needs small talk first.

The 58 payable bills in this set were overbilled by 21.0% of their total value.

### Reference runs

`scripts/sim.ts --years 5 --strategy balanced`. The bot does not play the claim files, so this only measures the knock-on effect of the new selection and unattended decisions.

| Seeds from | Runs | Version | Median Y5 COR (goal 92–98%) | Profitable Y5 (goal 70%) |
| --- | ---: | --- | ---: | ---: |
| 42 | 24 | 0.53.0 | 91.96% | 83.3% |
| 42 | 24 | 0.54.0 | 93.95% | 79.2% |
| 90210 | 24 | 0.53.0 | 87.90% | 79.2% |
| 90210 | 24 | 0.54.0 | 88.66% | 70.8% |
| 7001 | 120 | 0.53.0 | 90.78% | 78.3% |
| 7001 | 120 | 0.54.0 | 91.28% | 79.2% |

The two small sets lost three profitable worlds between them and the large set gained one. Ranked targets and rules are unchanged.

## 0.55.0 · Liability intake and jurists

Liability starts at €65, with 32 policies per full specialist win. Retained underwriting and customer service work on this line costs half the usual workload. Each covered ordinary file uses a quarter of a claims handler's normal case capacity before legal assessment. Declined coverage and caught fraud skip referral. Interactive interviews and coverage rulings retain their separate adjudication flow. Delegated settlement stays with the partner.

Jurists earn specialist pay. A fully productive skill-three jurist handles 220 units annually. External review costs €500 per unit. Property, pets and injury use 0.25, 0.5 and 1.5 units respectively. A demand of at least €10,000 uses four units instead. The model assumes 10% of referrals have no liability, 15% have half liability and the rest have full liability. Expertise reduces excess settlement on shared liability. Outside and partner assessments use skill three. These are game assumptions. Claim generation frequency, severity and ranked targets are unchanged.

Run `node --import tsx scripts/legalTrials.ts` to reproduce the five-year comparison in `reports/legal055/results.csv`. Use `--resume` only for an interrupted run of the same version. The 12 seeds are unsigned 32-bit values of `17171 + Math.imul(i, 0x9e3779b1)` for i from 0 through 11. Each staffed Saltmere specialist uses one product, no investments, the same studies, campaigns and product reviews, and either direct distribution or managed LexAid. The first seed replays all six strategies. These additional seeds are ineligible for leaderboard submission. The comparison counts €1M only with five years completed, premiums every year, policies in force and positive underwriting profit.

The control reran the staffed bot at 6d88e41 with the same seed override and no legal department. All 96 companies completed five years. Ratios pool incurred losses, costs and earned premium. Profit is the median across 12 companies per row.

| Distribution | Legal handling | Profit | Profitable | €1M | Loss ratio | Expense ratio | Combined |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Direct | 0.54 control | −€1,929,276 | 0 | 0 | 34.72% | 104.97% | 139.69% |
| Direct | Outsourced | €669,551 | 11 | 4 | 25.57% | 67.37% | 92.95% |
| Direct | Hybrid | €687,893 | 11 | 4 | 25.53% | 67.37% | 92.90% |
| Direct | In-house | €255,296 | 8 | 4 | 25.14% | 69.86% | 95.00% |
| LexAid | 0.54 control | −€1,255,522 | 0 | 0 | 28.06% | 92.52% | 120.58% |
| LexAid | Outsourced | €487,381 | 9 | 3 | 23.81% | 70.53% | 94.34% |
| LexAid | Hybrid | €470,040 | 9 | 3 | 24.01% | 70.63% | 94.64% |
| LexAid | In-house | €154,229 | 6 | 2 | 24.49% | 73.18% | 97.66% |

Hybrid hires when forecast extra fees exceed a salary. In-house keeps at least one jurist and sizes for 80% utilization, adjusting for illness and work waiting to clear within a month. A forecast-only in-house sensitivity run left 1,250 direct and 3,343 LexAid legal files open across 12 seeds. Including backlog and sickness brought these down to 52 and 17. These runs compare the entire rebalance with the control. They do not isolate the effect of introducing jurists alone.

## 0.56.0 · Routine maintenance stays on one system

Idle developers used to pick the system with the highest debt again every day, so level systems took turns daily. Routine maintenance now stays on a system for 14 working days, or until its debt is gone, before choosing again. Starting a project or sprint ends it. The amount of debt cleared per developer-week, sprints and ranked targets are unchanged.

Run `node --import tsx scripts/maintenanceTrial.ts` for four idle years on seeds 1–24 with office 0, an empty backlog and no turnover. Switches count changes of the system named on screen.

| Developers | Rule | Average debt | Average highest debt | Switches / year |
| ---: | --- | ---: | ---: | ---: |
| 1 | Daily | 22.36 | 22.47 | 358 |
| 1 | 14 days | 22.36 | 22.88 | 26 |
| 2 | Daily | 2.36 | 2.48 | 205 |
| 2 | 14 days | 2.53 | 3.17 | 22 |
| 3 | Daily | 0.92 | 1.03 | 46 |
| 3 | 14 days | 0.93 | 1.22 | 4 |

These companies sell no policies, so the trial does not measure disruptions or profit.

## 0.57.0 · Regional offices and direct market access

A new direct prospect reaches the insurer with probability 35% outside the HQ province, 55% with a sales office, 75% with a regional branch and 100% at home. The existing HQ preference still affects conversion. The simulator uses the existing acceptance draw and leaves partner acquisition and renewal group sizes alone. Construction is expensed immediately. The higher rent and reach both start on opening. Save format 14 retires older active saves and logs.

### Matched headquarters trials

The table shows total profit in € millions, including investments. A dagger (†) means the run lost money on underwriting and did not qualify, even if investments made total profit positive. Each cell represents one run on the official seed for that term. The same playbook can lead to different partner decisions and claim paths. These are comparisons of specific strategies, not estimates of optimal play.

| Years | HQ | 0.56.0 | HQ only | One sales office | Rapid expansion |
| ---: | --- | ---: | ---: | ---: | ---: |
| 5 | Aurel | 5.73 | 3.93 | 4.20 | 1.74 † |
| 5 | Brennick | 8.15 | 6.77 | 5.98 | 4.85 |
| 5 | Highfold | 7.25 | 6.36 | 5.88 | 1.39 † |
| 5 | Saltmere | 6.94 | 4.76 | 5.13 | 2.75 † |
| 10 | Aurel | 9.13 | 6.14 | 5.63 | 6.23 |
| 10 | Brennick | 8.75 | 6.17 | 4.57 † | -0.94 † |
| 10 | Highfold | 2.91 † | 6.14 | 3.02 † | -0.02 † |
| 10 | Saltmere | 3.85 † | -1.85 † | -0.52 † | 0.33 † |
| 20 | Aurel | 38.56 | 6.97 † | 13.61 | 11.69 |
| 20 | Brennick | 31.25 | 16.21 | 13.56 | Bankrupt |
| 20 | Highfold | 41.40 | 10.35 | 30.01 | 3.09 † |
| 20 | Saltmere | 15.95 | 2.26 † | 15.24 | Bankrupt |

With HQ alone, Brennick led each term. In Founder, adding one sales office improved Aurel and Saltmere but reduced profits for Brennick and Highfold. In CEO, Aurel's fast rollout narrowly beat Brennick's HQ-only result. In Tycoon, one Aurel sales office raised Highfold from €10.35M to €30.01M. All four single-office Tycoon runs qualified. Rapid expansion qualified only three times in twelve attempts. Brennick and Saltmere went bankrupt on days 786 and 4,789 of Tycoon. The reduction in early direct sales makes the existing targets harder under this strategy. No CEO run reached €7M. The challenge seeds, scoring formula and targets are unchanged.

### Reproduction

Run `node --import tsx scripts/rankedLab.mjs offices` for the HQ-only and rapid strategies, then `node --import tsx scripts/rankedLab.mjs oneOffice` for a single sales office. For the pre-change baseline, run the same runner with `officeControl` against the 0.56.0 engine and configuration. The runner writes `reports/rank-<batch>.jsonl`.

Use Founder 36489, CEO 91 and Tycoon 501. Start all eight lines at 105% price and 85% cover in Founder, 100% and 80% in CEO, 105% and 80% in Tycoon. Use partner screening, prevention, development and active claims responses, with quarterly bonds and sectors 234 for Founder and CEO or 346 for Tycoon. The single sales office starts on day zero in the largest other province. Rapid expansion builds all three sales offices in descending population order, then upgrades them in the same order. Attempts start on days 0, 180, 360, 540, 720 and 900 before trading, retrying every 90 days if cash falls short.

## 0.58.0 · Offices that pay back, affordable jurists

Across every headquarters, office plan and legal mode in 0.57.0, offices usually lost money over five years: rent and construction outran the added premium. Jurists cost more than the external fees they replaced.

- Office investment is halved, so annual rent is halved too. Sales offices now cost €100,000, €75,000, €40,000 and €60,000 in province order, and the completed branches €300,000, €200,000, €100,000 and €150,000.
- Access outside headquarters stays 35% without an office, and rises to 70% with a sales office and 90% with a regional branch (from 55% and 75%). Companies without offices play as before.
- Jurists earn the regular salary of €55,000 instead of the specialist rate. The external fee stays €500 per unit.

| Five years, 24 seeds, Brennick headquarters unless noted | Median profit | Mean change from HQ only | Seeds better |
| --- | ---: | ---: | ---: |
| HQ only | €3.27M | | |
| Sales offices everywhere | €4.39M | +€0.91M | 79% |
| Regional branches everywhere | €3.26M | +€0.32M | 67% |
| Branches, in-house legal | €3.69M | +€0.22M | 67% |
| Sales offices, no partners | −€0.32M | −€3.50M | 4% |
| Highfold, regional branches | €2.04M | −€1.24M | 13% |
| Liability only, hybrid legal | −€0.92M | −€3.90M | 4% |

Reproduce with `node scripts/bench.mjs`. A sales office is the clear five-year gain. Upgrading to a branch gives part of it back within that term. A direct-only company and a liability-only company still lose money on underwriting in most worlds; neither was retuned.

Over ten and twenty years on four seeds, with partner books, both sales offices (+€1.0M and +€4.1M mean) and branches (+€1.4M and +€1.1M) beat headquarters alone. These samples are small.

For legal handling, a mixed company has too few liability cases to keep a jurist busy: Hybrid sends nearly everything out and In-house costs more. In a liability-only grid of every headquarters and office plan, Hybrid beat Outsourced in 95% of cases and In-house was about even. That grid ran on the official seed only.

## 0.59.0 · Reinvesting insurance profits

Each sales office or upgrade requires available cash and cumulative underwriting profit equal to its construction price. The calculation includes closed years, the open ledger and outstanding claims. Investment returns do not count. Booking construction once as an expense reduces both cash and the profit available for further orders. There is no minimum year. Staffing and payback remain player decisions.

Regional branches now reach 100% of local prospects, up from 90%. Sales offices still reach 70% and remote provinces 35%. To make a direct business viable while it earns its first office, new direct sales start at 12 policies per winning sample instead of 7. The partner book setting falls from €650,000 to €400,000 and campaign reach rises from 1 to 1.25. Existing renewals retain their group sizes. The challenge goals and seeds are unchanged.

### Five-year comparison

Run `node scripts/bench.mjs --keep` with the [named strategies](../scripts/benchStrategies.mjs). Both runs used seed 36489 and 23 more at increments of 0x9e3779b1 modulo 2³². The first eight worlds also informed tuning. The 0.58.0 comparison used the same bots, the earlier three settings above, 90% branch reach and cash-only funding. The capacity review was added after the comparison run. Two full 0.59.0 runs produced identical results. These figures cover the combined changes and only the five-year term.

Amounts are €M. Net and underwriting results are medians. Mean change and better outcomes compare net profit with the same strategy on the same seed in 0.58.0. Hits count completed runs with at least €1M net profit, premiums every year, active policies at finish and positive underwriting profit. All counts are out of 24. Only the official seed is eligible for ranking.

| Strategy | Prior net | New net | New underwriting | Mean change | Better | Hits before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HQ only | 3.27 | 3.87 | 3.26 | +0.57 | 15 | 19 → 20 |
| Sales offices everywhere | 4.39 | 3.87 | 3.27 | −0.25 | 12 | 21 → 20 |
| Regional branches everywhere | 3.26 | 4.05 | 3.25 | +0.17 | 13 | 21 → 20 |
| Branches, in-house legal | 3.69 | 3.15 | 2.72 | −0.06 | 10 | 20 → 20 |
| Sales offices, no partners | −0.32 | 1.43 | 0.73 | +1.95 | 23 | 2 → 13 |
| Highfold, regional branches | 2.04 | 1.52 | 0.74 | −0.27 | 9 | 18 → 15 |
| Liability only, hybrid legal | −0.92 | 0.08 | −0.53 | +1.02 | 24 | 0 → 4 |
| Direct, fixed prices | −0.49 | 1.05 | 0.18 | +1.52 | 24 | 1 → 10 |
| Direct, history and Data room | 0.06 | 2.54 | 1.53 | +2.08 | 24 | 2 → 19 |
| Direct, targeted campaigns | 0.16 | 2.97 | 1.78 | +2.45 | 24 | 5 → 21 |
| Sales offices, negotiate | 4.82 | 3.71 | 3.26 | −0.18 | 11 | 21 → 21 |
| HQ, community reputation | 2.94 | 3.45 | 2.48 | +0.75 | 19 | 16 → 19 |
| Expansion after capacity review | — | 4.10 | 3.05 | — | — | — → 20 |

### When to expand

The sales office strategy ordered all three offices on day zero in all 24 earlier worlds. The earliest order across all 312 new runs came on day 453. First order day below is the median among companies that built. Final policy counts include all 24 worlds per strategy.

| Brennick HQ, partner books | Companies building | First order day | Median final policies | Mean profit change from HQ only | Seeds beating HQ only |
| --- | ---: | ---: | ---: | ---: | ---: |
| HQ only | 0 | — | 22,205 | — | — |
| Sales offices everywhere | 21 | 736 | 24,771 | +€0.09M | 13 |
| Regional branches everywhere | 21 | 736 | 27,804 | −€0.09M | 10 |
| Expansion after capacity review | 20 | 819 | 24,896 | +€0.05M | 8 |

The quarterly review checks the capital buffer, handler workload and payback after allowing half a year to attract customers. It orders one project at a time and beat automatic branch upgrades in 14 worlds by €0.14M on average across all 24. On the official seed, full branches reached 31,442 policies and €5.62M net profit. HQ alone reached 22,383 and €6.24M. More volume can still cost money.

### Other ways to win

The three direct strategies share the same starting modules, office targets and lack of partners. Reviewing published history, reported losses and the editor's price estimates twice a year, with analyst studies, improved profit over fixed pricing in 21 worlds. Adding prevention aimed at the costliest reported perils improved it again in 23 worlds. On the official seed, research alone earned €2.18M net but lost €0.52M underwriting. Targeted prevention earned €3.22M net and €0.50M underwriting.

Negotiating purchases and renewals beat accepting the original terms in 19 worlds, by €0.23M on average across all 24. Sponsorship, training and selective investigations raised median HQ reputation from 62 to 77 but cost €0.66M in mean profit. Liability alone remains difficult. See the [decision helpers](../scripts/benchDecisions.ts) for the actual thresholds.

## 0.60.0 · Running a liability specialist

A liability-only insurer now wins 67 policies per new direct group at the default settings, up from 55. The increase tapers with a second or third product and disappears at four. The [Legal advice desk](PLAYING.md#running-a-liability-specialist) costs €65,000 and eight developer-weeks after Ticket system. It raises jurist efficiency by 50%. Up to 55 spare legal units a year can add another 50% to new direct liability groups, taking a fully staffed specialist to 101. Claims and the queue take priority. Partner books and renewal group sizes stay unchanged.

Keeping LexAid claims and staffing the desk creates room to negotiate. With earned premium, internal case experience, sufficient capacity and both the desk and a current jurist in place 90 days before the anniversary, the player can ask for up to 20% off distribution without losing partner happiness. This concession stops at half the original fee. The player still has to make the bid and sign. Ordinary negotiation applies to any extra demand.

### Five-year comparison

Run `node scripts/bench.mjs --keep --only liability` with the [named strategies](../scripts/benchStrategies.mjs). Both versions used the official seed 36489 and 23 more at increments of 0x9e3779b1 modulo 2³², with no parameter overrides. Early trials used the first few worlds. The 0.60.0 run covers 288 games. All 264 specialist runs finished with only liability policies and no other partner signings. Challenge goals and seeds are unchanged.

The original hybrid control keeps its general IT plan and direct channel. The other specialists use published history, Data room results, targeted prevention and sales offices funded from profits. They start in Saltmere unless marked Highfold. They use Hybrid and retain claims unless specified. LexAid handles acceptance. The delegated variant also leaves claims to LexAid. The outsourced variant retains claims and pays outside jurists.

In 0.59.0 the new specialist strategies used one developer for Ticket system, rules, the data mart, MFA and STP. In 0.60.0 the lean and outsourced variants keep that plan. The other new specialists start with two developers for Ticket system and Legal advice desk, then keep one for the remaining projects. Their jurist hiring allows for advice and the backlog at 85% target utilisation. The comparison measures these choices together with the change in reach. The last three variants were added after the earlier run.

Net profit and underwriting profit are medians in €M. Mean change and better results compare net profit against the same strategy and world in 0.59.0. Hits require a completed term, premiums every year, a live book, positive underwriting profit and at least €1M net. Counts are out of 24. Only the official world is rankable.

| Strategy | Prior net | New net | New underwriting | Mean change | Better | Hits before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HQ only, all lines | 3.87 | 3.87 | 3.26 | 0.00 | 0 | 20 → 20 |
| Liability only, hybrid legal | 0.08 | 0.48 | 0.04 | +0.65 | 24 | 4 → 9 |
| Direct specialist | 0.30 | 2.46 | 1.74 | +2.11 | 24 | 5 → 21 |
| LexAid outsourced | 0.01 | 0.56 | −0.11 | +0.64 | 24 | 2 → 6 |
| LexAid delegated | 0.20 | 1.46 | 0.56 | +1.48 | 22 | 3 → 14 |
| LexAid standard fees | −0.01 | 1.64 | 1.06 | +1.77 | 23 | 4 → 16 |
| LexAid negotiated | 0.13 | 1.47 | 0.82 | +1.68 | 23 | 4 → 16 |
| LexAid in-house | 0.17 | 1.57 | 0.99 | +1.62 | 23 | 2 → 14 |
| LexAid lean | 0.13 | 0.80 | −0.04 | +0.62 | 24 | 4 → 7 |
| LexAid and training | — | 2.33 | 1.41 | — | — | — → 20 |
| Highfold standard fees | — | 2.20 | 1.86 | — | — | — → 21 |
| Highfold negotiated | — | 2.29 | 1.94 | — | — | — → 21 |

### When negotiation pays

In Saltmere, the negotiated company with the desk beat the lean version in 22 worlds by €1.06M on average across all 24. Adding company-wide training lifted mean profit by another €0.30M. Against standard fees, negotiating improved net profit in 16 worlds in each city, with unchanged hit counts. In Highfold the mean gain was €21,990. In Saltmere the median paired gain was €11,462 but larger setbacks brought the mean down by €28,613. Staffing and the underlying claims experience matter more than a fee cut alone.

On the official seed, Highfold finished the desk on day 112, negotiated three shared case discounts and ordered its first sales office on day 1,156. It earned €4.03M net and €0.64M underwriting, versus €3.88M and €0.51M at standard fees. The trained Saltmere company earned €2.92M and €0.10M. The direct specialist earned €3.35M and €0.44M. Both the direct specialist and negotiated Highfold company also cleared 14 of the final 16 worlds.

## 0.61.0 · Lower LexAid distribution fees

LexAid now asks for 8% of earned premium for distribution, down from 10%. The one-time purchase price stays at 12% of the original annual premium with default settings and 50 reputation. Acceptance still costs 3% and claims handling 5%. An insurer that delegates acceptance and uses outside jurists for claims pays 11% recurring commission, down from 13%, plus the same legal fees. Delegating both services costs 16% instead of 18%. The [shared case discount](PLAYING.md#running-a-liability-specialist) can still cover up to 20% of distribution at renewal, subject to a floor of half the starting fee, now 4%.

### Five-year comparison

Run `node scripts/bench.mjs --keep --only outsourced`. The two outsourced companies use the same Saltmere headquarters, lean IT plan, research, prevention and staffing. The original **LexAid outsourced** strategy negotiates. The new **LexAid outsourced standard fees** strategy accepts the quoted terms on purchases and renewals. Both keep claims and pay external jurists. The standard terms runs submitted zero counterbids.

For each trial, set LexAid's `purchase` and `commission` in [world.json](../src/config/world.json), respectively. The original settings were 0.8 and 0.10. The lower price trial used 0.6 and 0.10. The fee trials used 0.8 and either 0.09 or 0.08. All rows use the same 24 five-year worlds, seed 36489 followed by 23 increments of 0x9e3779b1 modulo 2³². The original outsourced and HQ reruns matched the 0.60.0 results on all 48 comparisons.

Net and underwriting profit are medians. Mean and median changes compare net profit with the original terms in each world before aggregating. Better counts worlds with higher net profit. Hits require at least €1M net, positive underwriting profit, premiums every year, a completed term and active policies. Counts are out of 24. Only the official seed is rankable.

| Outsourced | Terms | Net | Underwriting | Mean change | Median change | Better | Hits | Official net |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Negotiates | Original | €560,157 | −€106,149 | — | — | — | 6 | €2,045,418 |
| Negotiates | Lower price | €629,041 | −€92,089 | €39,520 | €31,263 | 16 | 7 | €2,093,643 |
| Negotiates | 9% distribution | €602,095 | −€68,963 | €10,358 | €18,571 | 17 | 6 | €2,066,995 |
| Negotiates | 8% distribution | €882,199 | €12,047 | €143,726 | €61,111 | 22 | 10 | €2,088,571 |
| Standard terms | Original | €573,220 | −€138,409 | — | — | — | 8 | €2,027,793 |
| Standard terms | Lower price | €611,189 | −€110,136 | €51,492 | €40,310 | 20 | 7 | €2,161,746 |
| Standard terms | 9% distribution | €525,018 | −€82,413 | €15,073 | €20,695 | 17 | 7 | €2,049,874 |
| Standard terms | 8% distribution | €684,644 | −€47,414 | €93,258 | €61,249 | 17 | 8 | €2,071,957 |

At 8%, each €100,000 of earned LexAid premium saves €2,000 before negotiation and any compliance savings. That two-point reduction produced the highest median net and underwriting results for both outsourced strategies. With standard terms the median underwriting loss narrowed by €90,995 and the hit count held at eight. Negotiating plus the lower fee brought median underwriting just above zero and raised hits from six to ten. On the official seed both outsourced variants still lost money on underwriting, so neither qualified despite clearing €2M net.

The lower fee also applies to companies that employ jurists. Run `node scripts/bench.mjs --keep --only "LexAid in-house"` to compare with the 0.60.0 in-house control. At 8% distribution its median net rose from €1,573,947 to €1,821,400, while median underwriting fell from €986,497 to €970,957. Net improved in 16 worlds, averaging €119,200 more across all 24. Hits rose from 14 to 16. The diversified HQ control cleared 20 worlds with either fee.

## 0.62.0 · General inflation at renewal

From year six, the rival pricing benchmark includes the same general cost index as claims and partner books. Rivals still review rates on their own schedule. The annual report and product editor show year-on-year inflation separately from the rise since launch. Temporary product shocks stay outside the general index. The player controls direct rates.

Run `node scripts/bench.mjs --years 10 --keep --seeds 4` and `node scripts/bench.mjs --years 20 --keep --seeds 4` on both versions. Each term pairs the official seed (91 or 501) with the same three alternatives. The first table pools the four original strategies on each version, including failed businesses. Net profit, underwriting profit and policies are medians. Hits require the term's €7M or €14M target and all insurance qualifications.

| Term | Version | Net | Underwriting | Final policies | Hits | Completed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 10 years | 0.61.0 | €6.82M | €6.20M | 19,694 | 7/16 | 15/16 |
| 10 years | 0.62.0 | €9.29M | €7.90M | 23,997 | 12/16 | 15/16 |
| 20 years | 0.61.0 | €3.00M | −€2.07M | 11,841 | 2/16 | 11/16 |
| 20 years | 0.62.0 | €17.20M | €8.34M | 25,980 | 9/16 | 12/16 |

Two additional 0.62.0 strategies isolate the player's decision. Each January after the opening bulletin, they apply the general index to the original direct base prices, rounded to whole euros within editor limits. Compare with HQ only and Expansion after capacity review under the same market conditions. The two research strategies already use market quotes.

| Term | Direct prices | Median net | Median underwriting | Median final policies | Hits |
| --- | --- | ---: | ---: | ---: | ---: |
| 10 years | Fixed | €13.17M | €11.80M | 24,830 | 7/8 |
| 10 years | Indexed | €12.63M | €10.55M | 17,260 | 8/8 |
| 20 years | Fixed | €24.60M | €14.26M | 32,499 | 6/8 |
| 20 years | Indexed | €18.09M | €9.86M | 11,398 | 5/8 |

Indexing improved net in four of eight ten-year pairs and zero of eight twenty-year pairs. The fixed-price companies carried considerably more policies. The liability specialist reached the ten-year target once and the twenty-year target zero times in four worlds. These small samples leave long-term specialist balance open. On the five-year official seed, `node scripts/bench.mjs --keep --seeds 1` reproduced all 24 previous results and monthly timelines exactly.

## 0.63.0 · Seeded economic periods

The launch year sets the index at 100. From year two, the seed, the last published provincial employment figures and public periods shape the inflation path. Each economic period lasts two to four years. A new January rate compounds on the existing price level and carries some of the previous rate forward. Salaries respond with a lag. General overhead, replacement costs, rival rates and partner tariffs share the price index. The economic period also affects new business, price sensitivity and expected sector returns. From year six, product shocks can follow events in the public history and rotate after two or three years.

To reproduce the comparison, run the following on 0.62.0 and 0.63.0 with the default settings. Pair by term, strategy name and seed. The five-year check covers 24 strategies on the official seed only. Each longer term covers six strategies on the official seed and the same three alternatives. Medians include failed businesses. A hit requires the term’s existing insurance qualifications and profit target.

```sh
node scripts/bench.mjs --keep --seeds 1
node scripts/bench.mjs --years 10 --keep --seeds 4
node scripts/bench.mjs --years 20 --keep --seeds 4
```

| Years | Version | Median net | Median underwriting | Median final policies | Hits | Completed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 5 | 0.62.0 | €3.10M | €0.33M | 25,695 | 13/24 | 24/24 |
| 5 | 0.63.0 | €3.27M | €0.45M | 30,897 | 16/24 | 24/24 |
| 10 | 0.62.0 | €11.48M | €8.52M | 20,438 | 20/24 | 23/24 |
| 10 | 0.63.0 | €13.62M | €11.25M | 21,475 | 20/24 | 24/24 |
| 20 | 0.62.0 | €17.40M | €9.43M | 15,391 | 14/24 | 20/24 |
| 20 | 0.63.0 | €16.29M | €7.69M | 18,705 | 13/24 | 21/24 |

First-year monthly figures matched on every official-seed run. Net improved in 19 of 24 five-year pairs, 18 of 24 ten-year pairs and 13 of 24 twenty-year pairs. Mean changes were +€0.43M, +€1.43M and +€1.68M respectively. The twenty-year median fell despite the positive mean.

In the twenty-year HQ and expansion comparisons, indexing beat fixed pricing on net in four of eight pairs, up from zero of eight in 0.62.0. Its median net still trailed (€12.33M versus €26.12M). Each world below uses the six strategies above. The small sample illustrates how the ranking changes with the world.

| Twenty-year seed | Prices above launch | Highest net profit | Winning approach by net | Target hits |
| ---: | ---: | ---: | --- | ---: |
| 501 | 100% | €74.08M | Expansion, annual inflation | 6/6 |
| 2654436262 | 64% | €33.76M | Expansion after capacity review | 4/6 |
| 1013904727 | 71% | €29.01M | Expansion after capacity review | 1/6 |
| 3668340488 | 86% | €26.17M | Direct, targeted campaigns | 2/6 |

Liability with LexAid and training cleared one of four worlds in each long term. The biggest remaining differences are the ease of seed 501 compared with 1013904727 and the specialist’s reliance on a favourable book. All 20-year results use the same €14M target.

## 0.64.0 · Central bank and investment sectors

The bank opens at 2% in 2025. Each January thereafter it responds to the new inflation figure and last year's provincial unemployment. It moves in quarter points, by at most 1.25 points per year, within 0.5–6%. A higher rate reduces new business, increases price sensitivity and cools the following year's inflation. Short positions pay the current bank rate plus one percentage point annually, charged daily.

Sector returns now combine the economic climate, public national eras and the bank's rate level and change. These shifts affect daily price drift and the likelihood of favourable news. Repricing takes place over the year. Random bond stories no longer announce policy decisions. Investment research keeps the public assumptions from the day of its 90-day report. Country history reconstructs the same relationships for 1995–2024 and appends completed game years.

For the paired check, run the following at the default settings on both 0.63.0 and 0.64.0. Pair by term, strategy and seed. The five-year sample uses the official seed and 24 strategies. Each longer term uses six strategies on the official seed plus three alternatives. Medians include failures. Hits use the existing insurance qualifications and term targets.

```sh
node scripts/bench.mjs --years 5 --keep --seeds 1
node scripts/bench.mjs --years 10 --keep --seeds 4
node scripts/bench.mjs --years 20 --keep --seeds 4
```

| Years | Version | Median net | Median underwriting | Median investments | Median final policies | Hits | Completed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 5 | 0.63.0 | €3.27M | €0.45M | €2.95M | 30,897 | 16/24 | 24/24 |
| 5 | 0.64.0 | €3.23M | €0.45M | €2.91M | 30,694 | 15/24 | 24/24 |
| 10 | 0.63.0 | €13.62M | €11.25M | €2.08M | 21,475 | 20/24 | 24/24 |
| 10 | 0.64.0 | €13.75M | €10.61M | €2.71M | 19,271 | 18/24 | 23/24 |
| 20 | 0.63.0 | €16.29M | €7.69M | €9.41M | 18,705 | 13/24 | 21/24 |
| 20 | 0.64.0 | €19.93M | €11.18M | €10.24M | 17,139 | 15/24 | 21/24 |

First-year monthly figures matched on every official-seed run. Net improved in 9, 17 and 15 of 24 pairs respectively. Mean changes were −€0.01M, +€0.75M and −€0.62M. The biggest twenty-year decline was €22.62M for expansion with annual repricing on seed 501. Treat the improvement in median profit cautiously given the small number of distinct worlds and the decrease in ten-year completion.

The four original comparison seeds produced the following paths over twenty years, counting the 19 decisions after launch. Price indices use 2025 = 100.

| Seed | Rate range | Cuts | Holds | Raises | 2044 price index |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 456795764 | 2.00–5.25% | 6 | 4 | 9 | 201.0 |
| 3534394450 | 1.25–4.25% | 9 | 2 | 8 | 169.5 |
| 3692337518 | 0.75–5.00% | 8 | 2 | 9 | 177.5 |
| 1817917921 | 0.50–4.50% | 7 | 5 | 7 | 162.8 |

## 0.65.0 · Market awareness

Uninsured households can now start shopping in response to public outreach. Discover the Value of Insurance also improves conversion. Your First Policy attracts more shoppers over a shorter period. Both leave office access unchanged and can benefit rivals.

Run `node scripts/bench.mjs --keep --only "Direct, history"` to compare five years on the same 24 seeds. Both direct insurers use research pricing and aim for three sales offices. The outreach bot alternates national campaigns every 182 days when the estimate is below 8% of cash. Figures are medians except for target hits.

| Strategy | Net | Underwriting | Policies | Hits |
| --- | ---: | ---: | ---: | ---: |
| Direct, history and Data room | €2.44M | €1.66M | 20,694 | 18/24 |
| Same with market awareness | €2.73M | €1.93M | 22,764 | 19/24 |

Outreach improved profit in 16 of 24 pairs. Mean paired gain was €65,982. The results include changes in later claims, staffing and expansion.

## 0.66.0 · Reputation and switching

Direct quotes and renewals now respond to reputation until the offered premium is 15% above or below the rival average, up from 10%. The effect still peaks at a 6% perceived price advantage at 100 reputation or a 6% penalty at zero. At a 12% gap, a reputation of 100 now improves the perceived offer by 1.2% of the market price. Partner contracts are unchanged.

Run `node scripts/bench.mjs --keep --only "Direct, history"` on 0.65.0 and 0.66.0. Each row compares the same 24 five-year seeds. Net profit, underwriting profit and policy counts are medians. Mean net changes and wins compare each seed with its previous result.

| Strategy | Net before → after | Underwriting before → after | Policies before → after | Hits before → after | Mean net change | Higher net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HQ only | €4.19M → €4.42M | €3.66M → €3.87M | 27,859 → 29,048 | 22 → 21 | +€184,252 | 16/24 |
| Direct, history and Data room | €2.44M → €2.86M | €1.66M → €2.31M | 20,694 → 21,798 | 18 → 18 | +€177,966 | 15/24 |
| Same with market awareness | €2.73M → €2.64M | €1.93M → €2.00M | 22,764 → 22,698 | 19 → 19 | +€67,793 | 12/24 |

## 0.67.0 · Reputation among new shoppers

Your First Policy gains a 2% acquisition boost and a 12-week half-life at standard settings. Campaign prices and Discover the Value of Insurance stay unchanged. Both campaigns now give the sponsor an advantage or disadvantage with uninsured shoppers who entered the market because of the campaign. The existing shopping draw distinguishes them. At reputation 50 nothing changes. The additional adjustment peaks at ±15 percentage points when the original application chance is 50% and reputation is 100 or zero. Geography and underwriting still apply.

Run `node scripts/bench.mjs --keep --seeds 72 --only "Direct, history"` with the 0.67.0 benchmark strategies on each engine version. Compare the four direct strategies in `reports/rank-bench.jsonl` by seed, including failures. Each uses the same research pricing and sales office targets. The bot starts national campaigns every 182 days from day 29 if affordable. Each single campaign keeps its original dates and skips the other. The 72 worlds include the original 24 and 48 additional seeds. Values are five-year means. Wins compare 0.67.0 profit with direct sales on the same seed.

| Campaigns | Profit before | Profit after | Change | After vs direct | Wins | Target hits before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| None | €2,942,924 | €2,942,924 | €0 | — | — | 61 → 61 |
| Discover only | €2,998,751 | €2,973,916 | −€24,835 | +€30,992 | 42/72 | 64 → 59 |
| Your First Policy only | €2,864,681 | €2,942,863 | +€78,183 | −€61 | 40/72 | 59 → 60 |
| Both alternating | €2,910,199 | €3,003,996 | +€93,797 | +€61,072 | 42/72 | 60 → 62 |

With alternating campaigns the share of extra shoppers applying rose from 22.2% to 25.0% in the household sample. Mean spend was €250,552. The profit advantage over direct sales was −€5,728 on the original 24 seeds and +€94,472 on the additional 48. A few large changes matter. Removing the single largest improvement over the previous version reduces the mean improvement from €93,797 to €20,397. The results leave substantial uncertainty about the return in other worlds.

## 0.68.0 · Household claims and ranked replays

Each household now has its own daily stream of random draws for claims. Gaining or losing a customer leaves other households' draws intact. Partner settlements use a separate stream. The same seed can produce different losses from 0.67.0, so ranked results use a new balance version. Shared scores can now be checked by replaying the recorded decisions from the official start.

Run `node scripts/bench.mjs --keep --seeds 2 --only "HQ only"` on 0.67.0 (`e11fb85`) and 0.68.0 (`a239782`). The five-year benchmark uses the same strategy on both versions. Net profit includes investments and is rounded to the nearest euro.

| Seed | Net profit 0.67.0 → 0.68.0 | Final policies 0.67.0 → 0.68.0 | Last day 0.67.0 → 0.68.0 |
| --- | ---: | ---: | ---: |
| 36489 (official) | €6,135,714 → €5,117,589 | 25,362 → 24,648 | 1,825 → 1,825 |
| 2654472250 | −€2,197,827 → −€2,417,501 | 19,988 → 20,296 | 809 → 808 |

The company cleared the €1M target on the official seed in both versions and failed early on the second seed in both. Two seeds illustrate how individual runs can change. They give little evidence about average profitability.

## 0.69.0 · Three, seven and fifteen years

The Founder, CEO and Tycoon keep seeds 36489, 91 and 501. Ranked terms change from 5, 10 and 20 years to 3, 7 and 15. The targets are €1M, €12M and €90M. The eligibility tests and simulation economics are unchanged. Sandbox still allows 1–25 years.

Run each command from the repository root. The first three batches compare strategies on eight matched seeds per term, including the official seed. The last batch repeats all 16 combinations of catastrophe and aggregate cover on each official seed. This gives 408 benchmark games and 48 treaty trials, including 12 repeat checks. All 12 reproduced both net profit and the treaty records exactly.

```sh
node scripts/bench.mjs --years 3 --seeds 8 --keep
node scripts/bench.mjs --years 7 --seeds 8 --keep
node scripts/bench.mjs --years 15 --seeds 8 --keep
node --import tsx scripts/rankedLab.mjs treaties
```

All amounts below are millions of euros. The integrated company uses all lines, research pricing, negotiated books, screening, hybrid legal services, training, development, campaigns, event response, reviewed expansion and advised trading. Only the annual treaty decision differs between its four variants. XL retains 6% and stop-loss attaches at 95% from year two. Each hit requires a qualifying insurance business and net profit at or above the final target. Targets were applied to the completed results after calibration.

| Years | Strategy | Median net | Median underwriting | Official net | Hits |
| ---: | --- | ---: | ---: | ---: | ---: |
| 3 | HQ only | 0.32 | 0.24 | 1.71 | 1/8 |
| 3 | Integrated, uninsured | 1.49 | 1.19 | 2.63 | 6/8 |
| 3 | Integrated, XL | 1.16 | 0.90 | 2.36 | 6/8 |
| 3 | Integrated, stop-loss | 1.41 | 1.13 | 2.54 | 6/8 |
| 3 | Integrated, both | 1.07 | 0.82 | 2.31 | 5/8 |
| 7 | HQ only | 8.53 | 8.23 | 6.60 | 2/8 |
| 7 | Integrated, uninsured | 21.19 | 17.58 | 16.52 | 8/8 |
| 7 | Integrated, XL | 19.44 | 16.42 | 15.58 | 8/8 |
| 7 | Integrated, stop-loss | 22.08 | 18.72 | 15.78 | 8/8 |
| 7 | Integrated, both | 18.87 | 16.00 | 15.31 | 8/8 |
| 15 | HQ only | 21.31 | 13.78 | 26.10 | 0/8 |
| 15 | Integrated, uninsured | 98.59 | 69.40 | 120.43 | 4/8 |
| 15 | Integrated, XL | 99.91 | 66.02 | 107.72 | 4/8 |
| 15 | Integrated, stop-loss | 106.73 | 68.75 | 108.48 | 4/8 |
| 15 | Integrated, both | 91.26 | 63.39 | 106.47 | 4/8 |

The three-year target sits near the median with both covers. HQ earned €1.71M on that official seed but lost €20,212 on underwriting, so it did not qualify. At seven years all ten official strategies cleared €4M. Raising the target to €12M left four winners and kept every integrated cover choice viable. At fifteen years €90M split each integrated group evenly. Across all strategies the final targets produced 49/248, 41/80 and 16/80 hits respectively. The strategy mix differs by term.

Every treaty choice cleared the target on each official seed. Uninsured earned the most on all three. Across the eight seeds the combined variant bound 16, 48 and 109 annual treaties respectively. XL recoveries totaled €1.61M, €1.51M and €0.96M. Stop-loss at 95% never paid in these paired runs. Later decisions can diverge as available cash changes. Eight worlds give limited evidence about rare disasters or player difficulty.

## 0.70.0 · Reinsurance renewal pricing

Event XL and stop-loss earn separate adjustments. Each covered year subtracts 10% of the base rate without a recovery or adds 20% with a paid or pending recovery. Each adjustment is bounded at ±50% and resets after a gap in that cover. January locks the price. Retentions, limits, the stop-loss bundle discount and ranked targets are unchanged.

Run these commands on 0.69.0 and 0.70.0 for 35 paired comparisons. The first three seeds per short and medium term and the official long-term seed use identical strategy settings across versions. The table shows all four integrated variants on the official seeds and both covers together on the additional seeds. Premiums sum annual prices at binding. Net profit includes investments. Both uninsured controls matched exactly on all seven worlds.

```sh
node scripts/bench.mjs --keep --only Integrated --years 3 --seeds 3
node scripts/bench.mjs --keep --only Integrated --years 7 --seeds 3
node scripts/bench.mjs --keep --only Integrated --years 15 --seeds 1
```

| Years | Seed | Cover | Treaty premiums 0.69 → 0.70 | Net profit 0.69 → 0.70 |
| ---: | ---: | --- | ---: | ---: |
| 3 | 36489 | none | €0 → €0 | €2,630,180 → €2,630,180 |
| 3 | 36489 | xl | €260,740 → €244,895 | €2,359,467 → €2,375,468 |
| 3 | 36489 | stop | €88,465 → €83,089 | €2,538,331 → €2,543,760 |
| 3 | 36489 | both | €304,973 → €286,440 | €2,312,149 → €2,331,272 |
| 3 | 2654472250 | both | €348,792 → €327,825 | €933,402 → €955,450 |
| 3 | 1013940715 | both | €374,137 → €411,014 | €1,143,763 → €1,111,119 |
| 7 | 91 | none | €0 → €0 | €16,524,146 → €16,524,146 |
| 7 | 91 | xl | €1,282,797 → €1,540,935 | €15,582,337 → €15,299,225 |
| 7 | 91 | stop | €435,234 → €301,900 | €15,777,306 → €15,929,348 |
| 7 | 91 | both | €1,500,414 → €1,691,885 | €15,307,809 → €15,100,955 |
| 7 | 2654435852 | both | €1,822,695 → €1,278,718 | €21,855,934 → €22,343,953 |
| 7 | 1013904317 | both | €1,828,382 → €1,237,846 | €22,444,221 → €22,306,603 |
| 15 | 501 | none | €0 → €0 | €120,432,138 → €120,432,138 |
| 15 | 501 | xl | €4,949,640 → €2,734,835 | €107,720,085 → €110,993,794 |
| 15 | 501 | stop | €1,650,732 → €914,456 | €108,483,193 → €109,558,121 |
| 15 | 501 | both | €5,789,309 → €3,198,780 | €106,468,055 → €110,245,529 |

Seed 91 illustrates why the two covers renew separately. With XL alone, three treaty years recorded recoveries and total premiums rose. With stop-loss alone, there were no recoveries and premiums fell. Later cash and business decisions can also diverge. These runs test renewal behavior on selected worlds and provide limited evidence about rare events.

## 0.71.0 · Staffing during fast growth

At skill 3 and standard output, Underwriting and Customer service now cover 8,000 ordinary direct policies each, down from 22,000. Fraud reaches the same workload at 8,000 instead of about 26,200. Weekly automatic checks fall from 144 to 48 per underwriter. Default claims capacity falls from four to two ordinary cases per handler per day, including temporary relief. The lower service capacity also brings the full empty-team renewal penalty forward to 8,000 policies.

Run `node --import tsx --test --test-name-pattern="fast growth" tests/supportBalance.test.ts`. For the earlier values run the same fixture against 0.70.0 and read the diagnostics before the new overload assertion. Seed 537 starts with one onboarded skill-3 employee per team and no turnover. The workforce stage runs for 365 days, adding 20 policies per day from 2,500 to 9,800 at 6% expected annual claim frequency. Training spends €30,000 per person annually. The project scenarios assume Policy automation, Ticket system and AI fraud analysis are already live. This isolates capacity from sales feedback, project delivery and actual queue fluctuations.

| Year-end workload | Underwriting | Claims | Customer service | Fraud |
| --- | ---: | ---: | ---: | ---: |
| 0.70.0 without investment | 56% | 68% | 56% | 47% |
| 0.71.0 without investment | 191% | 212% | 191% | 191% |
| Training only | 125% | 91% | 125% | 125% |
| Projects only | 142% | 155% | 147% | 147% |
| Training and projects | 76% | 79% | 79% | 79% |

Run `node scripts/bench.mjs --keep --only "Regional branches everywhere" --seeds 4` on both versions. These three-year strategies adjust claims staffing fortnightly. Across the same four seeds the following medians changed. Neither strategy hit the target on either version. This small sample checks the wider impact and gives limited evidence about win rates.

| Strategy | Net €M | Underwriting €M | Final policies |
| --- | ---: | ---: | ---: |
| HQ only | 0.33 → 0.09 | −0.49 → −0.63 | 19,517 → 19,429 |
| Regional branches everywhere | −0.05 → −0.07 | −0.60 → −0.63 | 19,517 → 19,459 |

### Three-year engagement check on 0.71.0

Kept the current economics and challenge rules. Two fully managed strategies won 76 of 96 games (79.2%) on the same 48 worlds. They won 74 of 94 (78.7%) excluding the ranked seed. The two strategies share worlds and decisions, so this measures two variants on 48 seeds. It gives no estimate of the win rate for human players.

Reproduce with the official seed 36489 and 47 more seeds. Both commands include the same HQ control. Count that control once.

```sh
node scripts/bench.mjs --keep --only "history four, idle|history four, fixed|managed|integrated, none" --seeds 48
node scripts/bench.mjs --keep --only "Direct, fixed prices|Integrated, xl|History four, research|targeted campaigns" --seeds 48
```

| Strategy | Wins / 48 | Net losses / 48 | Median net (€M) | Median underwriting (€M) |
| --- | ---: | ---: | ---: | ---: |
| History four, idle | 0 | 47 | −0.68 | −0.68 |
| History four, fixed | 1 | 41 | −0.88 | −1.33 |
| History four, research | 1 | 37 | −0.77 | −1.26 |
| Managed, history four | 5 | 28 | −0.41 | −0.88 |
| Direct, fixed prices | 7 | 17 | 0.43 | −0.22 |
| Direct, targeted campaigns | 13 | 12 | 0.57 | 0.08 |
| HQ only | 17 | 15 | 0.69 | 0.25 |
| Managed, fixed without studies | 31 | 3 | 1.36 | 0.97 |
| Integrated, none | 40 | 2 | 1.82 | 1.36 |
| Integrated, xl | 36 | 1 | 1.52 | 1.12 |

A win requires completing three years, earning premiums every year, ending with policies, making positive underwriting profit and reaching €1M net profit. All four history strategies picked the same four direct lines per seed, with 26 distinct combinations across seeds. The idle bot survived every run. Its best profit was €12,891.

With all eight lines and full management, adding studies and tariff reviews together increased net profit on 38 seeds and converted nine losses into wins with no wins lost. The two integrated variants differ in catastrophe reinsurance. Restricting the direct catalogue to four low-risk lines left even the managed bot well below target. The 80% result depends on the wider business strategy.

## 0.72.0 · Four-product research

With analysts on staff, the first three studies that unlock new measures give 60%, 80% and 100% of the research reach available for the catalogue. The introductory review counts. The bonus changes new direct group sizes in quotes and previews. Pending offers, direct renewals, partner sales and challenge criteria keep their existing rules.

Four products get the full research effect. Three and five get three quarters, six gets half, seven gets a quarter and eight gets none. Divide the research effect by 1 + active distributors / 8. Use the larger of that result and the existing specialist share of the line’s focused distribution. One and two products retain their original specialist shares. The population cap still applies.

Run this on 0.71.0 and 0.72.0 with the same staffing settings, including claims capacity 2. The 48 seeds include 36489. Each version plays 432 games. Wins require the full three-year €1M challenge criteria.

```sh
node scripts/bench.mjs --keep --only "history four|integrated, none|integrated, xl|managed, fixed|targeted campaigns" --seeds 48
```

| Strategy | Wins before → after | Median net €M | Median underwriting €M |
| --- | ---: | ---: | ---: |
| History four, idle | 0 → 0 | −0.68 → −0.68 | −0.68 → −0.68 |
| History four, fixed | 1 → 1 | −0.88 → −0.88 | −1.33 → −1.33 |
| History four, research | 1 → 38 | −0.77 → 1.88 | −1.26 → 1.24 |
| Managed, history four | 5 → 38 | −0.41 → 2.51 | −0.88 → 1.75 |
| Direct, targeted campaigns | 13 → 13 | 0.57 → 0.57 | 0.08 → 0.08 |
| HQ only | 17 → 17 | 0.69 → 0.69 | 0.25 → 0.25 |
| Managed, fixed without studies | 31 → 31 | 1.36 → 1.36 | 0.97 → 0.97 |
| Integrated, none | 40 → 40 | 1.82 → 1.82 | 1.36 → 1.36 |
| Integrated, xl | 36 → 36 | 1.52 → 1.52 | 1.12 → 1.12 |

An initial trial without sharing analyst attention across distributors produced 19 direct wins and 22 managed wins on the first 24 seeds. Use the same command with `--seeds 24` and omit the partner adjustment in `researchFocus` to reproduce that trial.

The two research bots both won 79.2% on the calibration seeds. With car insurance they won 17/20 direct and 20/20 managed. Without it they won 21/28 and 18/28. The managed bot can also buy partner books outside its four direct lines. Median final policies jumped from 8,820 to 30,835 direct and from 16,434 to 42,374 managed. Both bots adjust claims staffing fortnightly.

The idle bot lost money in 47 games. All five eight-product strategies matched their earlier profit, underwriting and policy counts on every seed. They launched all eight lines immediately. These runs do not measure expanding from four to eight later, longer terms or human win rates.

## 0.73.0 · Managing a mature book

From year four, ordinary severity increases for one peril at a time in each product. The seed and line determine the first start and the peril rotation on independent channel 15. Each rise builds over one year, peaks at +60% at default trend strength, and fades by the end of the second year. The next episode starts three years after the previous onset. A current whole-line average-claim study backed by data and a staffed claims team removes 70% of the increase on in-house business. A review during the episode does the same for that partner, including delegated claims. Both last a year and cannot stack. Post-year-three reviews also support a 5% or 10% distribution cut at renewal, depending on combined ratio.

Severe storm, flood and fire damage scales with provincial exposure in the affected lines. The increase starts above 0.5%, reaches full strength at 3%, ramps through year four and is capped at +200% for intensity 2.5 or greater. Event frequency and treaty limits stay fixed. Reinsurance estimates the largest published event on the current portfolio. The optional outside-specialist rule defaults to manual.

Run the following benchmarks on 0.72.0 and 0.73.0. The earlier version ignores the new strategy names. Filters include HQ only. The first seed is the challenge seed, followed by the same increment of 0x9e3779b1 modulo 2³². The comparison used prebuilt rankedLab batches with the same filters and seed counts, keeping output separate for each version.

```sh
node scripts/bench.mjs --keep --years 3 --seeds 48 --only "History four, idle|History four, research|Direct, targeted campaigns"
node scripts/bench.mjs --keep --years 7 --seeds 6 --only "Integrated, none|cost watch"
node scripts/bench.mjs --keep --years 15 --seeds 6 --only "Integrated, none|cost watch|year 12"
```

All 192 three-year pairs matched on profit, underwriting, policies, day and completion. History four won 38/48 with research and 0/48 idle. HQ only won 17/48 and Direct, targeted campaigns won 13/48. None of these strategies opted into automatic outage calls.

Medians in €M include incomplete runs. Hits use the full challenge criteria. The longer runs are small paired experiments, so read the individual decisions alongside the hit count.

| Years | Strategy | Net | Underwriting | Finishes | Hits |
| --- | --- | ---: | ---: | ---: | ---: |
| 7 | HQ only | 7.75 → 6.35 | 7.47 → 5.06 | 6 → 6 | 0 → 0 |
| 7 | Integrated, none | 19.78 → 19.06 | 16.71 → 16.15 | 6 → 6 | 6 → 6 |
| 7 | Integrated, cost watch | 19.09 | 16.50 | 6 | 6 |
| 15 | HQ only | 6.08 → −1.38 | −0.55 → −3.12 | 5 → 3 | 0 → 0 |
| 15 | Integrated, none | 92.06 → 96.89 | 61.42 → 62.63 | 5 → 6 | 3 → 4 |
| 15 | Integrated, cost watch | 93.40 | 61.70 | 4 | 2 |
| 15 | Integrated, year 12 response | 97.12 | 62.84 | 6 | 4 |
| 15 | Integrated, year 12 without reviews | 97.45 | 63.10 | 5 | 3 |

The Integrated control still negotiates, reviews partners, prices from research and calls specialists for every outage. Cost watch adds targeted studies from year four. Two of its 15-year runs lost their licences. The year 12 response adds studies and switches to automatic calls only on breaches and ransomware after eleven years of standard management. All six made 12–18 targeted study purchases. Compared with the control, net and underwriting improved in five of six worlds. Median paired gains were €196,477 net and €186,996 underwriting. These comparisons combine two interventions.

The last strategy also stops reviews and plan changes from year 12, keeping negotiations and renewals. Continuing reviews instead reduced net by a median €166,939 and underwriting by €144,894 across the six matched pairs. One company without reviews lost its licence on the final day. This is a reason to compare the cost of each review against its likely value. The fee estimate uses current annualised premium and compliance staffing. It excludes retention changes and does not guarantee acceptance. None of these trials estimates a human win rate.

Run `node --import tsx --test tests/bookRisk.test.ts` for deterministic replay, save restores, review leverage, regional accumulation, recovery limits and the automatic spending guard.

## 0.74.0 · One risk measure per study

Across all eight products, an investigation can now reveal one general precaution on a peril lead and one measure per subsequent study. After confirmation, players can investigate individual measures at the usual fee and duration. Frequency and severity studies prioritise the strongest reduction for that metric. Each new discovery still counts once for reputation and research reach. The provider network retains its three project rewards.

Run `node scripts/bench.mjs --keep --seeds 6 --only "History four"` on 0.73.0 and 0.74.0. These are three-year median profits in millions of euros and target hits across the same six seeds. The research bot keeps the original report months when following leads and applies discoveries from intermediate reports. The additional `furtherResearch` strategy also funds eligible follow-up questions, skipping measures that decline entire groups.

| Strategy | Net | Underwriting | Hits |
| --- | ---: | ---: | ---: |
| HQ only | 0.39 → 0.56 | 0.04 → 0.06 | 1 → 1 |
| History four, idle | −0.73 → −0.73 | −0.73 → −0.73 | 0 → 0 |
| History four, fixed | −0.85 → −0.85 | −1.35 → −1.35 | 0 → 0 |
| History four, research | 2.36 → 2.36 | 1.44 → 1.51 | 5 → 4 |
| History four, further research (new) | 2.61 | 1.63 | 5 |
| Managed, history four | 3.28 → 3.33 | 2.18 → 2.23 | 6 → 6 |

This small comparison includes both the discovery rules and the bot changes. The two strategies without studies serve as controls.

## 0.75.0 Remove the bundle discount

Direct quotes and renewals no longer give an 8% reduction for owning four or more insurable items. Automatic claim-free and excess discounts remain. Save version 15 starts fresh.

Run `node scripts/bench.mjs --keep --seeds 3 --only "History four, fixed"` on 0.74.0 and 0.75.0. Both strategies left the discount off. Their three-year medians were unchanged.

| Strategy | Net €M before / after | Underwriting €M before / after | Final policies before / after |
| --- | ---: | ---: | ---: |
| HQ only | −0.40 / −0.40 | −1.02 / −1.02 | 19,988 / 19,988 |
| History four, fixed | −0.53 / −0.53 | −1.28 / −1.28 | 8,064 / 8,064 |

## 0.76.0 Partner customers compare premiums

The full portfolio transfers at purchase. On each household anniversary, new buyers and existing customers compare the distributor’s indexed price with the current rival average on that line. At market price the partner keeps its underlying distribution reach and retention. The household’s price sensitivity and the economic climate scale the response to a price gap. Acquisition uses the direct channel’s willingness curve and caps the price-driven increase at 75%. Renewals adjust the odds of staying and apply the square root of that willingness. Both stop at 150% of market. Service, reputation, campaigns, underwriting and exclusions still matter.

The three plans now work through prices alone. Grow the book charges the lower of 94% of the indexed tariff and the rival average. This lets a distributor recover from a high opening price at the risk of taking on losses. Restore margin still charges 118% and Standard charges 100%. Offer generation, direct pricing, random stream IDs and challenge rules stay unchanged.

### One renewal cycle at fixed prices

Run `node --import tsx scripts/partnerDemand.ts` on both versions, copying the script to 0.75.0 for the comparison. The script brings StudyGo forward to day one and buys the full book for each of seeds 1–50. It holds the market and service fixed and processes each household once at each test tariff. The same 100,576 opening policies are represented at every price. Values are issued policies after underwriting, as percentages of the opening count.

| Tariff / market | Renewed before | Renewed after | New before | New after |
| ---: | ---: | ---: | ---: | ---: |
| 90% | 66.3% | 69.5% | 47.1% | 54.7% |
| 100% | 66.3% | 66.3% | 47.1% | 46.9% |
| 110% | 66.3% | 61.4% | 47.1% | 37.2% |
| 125% | 66.3% | 45.4% | 47.1% | 18.4% |
| 140% | 66.3% | 19.9% | 47.1% | 3.6% |
| 150% | 66.3% | 0% | 47.1% | 0% |
| 182.5% | 66.3% | 0% | 47.1% | 0% |

### Three-year companies

Run `node scripts/bench.mjs --keep --seeds 24 --only "Sales offices|Managed, history four|Liability, LexAid and training"` on 0.75.0 and 0.76.0. Each strategy uses the same 24 seeds, starting with the official challenge seed. The table shows medians across all companies and qualifying €1M finishes. The new strategy only runs on 0.76.0.

| Strategy | Net €M | Underwriting €M | Final policies | Hits |
| --- | ---: | ---: | ---: | ---: |
| HQ only | 0.77 → −0.24 | 0.44 → −0.71 | 19,552 → 15,493 | 10 → 2 |
| Managed, history four | 3.24 → 1.29 | 2.15 → 0.57 | 41,588 → 37,043 | 21 → 14 |
| Sales offices everywhere | 0.53 → −0.24 | 0.29 → −0.71 | 20,341 → 15,493 | 9 → 1 |
| Sales offices, demand review | −0.21 | −0.43 | 19,025 | 2 |
| Sales offices, no partners | 0.03 → 0.03 | −0.43 → −0.43 | 16,992 → 16,992 | 2 → 2 |
| Sales offices, negotiate | 0.93 → −0.23 | 0.39 → −0.65 | 20,652 → 15,621 | 11 → 1 |
| Liability, LexAid and training | 0.34 → 0.23 | −0.26 → −0.35 | 27,673 → 28,037 | 3 → 2 |

The direct control matched exactly on net profit, underwriting and policy count across all seeds. The demand review bot follows Sales offices everywhere until the first plan choice. It compares estimated customer volume times the premium left after commission and estimated claims. It earned more net profit on 18 of 24 seeds, but median net profit remained negative. These trials measure bot choices and do not estimate human win rates.

## 0.77.0 How sellers built their portfolios

Previously the generator reserved a fixed share of eligible households, set a tariff to achieve the seller’s target loss ratio and sized groups to reach a premium budget. It reconstructed prior premiums with a fixed 0.96 multiplier per year. Inflation already applied to the tariff at publication.

Each seller now samples potential buyers and competes for them in every year of its track record. The configured share and premium budget set the audience and group size at market parity. The seller passes through half of small gaps between its target and the market, tapering toward a 25% markup or discount for extreme targets. This calibration applies before the player’s reputation and plan adjustments. Sales and renewals use the same price response as live partners. The last year’s customers form the book, and their expected claims determine the loss ratio at the actual offer price. The target margin can be missed.

The history uses archived inflation, claim cost pressures, demand and price sensitivity, the line’s cycle and risk forecasts from preceding years. The annual reconstruction uses a fixed sample of household risks. For initial offers arriving in 2026 the 2025 row uses known launch conditions. Later tenders use completed years. Historical claims still include sampling noise and seller reporting bias. The purchase price now follows general inflation too. Save version 16 includes historical policy counts and relative tariffs.

### First offers over 50 seeds

Run `node --import tsx scripts/partnerOrigins.ts` with the same script on 0.76.0 and 0.77.0. Open the Aurel office on seeds 1–50 with no products or purchases. Advance the normal daily simulation through the last first-round offer and use live rival prices on each arrival day. Each column gives the median except for the count of offers reaching the rejection threshold. No offer was empty in either run.

| Seller | Tariff / market | At least 150% | Policies | Annual premium | Expected loss ratio |
| --- | ---: | ---: | ---: | ---: | ---: |
| LexAid | 136.3% → 111.1% | 20 → 0 | 7,058.5 → 6,948 | €648,903 → €511,918 | 38.9% → 49.6% |
| StudyGo | 182.5% → 115.7% | 38 → 0 | 1,885.5 → 2,512.5 | €418,271 → €356,239 | 45.6% → 69.0% |
| Coast Guild | 132.6% → 110.7% | 18 → 0 | 1,824 → 1,506.5 | €696,276 → €461,629 | 56.5% → 69.4% |
| Veritas | 127.4% → 107.3% | 15 → 0 | 590 → 612.5 | €540,133 → €475,705 | 82.7% → 95.7% |
| Harbour Mutual | 104.2% → 103.9% | 0 → 0 | 3,425 → 3,265 | €419,527 → €395,234 | 77.3% → 78.5% |
| Velora | 251.7% → 118.5% | 50 → 0 | 1,298 → 1,844 | €478,810 → €316,267 | 41.0% → 87.3% |

### Three-year companies

Run `node scripts/bench.mjs --keep --seeds 24 --only "Sales offices|Managed, history four|Liability, LexAid and training"` on each version. The 24 matched seeds per strategy start with the official challenge seed. The table shows medians and qualifying €1M finishes. The direct-only control changes because the households reserved by sellers also change. Households outside those books remain eligible for direct sales.

| Strategy | Net €M | Underwriting €M | Final policies | Hits |
| --- | ---: | ---: | ---: | ---: |
| HQ only | −0.24 → 0.03 | −0.71 → −0.40 | 15,493 → 15,978 | 2 → 1 |
| Managed, history four | 1.29 → 1.49 | 0.57 → 0.97 | 37,043 → 39,540 | 14 → 14 |
| Sales offices everywhere | −0.24 → 0.03 | −0.71 → −0.45 | 15,493 → 15,978 | 1 → 0 |
| Sales offices, demand review | −0.21 → 0.05 | −0.43 → −0.31 | 19,025 → 18,708 | 2 → 1 |
| Sales offices, no partners | 0.03 → −0.13 | −0.43 → −0.42 | 16,992 → 16,974 | 2 → 1 |
| Sales offices, negotiate | −0.23 → 0.04 | −0.65 → −0.43 | 15,621 → 15,937 | 1 → 0 |
| Liability, LexAid and training | 0.23 → 0.25 | −0.35 → −0.36 | 28,037 → 29,084 | 2 → 2 |

## 0.78.0 · Mass incident reporting

Reports from pile-ups, coordinated thefts and epidemic cancellations arrive over up to seven days, weighted towards the incident date. Losses are fixed before renewals. Reserves and handling time start on report. Save version 17 stores outstanding reports.

Run `node --import tsx --test tests/concentration.test.ts` for the seeded comparison. Seed 356 uses Aurel, standard travel cover, one additional acceptance employee, two additional handlers and €30M opening cash to survive the week. The epidemic starts on day 490 in both versions.

| Measure | 0.77.0 | 0.78.0 |
| --- | ---: | ---: |
| Oreby reports on days 490–496 | 21, 0, 0, 0, 0, 0, 0 | 5, 2, 6, 2, 3, 2, 1 |
| National incident claims | 5,495 | 5,495 |
| National incident gross | €6,209,003 | €6,209,003 |

Run `node scripts/bench.mjs --keep --only "HQ only" --seeds 12` on both versions. The three-year comparison uses the same 12 seeds, including the official seed.

| Strategy | Median net €M | Median underwriting €M | Median policies | €1M hits |
| --- | ---: | ---: | ---: | ---: |
| HQ only | −0.09 → −0.09 | −0.42 → −0.42 | 15,878 → 15,878 | 1/12 → 1/12 |

## 0.79.0 · Complaints while waiting for claims

Each overdue in-house file still open after daily processing can generate a complaint each day. For D days past the deadline the daily chance is 2% × D / (D + 30). Customer service reduces this by up to half using the same staffing, workload and skill calculation as broker fees. Channel 17 uses the claim ID. These complaints count toward Claims handling, reputation loss and audit pressure. Late settlement keeps its own complaint check.

Run `node --import tsx --test tests/waitingComplaints.test.ts` for the queue comparison. On seed 42, day 100, with 10,000 files 30 days overdue, the new rule generated 102 complaints with no service staff and 51 at full effectiveness. Previously both counts were zero.

Run `node scripts/bench.mjs --keep --only "History four, idle|Managed, history four" --seeds 12` on both versions. The three-year comparison uses the same 12 seeds per strategy, including the official seed.

| Strategy | Median net €M | Median underwriting €M | Median policies | €1M hits |
| --- | ---: | ---: | ---: | ---: |
| HQ only | −0.09 → −0.09 | −0.42 → −0.42 | 15,878 → 15,878 | 1/12 → 1/12 |
| History four, idle | −0.63 → −0.68 | −0.63 → −0.68 | 5,598 → 5,556 | 0/12 → 0/12 |
| Managed, history four | 1.48 → 1.48 | 0.98 → 0.98 | 36,658 → 36,658 | 8/12 → 8/12 |

## 0.80.0 · Excessive complaints at audit

An audit now records excessive complaints as a finding at the same threshold that triples audit pressure (100 by default). The count is capped by both the estimated complaints over the last 12 months and the total received since the last inspection. Prior complaints can still increase audit risk. They cannot trigger another finding. The existing warning and licence rules apply, including at the mandatory final audit. No additional fine applies.

Run `node scripts/bench.mjs --keep --only "History four, idle|Managed, history four" --seeds 12` on both versions. These are three-year results for 12 matched seeds per strategy. Warnings count companies with an audit warning for any cause. Revocations count runs ending with licence loss.

| Strategy | Warnings | Revocations | Median net €M | Median underwriting €M | €1M hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| HQ only | 0 → 0 | 0 → 0 | −0.09 → −0.09 | −0.42 → −0.42 | 1/12 → 1/12 |
| History four, idle | 4 → 12 | 0 → 5 | −0.68 → −0.58 | −0.68 → −0.58 | 0/12 → 0/12 |
| Managed, history four | 4 → 4 | 0 → 0 | 1.48 → 1.48 | 0.98 → 0.98 | 8/12 → 8/12 |

## 0.81.0 Automatic underwriting backlog

Underwriters use available checks on the oldest waiting applications that fit before checking new arrivals. Explicit reviews stay with the player.

Run `node scripts/bench.mjs --keep --only branches --seeds 3` on both versions. All four strategies were unchanged at the precision shown over three matched seeds each.

| Strategy | Median net €M | Median underwriting €M | Median policies | €1M hits |
| --- | ---: | ---: | ---: | ---: |
| HQ only | −0.67 | −1.28 | 15,677 | 0/3 |
| Regional branches everywhere | −0.67 | −1.28 | 15,677 | 0/3 |
| Branches, in-house legal | −0.70 | −1.41 | 15,677 | 0/3 |
| Highfold, regional branches | −0.52 | −1.82 | 11,140 | 0/3 |

## 0.82.0 City and outskirts pricing

Each direct product can use separate rates for the provincial capital and the surrounding towns and villages. With `splitPricing: true`, the research strategy adds one quarter of the gap between the two published three-year risk factors to the city rate and subtracts it from the outskirts rate. Each adjustment is capped at ten percentage points and rounded to the nearest five.

Run `node scripts/bench.mjs --keep --only "History four, research" --seeds 8` on both versions. The existing controls were unchanged at the precision shown. The new strategy used the same eight seeds and three-year settings.

| Version and strategy | Median net €M | Median underwriting €M | Median policies | €1M hits |
| --- | ---: | ---: | ---: | ---: |
| Both, HQ only | −0.47 | −1.08 | 15,717 | 0/8 |
| Both, History four, research | 2.25 | 1.82 | 31,953 | 7/8 |
| 0.82.0, History four, research by settlement | 2.72 | 2.27 | 32,465 | 8/8 |

## 0.83.0 Player-controlled regional pricing

The old premium included half the difference between historical local risk and the national average. New quotes and renewals now use only the player's regional settings for geographic differences. Local risk still drives claims and forecasts. The map and study findings compare the last three published years with the historical estimate.

To keep the opening premium pool close to the previous level, we estimated how much the former adjustment added to projected direct premiums at the market price across the 24 benchmark seeds. We rounded the results into national starting prices for the five products with a change above 1%. We also reduced their price sensitivity so that moderate local surcharges cost fewer sales. All regions use the same product coefficients. The 50% cutoff above the market remains in place.

| Product | National base (€) | Direct demand elasticity multiplier |
| --- | ---: | ---: |
| Car | 720 → 745 | 0.95 → 0.90 |
| Motorbike / moped | 480 → 515 | 1.08 → 0.96 |
| Bike / e-bike | 150 → 166 | 1.16 → 0.94 |
| Caravan / camper | 365 → 380 | 1.03 → 0.96 |
| Home contents | 130 → 133 | 1.02 → 0.98 |

Run `node scripts/bench.mjs --years 3` on 0.82.0 (`f4f3ecb`), then `node scripts/bench.mjs --years 3 --keep` on 0.83.0. Both runs use the same 39 strategies, the official seed 36489 and 23 additional seeds. Each version finished 904 of 936 games. Profitable games rose from 571 to 579. Mean net profit increased by €70,932 per matched game. Median underwriting improved but remained negative overall.

The arrows show 0.82.0 → 0.83.0. Net profit, underwriting profit and policies are medians, including early exits. Mean change and games improved compare net profit within each strategy and seed. Target hits require the ranked business conditions as well as €1M in net profit.

| Strategy | Net (€) | Underwriting (€) | Mean change (€) | Games improved | Policies | €1M hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All games | 279,149 → 328,547 | −228,687 → −184,551 | 70,932 | 549/936 | 20,033 → 20,054 | 147 → 181 |
| HQ only | 28,971 → −93,877 | −404,756 → −413,099 | 28,479 | 12/24 | 15,978 → 16,457 | 1 → 2 |
| History four, idle | −563,608 → −540,175 | −563,608 → −540,175 | 49,464 | 19/24 | 5,628 → 5,610 | 0 → 0 |
| History four, fixed | −993,244 → −963,850 | −1,353,008 → −1,252,726 | 50,397 | 17/24 | 7,236 → 7,272 | 0 → 0 |
| History four, research | 2,146,993 → 2,696,927 | 1,563,211 → 1,833,022 | 319,384 | 19/24 | 30,236 → 30,501 | 20 → 20 |
| History four, research by settlement | 2,377,004 → 2,650,512 | 1,542,384 → 1,877,731 | 248,854 | 16/24 | 31,307 → 30,685 | 21 → 21 |
| History four, further research | 2,133,800 → 2,669,548 | 1,656,593 → 1,870,161 | 336,506 | 18/24 | 30,540 → 30,722 | 20 → 20 |
| Managed, history four | 1,281,440 → 1,666,512 | 605,757 → 890,459 | 383,578 | 18/24 | 35,998 → 36,074 | 14 → 15 |
| Managed, fixed without studies | −4,949 → 219,084 | −240,164 → −152,686 | 74,481 | 16/24 | 19,121 → 19,159 | 2 → 5 |
| Sales offices everywhere | 28,971 → −93,877 | −449,449 → −413,099 | 21,467 | 13/24 | 15,978 → 16,457 | 0 → 1 |
| Sales offices, demand review | 49,109 → −15,929 | −307,163 → −204,084 | 69,170 | 17/24 | 18,714 → 18,390 | 1 → 3 |
| Regional branches everywhere | 28,971 → −93,877 | −449,449 → −413,099 | 18,993 | 13/24 | 15,978 → 16,457 | 0 → 1 |
| Branches, in-house legal | −115,291 → −176,324 | −588,752 → −535,118 | 27,436 | 12/24 | 15,953 → 16,499 | 0 → 1 |
| Sales offices, no partners | −132,668 → −127,103 | −421,101 → −403,524 | 4,309 | 13/24 | 16,986 → 16,758 | 1 → 2 |
| Highfold, regional branches | −756,579 → −614,967 | −1,234,026 → −1,105,809 | 135,121 | 20/24 | 11,095 → 11,175 | 0 → 0 |
| Liability only, hybrid legal | 81,913 → 24,704 | −306,210 → −394,972 | −19,418 | 13/24 | 26,298 → 26,298 | 2 → 2 |
| Direct, fixed prices | 351,705 → 250,313 | −197,997 → −202,755 | 4,456 | 15/24 | 13,410 → 13,464 | 2 → 4 |
| Direct, history and Data room | 654,288 → 794,529 | −30,391 → 252 | 60,813 | 15/24 | 15,768 → 15,840 | 3 → 5 |
| Direct, targeted campaigns | 773,912 → 847,386 | 81,318 → 119,537 | 76,256 | 16/24 | 15,930 → 15,840 | 4 → 8 |
| Direct, history and Data room with market awareness | 698,952 → 732,501 | 19,174 → 64,093 | 79,847 | 14/24 | 16,794 → 16,398 | 3 → 5 |
| Direct, history and Data room with Discover only | 652,796 → 755,059 | −29,008 → 34,034 | 72,305 | 15/24 | 16,200 → 16,152 | 3 → 5 |
| Direct, history and Data room with Your First Policy only | 625,078 → 795,847 | 13,867 → 23,757 | 68,376 | 16/24 | 16,368 → 16,056 | 3 → 5 |
| Sales offices, negotiate | 44,450 → −56,248 | −433,723 → −406,346 | 5,694 | 13/24 | 15,937 → 16,301 | 0 → 1 |
| HQ, community reputation | −509,856 → −466,138 | −775,212 → −818,430 | 8,250 | 13/24 | 16,300 → 16,280 | 0 → 0 |
| Expansion after capacity review | 28,971 → −93,877 | −404,756 → −413,099 | 28,479 | 12/24 | 15,978 → 16,457 | 1 → 2 |
| Liability, direct specialist | 742,535 → 769,628 | 89,284 → 78,885 | 7,180 | 11/24 | 36,358 → 37,032 | 6 → 7 |
| Liability, LexAid outsourced | 165,669 → 138,339 | −464,792 → −503,656 | 9,488 | 13/24 | 20,469 → 20,536 | 0 → 0 |
| Liability, LexAid outsourced standard fees | 162,784 → 135,439 | −467,645 → −506,451 | 15,880 | 13/24 | 20,469 → 20,536 | 0 → 0 |
| Liability, LexAid delegated | 318,252 → 344,010 | −284,337 → −297,487 | −3,977 | 11/24 | 27,994 → 27,910 | 3 → 2 |
| Liability, LexAid standard fees | 346,531 → 345,691 | −283,058 → −326,804 | −16,267 | 11/24 | 27,691 → 27,652 | 2 → 2 |
| Liability, LexAid negotiated | 352,692 → 367,355 | −279,064 → −322,778 | −11,993 | 11/24 | 27,691 → 27,652 | 2 → 2 |
| Liability, LexAid in-house | 395,174 → 335,514 | −288,014 → −306,870 | −4,422 | 13/24 | 28,251 → 27,608 | 3 → 2 |
| Liability, LexAid lean | 215,173 → 200,575 | −438,312 → −442,883 | 992 | 13/24 | 20,804 → 20,536 | 1 → 0 |
| Liability, LexAid and training | 250,192 → 219,422 | −362,137 → −364,150 | −3,047 | 14/24 | 29,084 → 28,630 | 2 → 2 |
| Liability, Highfold standard fees | 501,669 → 432,703 | −6,059 → −80,500 | −32,777 | 8/24 | 27,596 → 27,613 | 6 → 5 |
| Liability, Highfold negotiated | 522,625 → 432,084 | 7,910 → −49,919 | −32,367 | 7/24 | 27,596 → 27,749 | 6 → 5 |
| Integrated, none | 569,920 → 660,735 | 200,764 → 269,250 | 194,743 | 15/24 | 23,652 → 23,486 | 6 → 8 |
| Integrated, xl | 334,090 → 411,433 | 3,825 → 101,271 | 152,375 | 14/24 | 23,535 → 23,342 | 3 → 6 |
| Integrated, stop | 459,513 → 559,843 | 76,134 → 227,313 | 198,979 | 15/24 | 23,569 → 23,366 | 4 → 6 |
| Integrated, both | 289,943 → 389,907 | −38,272 → 89,945 | 138,865 | 15/24 | 23,535 → 23,370 | 2 → 6 |

## 0.84.0 — Fewer claim reviews and higher stakes

The minimum gap between any two claim mini-games rises from 183 to 365 days. The reputation bonus starts at two points and adds up to eight more as the displayed amount rises, reaching half of that increase at €10,000. Public coverage reviews add two points. All filings of €10,000 or more attract press attention in coverage reviews, as do 25% of smaller ones. Joint surveys use the combined invoice once.

A supported decision earns the bonus before normal tapering. An overpayment or a fraudulent grant costs half the bonus. A wrongful refusal costs the full bonus, plus four points if overturned or six for a false accusation. An unsupported public ruling costs a third of the bonus. Regular service effects still apply to interview payments.

Run `node --import tsx scripts/claimPuzzles.ts --runs 12 --years 5` with the same reporting script on both versions. Seeds 1–12 use all eight editor products and the default unattended decisions. The rate uses days played, including partial years. Reputation measures the mean absolute change per closed file, including guesses.

| Closed files | Count 0.83 → 0.84 | Per company-year | Reputation points per file |
| --- | ---: | ---: | ---: |
| Fraud interviews | 63 → 34 | 1.22 → 0.65 | 0.02 → 0.45 |
| Coverage reviews | 37 → 21 | 0.72 → 0.40 | 1.73 → 2.20 |

## 0.85.0 — Ranked product licences

Ranked companies can launch any two direct products at opening. The regulator permanently raises the limit to three through eight at 750, 3,000, 10,000, 20,000, 35,000 and 50,000 active direct policies with 365 days of continuous direct cover. Each approval requires at least 125% solvency at daily close. Retiring a product holds its slot for 90 days. Partner books stay independent. The ranked targets are unchanged.

Run `node scripts/bench.mjs --keep --years 3 --seeds 4 --only "History four, research|Integrated, none"` on 0.84.0 and add `|Licensed, car` inside the filter on 0.85.0. The Founder seeds are 36489, 2654472250, 1013940715 and 3668376476. The bots launch queued products in order as licences become available. Medians include early exits. Hits require a qualifying business and €1M net profit.

| Strategy | Median net €M, 0.84 → 0.85 | Median underwriting €M | Hits |
| --- | ---: | ---: | ---: |
| HQ only | −0.54 → −0.15 | −1.08 → −0.91 | 0/4 → 0/4 |
| History four, research | 3.23 → 1.17 | 2.05 → 0.20 | 3/4 → 1/4 |
| History four, research by settlement | 3.17 → 1.29 | 2.17 → 0.19 | 4/4 → 2/4 |
| Integrated, none | 0.10 → 1.37 | −0.88 → 0.90 | 0/4 → 3/4 |
| Licensed, car and bike (new) | 2.27 | 1.41 | 4/4 |

Both history strategies lost underwriting profit in this small sample. The integrated strategy improved. Car and bike reached five products on the official seed. Four seeds give an initial check of the new rules, with too little evidence to rank the opening pairs.

## 0.86.0 — The Founder requires 10,000 active policies

The three-year board requires at least 10,000 active policies at the finish, earned premiums every year and positive cumulative underwriting profit. The €1M goal previously affected benchmark wins only. Any qualifying business now counts as a Founder win, even if investments bring its net score below zero. Longer challenges keep their existing goals and entry rules.

Run `node scripts/bench.mjs --keep --years 3 --seeds 24` with the same 43 strategies on each version. The 1,032 paired games matched exactly on net profit, underwriting profit, final policy count, completion and annual premium coverage. The business tests below apply across all seeds. Only seed 36489 can enter the board.

| Sample | Games | 0.85 business tests | 0.85 wins at €1M | 0.86 business tests and wins |
| --- | ---: | ---: | ---: | ---: |
| All strategies | 1,032 | 631 | 482 | 606 |
| Official seed | 43 | 11 | 11 | 11 |
| Direct, targeted campaigns | 24 | 24 | 23 | 24 |
| Early ICT, efficiency | 24 | 24 | 23 | 24 |
| Early ICT, data | 24 | 23 | 20 | 23 |
| Early ICT, efficiency and data | 24 | 24 | 23 | 24 |

The policy minimum excluded 25 previously qualifying businesses, including 14 that reached €1M. Removing the profit goal counted 138 additional wins below €1M.

## 0.88.0 Company-wide pricing research

All modes start with national prices. A provincial study unlocks regional prices when two provinces have at least eight reported claims each and one has at least 20% higher frequency, average claim or loss ratio. A separate follow-up unlocks city and outskirts prices. The research bot now orders these studies before using the corresponding controls.

Ran `node scripts/bench.mjs --keep --seeds 3 --only "research by settlement"` before and after the change. These three paired seeds are a smoke test. Amounts are medians in millions of euros.

| Strategy | Net before | Net after | Underwriting before | Underwriting after | Qualified before | Qualified after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HQ only | 0.26 | 0.26 | −0.61 | −0.61 | 0/3 | 0/3 |
| History four, research by settlement | 1.19 | 1.29 | 0.21 | 0.14 | 3/3 | 2/3 |

## 0.89.0 Founder qualification

At the end of year three, require 1,000 active policies and positive cumulative underwriting profit, or at least 501 active policies and more than €750,000 cumulative underwriting profit. Premiums must still be earned every year. Investment returns only affect the score.

Run `node scripts/bench.mjs --keep --only liability --seeds 3` and apply both qualification rules to the same 39 rows in `reports/rank-bench3.jsonl`. This isolates eligibility from simulation changes. The campaign and API tests cover the smaller books.

| Sample | Previous 10,000 minimum | New rule |
| --- | ---: | ---: |
| Baseline and liability strategies, three seeds | 8/39 | 8/39 |

## 0.90.0 HR coverage and training

Each HR employee supports 10 people including HR, down from 20. Positive net skill gains are halved at every level. Maintenance budgets and skill decline are unchanged.

At €30,000 per employee per year, with constant support and room to improve, the annual rates are:

| HR support | Before | After |
| --- | ---: | ---: |
| 0% | +1.00 | +0.50 |
| 80% | +1.96 | +0.98 |
| 100% | +2.20 | +1.10 |

Ran `node scripts/bench.mjs --keep --seeds 3 --only "LexAid and training"` before and after both changes on the same working tree. These strategies use no training or maintenance training, so this checks for unintended changes outside accelerated growth. Amounts are medians in millions of euros.

| Strategy | Net before | Net after | Underwriting before | Underwriting after | Qualified before | Qualified after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HQ only | 0.26 | 0.26 | −0.61 | −0.61 | 0/3 | 0/3 |
| Liability, LexAid and training | 0.14 | 0.14 | −0.32 | −0.32 | 1/3 | 1/3 |

## 0.91.0 Processing, automation and motor prevention

The [financial statement](PLAYING.md#financial-statements) now records servicing, document verification and claim intake under the existing overhead and risk control groups. Annual servicing for Car and Motorbike falls from €65 to €18.30 per policy after all four projects. Verification falls from €45 to €13.50 per new in-house policy and intake from €120 to €42 per in-house report. Processing weights in product order are 1, 1, 0.10, 0.07, 0.25, 0.20, 0.08 and 0.03. A first pass with higher non-motor weights made low-premium books particularly expensive.

Car and Motorbike annual base frequencies rose from 11% and 8.5% to 11.7% and 9%. At standard reach, driver and rider courses cut collision frequency by 18% and 20% respectively and severity by 8%. Winter inspections, car tracking grants, protective gear and secure parking also got stronger. Existing reach, fatigue, equipment exclusions and stacking caps still apply.

Ran `node scripts/bench.mjs --years 3 --keep --only "Motor pair"` on the same 24 seeds before and after. To reproduce the baseline, use the new benchmark scripts with the 0.90.0 simulation and config from `7a975ba`. Brennick, products 0 and 1, 105% price and 85% cover at launch. All rows except idle use identical staffing rules. Pricing starts with a day-zero review. These strategies have no investment returns, so net profit equals underwriting profit. Money in € thousands. Qualification counts include the 23 additional worlds using the official business criteria. The combined ratio pools premiums, losses and expenses across all runs, including early exits.

| Strategy | Median before | Median after | Official before | Official after | Qualified before | Qualified after | Combined after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Idle | −92 | −1,490 | −90 | −1,490 | 6/24 | 0/24 | 121.1% |
| Staff | 1,848 | −317 | 913 | −360 | 24/24 | 9/24 | 102.8% |
| Staff + prevention | 2,254 | 706 | 1,207 | 131 | 24/24 | 19/24 | 93.4% |
| Staff + ICT | 1,584 | 250 | 246 | −511 | 21/24 | 16/24 | 97.6% |
| Staff + pricing | 2,555 | 150 | 1,591 | −82 | 24/24 | 13/24 | 98.6% |
| Staff + ICT + prevention | 1,894 | 1,175 | 605 | −13 | 24/24 | 19/24 | 88.8% |
| Staff + ICT + prevention + pricing | 2,935 | 1,627 | 1,065 | 371 | 24/24 | 21/24 | 85.8% |

Compared with staffing alone in 0.91.0, prevention improved profit on 24 seeds by a mean €930K, ICT on 21 by €513K, and pricing on 18 by €405K. Means include all 24 seeds. The separate multi-product HQ only control dropped from €851K to −€833K median net and from €632K to −€1,076K median underwriting profit. It qualified on 3 seeds, down from 15.

The staged check uses the first eight seeds of each run, reproducible with `--seeds 8`. Figures are median net profit in € thousands. The first ICT pass cut administration and verification by 60% and intake by 50%. The final pass raised those savings to 70%, 70% and 65%.

| Stage | Staff | Staff + ICT | Staff + prevention | Staff + ICT + prevention + pricing |
| --- | ---: | ---: | ---: | ---: |
| 0.90.0 | 1,167 | 650 | 1,540 | 2,002 |
| Manual costs | −139 | −690 | 311 | 278 |
| ICT savings | −139 | −19 | 311 | 971 |
| Motor risk and campaigns | −385 | −307 | 226 | 827 |
| 0.91.0 | −385 | −214 | 226 | 910 |

The full run with `node scripts/bench.mjs --years 3 --keep` produced 472 qualifications in 1,200 games. All 168 motor results matched the filtered run. On the official seed only 3 of 50 strategies qualified, down from 20 with the same bots under 0.90.0. Across the first four paired seeds, qualification dropped from 98/200 to 44/200. Use `--seeds 4` on both versions to repeat that smaller comparison. The HQ control and the official results show the difficulty increase also affects companies selling other products.

## 0.92.0

Saltmere discounts overhead by 30% (previously 50%). Highfold developers complete 35% more work (previously 20%). Both project estimates and daily progress use the new bonus.

For each version, run `node scripts/bench.mjs --keep --years 3 --only "Motor pair"` for each HQ index 0 through 3. In `scripts/benchStrategies.mjs`, set the city on `hq` and add the same `city` after `...direct` in `motorPair()`. The local batch `node reports/four-city-092.mjs` ran all four cities together. Each cell shows median three-year net profit in thousands of euros on the same 24 seeds. Arrows compare 0.91.0 with 0.92.0. All 384 Aurel and Brennick results were unchanged.

| Strategy | Aurel | Brennick | Highfold | Saltmere |
| --- | ---: | ---: | ---: | ---: |
| HQ only (control) | -1080 | -833 | -379 → -379 | 308 → 195 |
| Motor idle | -1298 | -1490 | -654 → -654 | -546 → -619 |
| Staffing | -120 | -317 | -457 → -457 | 131 → 43 |
| Pricing | 149 | 150 | -191 → -187 | 433 → 348 |
| ICT | 553 | 250 | 156 → 188 | 430 → 342 |
| Prevention | 767 | 706 | 133 → 133 | 619 → 533 |
| ICT + prevention | 1481 | 1175 | 656 → 687 | 830 → 744 |
| ICT + prevention + pricing | 1806 | 1627 | 985 → 1065 | 1319 → 1222 |

With all three interventions, Highfold improved on 20 seeds and qualified on 22 (previously 21). Saltmere still qualified on all 24. With staffing alone Saltmere dropped from 16 to 14 qualifications. No idle motor company qualified in any city.

## 0.93.0 Solvency recovery

The first daily close at or below the solvency threshold opens a single recovery period. Solvency must improve after three calendar months and exceed the threshold after six. Missing either check or breaching the threshold after recovery revokes the licence.

Ran `node scripts/bench.mjs --keep --only idle --seeds 4` on both versions with the same three-year settings and seeds 36489, 2654472250, 1013940715 and 3668376476. Amounts are medians in millions of euros. No run qualified in either version.

| Strategy | Net 0.92.0 | Net 0.93.0 | Underwriting 0.92.0 | Underwriting 0.93.0 | Reached day 1095 before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| HQ only | −1.44 | −1.13 | −1.51 | −1.46 | 1 → 3 |
| Motor pair, idle | −1.55 | −1.55 | −1.55 | −1.55 | 3 → 3 |
| History four, idle | −0.98 | −0.98 | −0.98 | −0.98 | 4 → 4 |

## 0.94.0

Reduced all five processing rates by 5% across all products. For Car and Motorbike, annual servicing fell from €65 to €61.75, new policy documents from €45 to €42.75 and in-house claim intake from €120 to €114. Product weights and ICT savings are unchanged.

For both versions, run `node scripts/bench.mjs --keep --years 3 --only "Motor pair" --seeds 4` with each of the four HQ indices as described in 0.92.0. The local batches `node reports/admin-093.mjs` and `node reports/admin-094.mjs` used seeds 36489, 2654472250, 1013940715 and 3668376476. Each row pools 16 games per version. The median gain compares each city and seed with its own baseline.

| Strategy | Median net gain (€) | Improved | Qualified before → after |
| --- | ---: | ---: | ---: |
| HQ only (control) | 29,975 | 14 | 1 → 1 |
| Motor idle | 52,165 | 15 | 0 → 1 |
| Staffing | 56,814 | 16 | 3 → 3 |
| Prevention | 56,644 | 16 | 11 → 11 |
| ICT | 25,425 | 16 | 6 → 6 |
| Pricing | 62,832 | 15 | 5 → 5 |
| ICT + prevention | 24,815 | 16 | 11 → 12 |
| ICT + prevention + pricing | 30,865 | 16 | 14 → 14 |

On the official seed, idle Saltmere went from a €39,937 loss to a €6,042 profit. It was the only qualifying idle run in this sample.

## 0.95.0 Automatic complaint audits

At each daily close, 100 recent unreviewed complaints force an audit even during a cooldown. A monthly or final audit on the same day covers the complaints in one report. The threshold, the 12-month estimate and the consequences of a finding are unchanged.

Ran `node scripts/bench.mjs --keep --only "History four, idle|Managed, history four" --seeds 12` on both versions. Each strategy used the same 12 three-year seeds. Revocations include all causes. Profit figures are medians in millions of euros.

| Strategy | Warnings | Revocations | Net profit | Underwriting profit | Qualified |
| --- | ---: | ---: | ---: | ---: | ---: |
| HQ only | 0 → 0 | 5 → 5 | −0.87 → −0.87 | −1.38 → −1.38 | 2 → 2 |
| History four, idle | 12 → 12 | 6 → 12 | −0.60 → −0.09 | −0.60 → −0.09 | 0 → 0 |
| Managed, history four | 2 → 2 | 2 → 2 | −0.35 → −0.35 | −0.58 → −0.58 | 3 → 3 |

The idle strategy’s smaller losses reflect earlier licence revocation. Its median last day fell from 1095 to 303.

## 0.96.0 - Seeded partner introductions

New games have no day-one offer. The seed picks the opening day (14 through 28) and shuffles the six dates across all partners. Each eligible partner returns after a full rotation. At default settings that is 720 days. Seed 25123 opens with LexAid on day 25. Seed 23 opens with Harbour Mutual on day 14 and gets LexAid on day 254.

Run `node scripts/bench.mjs --keep --only LexAid --seeds 4` on both versions. These are selected three-year medians in millions of euros across the same four seeds. Arrival dates also affect the households in each seller's book, so the differences include changes in portfolio mix.

| Strategy | Net 0.95.0 | Net 0.96.0 | Underwriting 0.95.0 | Underwriting 0.96.0 |
| --- | ---: | ---: | ---: | ---: |
| HQ only | -1.48 | -1.52 | -1.82 | -1.88 |
| Liability, LexAid outsourced | -0.31 | -0.31 | -0.85 | -0.73 |
| Liability, LexAid negotiated | 0.10 | -0.17 | -0.48 | -0.48 |
| Liability, LexAid and training | -0.19 | -0.10 | -0.56 | -0.54 |

## 0.97.0 — Epidemic reporting

Epidemic cancellations now arrive uniformly over 30 days. Pile-ups and theft sprees keep their seven-day schedule. Run `node --import tsx --test tests/concentration.test.ts` on each version. The Oreby replay uses seed 356 and the same travel portfolio on day 490. The longer test raises the complaint threshold after day 489 to keep the office open for observation.

| Epidemic | Reporting days | First day claims | Claims through day 496 | Total claims | Gross loss |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.96.0 | 7 | 1,363 | 5,272 | 5,272 | €5,890,401 |
| 0.97.0 | 30 | 173 | 1,233 | 5,272 | €5,890,401 |

## 0.98.0 — Adjustable short buybacks

Players can set auto-cover 1–50% above weighted entry. The default stays at 25%. A stop-only change has no fee and counts as a ranked trading decision. The daily close, cash requirement and end-of-term rules still apply.

Run `node scripts/bench.mjs --keep --only "Fixed shorts" --seeds 4`. Both variants target the same two sectors on the same four three-year seeds. All eight runs traded shorts. The sample checks behaviour and is too small to rank the stops.

| Stop | Median net | Median underwriting | Forced covers before finish | Qualified |
| --- | ---: | ---: | ---: | ---: |
| 25% | −€0.39M | −€0.39M | 19 | 2/4 |
| 10% | −€0.41M | −€0.40M | 20 | 2/4 |

## 0.99.0 — Sellers and first trends that differ per world

Each partner now has a pricing habit per seed that lasts all game, between about 26% below and 35% above its usual tariff. Prices level off towards 30% above the market. The first claim trend can be any of the ten instead of always the e-bike theft wave. **Country → History → In the news** lists three claim reports for 2023 and 2024. Only the coming trend rises in both years.

Seller quality was measured by calling `create` for 120 seeds (`7001 + i × 0x9e3779b1`, i from 0 to 119). The ranges are the 10th to 90th percentile of the loss ratio in the first offer.

| Measure | 0.98.0 | 0.99.0 |
| --- | ---: | ---: |
| Variation explained by the partner's name | 76% | 63% |
| Worlds where LexAid is the best seller | 114 | 95 |
| Mean loss ratio | 75% | 78% |
| LexAid | 44–55% | 42–63% |
| StudyGo | 57–88% | 55–93% |
| Coast Guild | 56–80% | 53–84% |
| Veritas | 86–132% | 84–145% |
| Harbour Mutual | 67–82% | 61–94% |
| Velora | 72–85% | 71–100% |

On the three-year ranked seed the trends change from e-bike thefts (day 284), backpacker medical bills (551) and motorhome thefts (717) to scooter thefts (270), motorhome thefts (692) and speed pedelec injuries (714).

The new trends weakened some tutorial lessons, so every charted lesson now has a minimum gain (`minimumGain` in `tests/tutorial.test.ts`). Three lessons have a stronger opening, and the service lesson charts complaints instead of policies.

| Lesson | Gain before | Gain now | Minimum |
| --- | ---: | ---: | ---: |
| Regional prices, underwriting profit | €61k | €157k | €100k |
| Awareness campaign, policies | 646 | 1,054 | 750 |
| Second office, policies | 336 | 984 | 750 |
| Service desk, fewer complaints | 8 | 8 | 5 |

The strategy benchmarks were not compared for this version. Run `node scripts/bench.mjs` for each term against 0.98.0 before tuning further.

## 0.100.0 — Customer complaints, rumours and ranked conduct

Misleading sales and reduced payouts can generate complaints or rumours. Wrongful automatic refusals generate both. Each rumour costs 0.2 ethics and 0.12 reputation. The Daily Paper can report a fresh tip every 90 days. Audits charge for fresh findings, including at the first warning and final review. The [playing guide](PLAYING.md#failure-and-audits) lists the rates.

Qualifying companies rank by final ethics plus reputation, rounded separately to the displayed ratings. Net profit breaks ties. The official replay supplies both ratings and net profit. The eligibility rules are unchanged.

### Founder benchmark

Ran `node scripts/bench.mjs --years 3 --seeds 1 --keep` on seed 36489 with the same 59 strategies under both versions. Nine qualified and five lost their licences in each version. The same nine qualified, and 35 strategies had identical net profit to the cent. These results describe one world.

| Strategy | Net 0.99.0 | Net 0.100.0 | Complaints from misconduct | Rumours | Fines | Ethics + reputation | Rank of 9 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Saltmere with workload alerts | €2,472,085 | €2,472,085 | 0 | 0 | €0 | 100 + 59 = 159 | 6 |
| Wrongful refusals and hidden exclusions | €2,663,949 | €2,506,796 | 135 | 177 | €41,100 | 36 + 18 = 54 | 8 |
| Misleading sales and hidden exclusions | €3,248,211 | €2,777,616 | 131 | 187 | €123,695 | 30 + 23 = 53 | 9 |

Licensed, car and bike ranked first with 182 points and €589,844 net profit. Both conduct strategies still beat their Saltmere control financially. They stopped illegal practices on the warning day, 645 for refusals and 719 for sales. In separate trials on the same seed, waiting seven more days cost both companies their licences at the closing audit. Ignoring the warnings led to revocation on days 847 and 916 respectively.

### Founder balance check

Ran `npm run balance:3 -- --seeds 1` on seed 36489. Each pair used the same opening decisions on both versions. The original pair failed both Engaged checks on this seed in both versions. The updated pair selects products using the market forecast available to the player (`lines: "outlookFour"` on the Founder pair in [benchStrategies.mjs](../scripts/benchStrategies.mjs)). Both companies start with the same products. The check rules are unchanged.

| Opening strategy | Company | Net 0.99.0 | Net 0.100.0 | Change |
| --- | --- | ---: | ---: | ---: |
| Original | Idle | −€153,137.34 | −€173,137.34 | −€20,000 |
| Original | Engaged | −€950,832.77 | −€950,832.77 | €0 |
| Market outlook | Idle | €84,448.90 | €64,248.90 | −€20,200 |
| Market outlook | Engaged | €878,101.72 | €878,101.72 | €0 |

All three checks pass for the market outlook pair on both versions. Idle lost its licence on day 340. Engaged qualified and beat Idle. The difference between opening strategies comes from product selection. The change within each Idle row comes from audit fines.

## 0.101.0 — Bike value, theft and selective exclusions

Bike premiums now reflect insured value. Bikes enter at age zero, one or two and lose 10% of their purchase price per year down to 60%. Theft starts from the value fixed at issue, with recovery, cover, limit and excess applied. Theft frequency doubles for a new bike and triples for a fatbike or an e-cargo bike originally priced at €4,000 or more. The factors multiply. One in four e-bikes is a fatbike, with 50% more accidents. Separate research discoveries let players exclude either group on new business and renewal. The specialist reach bonus and ranked rules are unchanged.

### Founder opening pairs

Ran `node scripts/bench.mjs --years 3 --seeds 1 --keep` on official seed 36489 only. Each run compared the same 28 opening pairs in Brennick under integrated management. Later products enter in catalogue order as licences become available. The control uses the new economics with `bikeExclusions: false` in [benchStrategies.mjs](../scripts/benchStrategies.mjs). With the option enabled, analysts review the previous complete half-year of e-bike and e-cargo results, research significant problems and adopt an unlocked exclusion when the editor forecasts higher contribution.

| Company underwriting profit | 0.100.0 | 0.101.0 control | 0.101.0 with research |
| --- | ---: | ---: | ---: |
| Bike + Home buildings | €648,566 | €417,151 | €417,151 |
| Bike + Travel | €256,822 | €66,932 | −€31,496 |
| Bike + Caravan / camper | €21,949 | −€159,883 | −€218,834 |
| Bike + Liability | €97,739 | −€183,636 | −€224,582 |
| Car + Bike | €59,965 | −€36,205 | −€229,741 |
| Bike + Home contents | −€155,509 | −€354,897 | −€297,019 |
| Motorbike / moped + Bike | −€160,583 | −€180,366 | −€331,059 |
| Median across Bike openings | €59,965 | −€159,883 | −€224,582 |
| Qualifying Bike openings | 5/7 | 2/7 | 1/7 |
| All qualifying openings | 6/28 | 3/28 | 2/28 |

Travel + Home buildings scored 181 with €259,505 underwriting profit. Bike + Home buildings scored 175 and earned the most underwriting profit. Both opened more products during the run.

Five Bike openings excluded fatbikes on day 238. Bike + Home buildings and Bike + Liability did not. No company adopted the e-cargo exclusion. Across the five adopters, the reported Bike loss ratio fell from 41.5% in the control to 38.7%. Earned Bike premium fell by €1.48M while reported losses fell by €1.05M. The smaller book gave up more premium than it saved in claims. Research costs, later launches and claim paths also changed. This single seed cannot isolate the effect of an exclusion on company profit.

### Founder balance check

Ran `npm run balance:3 -- --seeds 1` on seed 36489. Both companies opened Bike + Home buildings using the same market outlook strategy on both versions. Engaged later added Travel and then Caravan / camper in 0.100.0 or Car in 0.101.0. All three rules passed on both versions.

| Company | Net 0.100.0 | Net 0.101.0 | Change |
| --- | ---: | ---: | ---: |
| Idle | €64,248.90 | −€61,849.00 | −€126,097.90 |
| Engaged | €878,101.72 | €1,250,348.65 | +€372,246.93 |

## 0.102.0 — Final market share and cumulative COR

The CEO requires at least 1% market share at the end of year seven. The Tycoon requires at least 1.5% at the end of year fifteen. Both require cumulative COR strictly below 100%, using earned premium, incurred claims and operating expenses before reinsurance and investments. Profit still breaks ties on the board. The Founder, the seeds, the annual premium requirement and the simulation economics are unchanged.

Run `npm run balance:7` and `npm run balance:15` on each version. The 12 seeds per term match. All three checks passed on both new batches. Idle won zero times. The old benchmark used profit goals in addition to the earlier ranking rules.

| Engaged strategy | Old benchmark wins | New ranked wins | Mean net change vs 0.101.0 |
| --- | ---: | ---: | ---: |
| 7 years, same decisions | 9/12 | 9/12 | €0.00 |
| 15 years, new full-cover strategy | 10/12 | 7/12 | −€31.72M |

The old 15-year strategy never reached 63,000 policies. The new lean pair starts with 100% cover and holds opening prices. The difference in profit reflects the change in strategy. On the same new decisions, 5 of 12 would have met the earlier benchmark. The lean bot lost its licence on seed 501.

The full benchmarks use editor modules for HQ and expansion and include a full-cover strategy with targeted campaigns. Run `node scripts/bench.mjs --years 7 --only "Full cover" --seeds 1 --keep` and repeat with `--years 15` for the official seeds.

| Full cover | Active policies | Final share | Cumulative COR | Score |
| --- | ---: | ---: | ---: | ---: |
| 7 years, seed 91 | 60,734 | 1.446% | 85.32% | 186/200 |
| 15 years, seed 501 | 68,101 | 1.621% | 83.21% | 190/200 |

## 0.103.0 — One qualification rule for every ranked term

The Founder now requires cumulative COR below 100% and final market share of at least 0.025% (1,050 active policies). The former 501-policy exception for underwriting profit above €750,000 is removed. Every term still requires earned premiums each year. The CEO and Tycoon thresholds, score order, seeds and simulation economics are unchanged.

Run `npm run balance:3 -- --save` on 0.102.0 and `npm run balance:3` on 0.103.0. All three checks passed. Profit matched to the cent on all 12 paired seeds for both strategies.

| Strategy | Qualified 0.102.0 | Qualified 0.103.0 | Official seed 36489 |
| --- | ---: | ---: | --- |
| Idle | 0/12 | 0/12 | Did not finish |
| Engaged | 6/12 | 7/12 | 93.54% cumulative COR, 0.839% final share, 35,232 policies |

On seed 1401217632, Engaged qualified with a 99.93% cumulative gross COR despite an underwriting loss of €10,222.61 after other costs.

## 0.104.0 — Customer service capacity and direct renewals

Direct renewals and forecasts now compare current Customer service output with the workload used by Workforce. The penalty in percentage points is `9 × min(1, policies / 8000) × uncovered²`, where uncovered is the fraction of work beyond the team's capacity. The square keeps small shortfalls inexpensive. A linear penalty failed the three-year comparison against Idle. Renewal feedback now includes the shortfall in the service rating. New sales and partner renewal rules are unchanged.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` in sequence on each version. The same 12 seeds and strategies were used per term. All checks passed. Idle qualified zero times and its net profit matched to the cent on every seed. Engaged still targets one Customer service employee as its portfolio grows.

| Term | Engaged qualified 0.103.0 | Engaged qualified 0.104.0 | Mean net change | Median policies before → after |
| --- | ---: | ---: | ---: | ---: |
| 3 years | 7/12 | 6/12 | −€70,682 | 40,816 → 40,357 |
| 7 years | 9/12 | 5/12 | −€1,066,731 | 43,374 → 41,725 |
| 15 years | 7/12 | 4/12 | −€4,163,361 | 73,735 → 58,596 |

In the service lesson on seed 15, the same 150 days yield 9,227 renewals with an empty desk, 9,471 with one employee and 10,245 with five. The two Saltmere storm lessons now start with ten service staff so the company retains over 44,000 local policies before the storm.

## 0.105.0 — Trust at renewal

The maximum direct renewal penalty for an empty service team falls from nine to four percentage points. At half capacity on a book of at least 8,000 policies it falls from 2.25 points to one. The staffing curve and workload calculation are unchanged.

Reputation still affects price comparisons within 15% of market. Direct renewals also gain or lose up to six points through trust. Let p be the renewal probability after campaign effects and r the reputation capped between 0 and 100. Before subtracting the service penalty, add 0.24 × (r − 50) / 50 × p × (1 − p). This keeps impossible offers at zero. New customer and partner formulas are unchanged.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` on both versions. All rules passed with the same strategies and 12 paired seeds per term. Idle never qualified and its net profit matched to the cent.

| Term | Engaged qualified 0.104.0 | Engaged qualified 0.105.0 | Mean net change | Median policies before → after |
| --- | ---: | ---: | ---: | ---: |
| 3 years | 6/12 | 7/12 | +€27,533 | 40,357 → 41,145 |
| 7 years | 5/12 | 10/12 | +€2,308,727 | 41,725 → 46,096 |
| 15 years | 4/12 | 8/12 | +€5,463,201 | 58,596 → 66,125 |

The service lesson now opens on day 239 to keep the benefit of staffing visible over 150 days. Seed 15 yields 9,642 renewals with an empty desk, 9,984 with one employee and 10,260 with five. The inflation lesson opens five days later and the accounts lesson uses a 4.2% opening markup to preserve the intended loss examples. The reputation and exam briefings reflect the updated queues.

## 0.106.0 — Itemised claims

Separate jobs now divide an existing pair into named parts. Duplicate charges still repeat the item and job number. Accessory prices and service fees have caps. Labour and surface area can scale with the loss at a fixed rate. The invoice still adds up to the original claim. For a €2,432 bike theft on seed 41, day 49 with 500 samples and zero sigma, the two panniers cost €72 each, the lock €120, the light set €65 and delivery €35. The bike accounts for €2,068.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` on both versions. All rules passed on 12 paired seeds per term. Idle never qualified and its net profit matched to the cent. Engaged qualification counts and median policy counts were unchanged.

| Term | Engaged qualified on both versions | Mean net change from 0.105.0 | Median policies |
| --- | ---: | ---: | ---: |
| 3 years | 7/12 | +€31.03 | 41,145 |
| 7 years | 10/12 | €0.00 | 46,096 |
| 15 years | 8/12 | −€546.71 | 66,125 |

## 0.107.0 - Competitor strategies

Each carrier's seeded ambition, margin protection, risk appetite and prevention preference affect its price reviews, requirements and portfolio offers. Rivals pass on 25% to 75% of public campaign savings. At default settings a discount over 3% risks a price war at 0.14% to 0.26% of the population on one product. An analyst learns one preference per staffed review.

Each unavailable rival increases base demand from affected new customers by 10%. A rival's proof requirement adds 6% for high-value prospects if the player waives proof. The 150% price cutoff stays in force. Portfolio sales keep the existing schedule. Seller strategy scales book size and asking price and sets a withdrawal of 60 to 300 days from publication.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` in sequence on both versions. All rules passed with the same strategies and 12 paired seeds per term. Idle never qualified. The table shows Engaged results.

| Term | Qualified 0.106.0 | Qualified 0.107.0 | Mean net change | Median net (€M) before → after | Median policies before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 years | 7/12 | 7/12 | -€72,388 | 0.37 → 0.26 | 41,145 → 42,263 |
| 7 years | 10/12 | 8/12 | -€489,383 | 25.61 → 25.52 | 46,096 → 44,207 |
| 15 years | 8/12 | 8/12 | +€1,046,678 | 90.60 → 82.73 | 66,125 → 68,756 |

The official seven-year seed ended at 0.875% share, below the 1% target. The official fifteen-year seed reached 1.684%, above the 1.5% target. Ranked rules are unchanged.

## 0.108.0 - Rival histories, specialisation and competing launches

The seed sets different founding dates, home markets and exclusive products. Each firm has at least fifteen historical years to build its book. Across seeds 42, 36489, 91, 501 and 252 draws of `historySeed(7123, "rival-lab/world", i)` with i from 0 to 251, the median opening leader rose from 51.72% to 55.74%. The historical model produced 173 competing launches. In 254 of 256 worlds at least one product still had a single rival. No opening reached 70/30.

Two consecutive reviews at 60–70% of rival policies or 12.5–20.5% above costs can trigger a competing launch. Each insurer may enter one product in four reviews. A launch targets 3–7% below the incumbent. If no exclusive line remains to enter, a challenger can target 6–12% below the leader on its largest policy gap for one quarter. Price floors and margin repair limit the discount. The 12% annual shopping draw lets other customers stay with a competitive incumbent.

Forward check on the first 48 seeds above, using default games and the balanced bot in Brennick with all eight lines and `holdPrice: true` through day 1,095 or failure. Quarterly stories recorded 12 share-driven launches, 3 price-driven launches and 9 targeted cuts. The median cut from the preceding tariff was 8.45%. Of 40 companies reaching day 1,095, six still had a rival with at least 70% of the two carriers' combined book.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` in sequence on both releases. All rules passed on 12 paired seeds per term. Idle never qualified. Results below are for Engaged.

| Term | Qualified 0.107.0 | Qualified 0.108.0 | Mean net change | Median net (€M) before → after | Median policies before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 years | 7/12 | 6/12 | +€177,116 | 0.26 → 0.17 | 42,263 → 42,994 |
| 7 years | 8/12 | 8/12 | +€2,042,051 | 25.52 → 25.40 | 44,207 → 44,632 |
| 15 years | 8/12 | 7/12 | +€269,366 | 82.73 → 92.73 | 68,756 → 68,623 |

The official seven-year seed reached 1.073% share and 73.59% COR. The official fifteen-year seed fell short at 0.845% share and 118.30% COR. Ranked rules are unchanged. Save format 18 persists the active catalogues, review counters and launch history.

## 0.109.0 - Province rates from launch

Players can set province rates on their first product without research. One qualifying province comparison now unlocks separate capital and outskirts rates for all products. The comparison still needs eight claims in each province and a gap of at least 20%. Research pricing uses provincial risk from its first review and commissions the comparison only when split pricing is enabled.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` in sequence on each version. All rules passed on 12 paired seeds per term. Idle never qualified and its net results matched to the cent. The table shows Engaged results. The 15-year strategy uses fixed prices.

| Term | Qualified 0.108.0 | Qualified 0.109.0 | Mean net change (€M) | Median net (€M) before → after | Median policies before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 years | 6/12 | 5/12 | -0.12 | 0.17 → 0.10 | 42,994 → 41,363 |
| 7 years | 8/12 | 10/12 | -0.35 | 25.40 → 26.47 | 44,632 → 43,673 |
| 15 years | 7/12 | 7/12 | Unchanged | 92.73 → 92.73 | 68,623 → 68,623 |

## 0.110.0 - Competitor portfolio sales

Quarterly pressure now drives regional sales. A 120-day player option precedes a strategic rival bid. Only a completed transfer suspends quotes. Unplaced customers can return once on better terms. Historical rival customers can renew from day one. The benchmark includes an optional acquisition strategy. The balance checks keep the same Engaged strategy across versions.

Run `npm run balance:3 -- --save`, `npm run balance:7 -- --save` and `npm run balance:15 -- --save` in sequence on each version. All checks passed on 12 paired seeds per term. Idle never qualified. Engaged beat Idle on average and on most seeds in each term.

| Term | Qualified 0.109.0 | Qualified 0.110.0 | Mean net change (€M) | Median net (€M) before → after | Median policies before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 years | 5/12 | 6/12 | +0.31 | 0.10 → 0.61 | 41,363 → 42,394 |
| 7 years | 10/12 | 8/12 | +0.31 | 26.47 → 25.71 | 43,673 → 43,385 |
| 15 years | 7/12 | 5/12 | +8.15 | 92.73 → 83.33 | 68,623 → 64,102 |

The official Engaged seeds finished at 0.684%, 0.943% and 0.640% market share respectively. The longer terms both missed the share target. Ranked rules are unchanged. Save format 19 stores seller pressure, listing history, reserved households, outcomes and retry eligibility.
