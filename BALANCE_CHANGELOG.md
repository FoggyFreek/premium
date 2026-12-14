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
