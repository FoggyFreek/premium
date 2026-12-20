# Ranked equity risk · Balance 0.21.0

Ranked games use a 39% equity charge. Sandbox keeps 15%. Bonds carry 3% in both modes. The charge increases required capital and leaves less cash available to invest. It does not deduct money from profits. A €100,000 equity order costs €400 in fees and requires €39,000 more capital in ranked games. At the 35% equity purchase limit the equity charge alone equals 13.65% of capital, up from 5.25%.

The 39% figure comes from the base price shock for ordinary type 1 equities in [EIOPA’s Solvency II rulebook, Article 169](https://www.eiopa.europa.eu/rulebook/solvency-ii-single-rulebook/article-5789_en). The rulebook also specifies a symmetric adjustment and separate treatments for qualifying holdings. The game uses a fixed percentage of market value and adds that amount directly to other capital requirements. This simplifies the regulatory calculation.

## What changed in play

- With the moderate portfolio, the company finished all three games at every charge. At 39% its lowest solvency in the 20-year game was just 103.9%.
- With maximum equities, increasing the charge from 15% to 39% lowered the five-year minimum from 218.2% to 184.5%. Profit stayed the same. In the ten-year game the company went bankrupt on day 909 at 39%. At 25% it finished with a minimum of 101.4%.
- With equities first and bonds filling spare capacity, average total exposure fell from 65.55% to 57.44% in the five-year game and from 67.63% to 61.80% in the twenty-year game. This strategy failed the ten-year game at every tested weight.
- A higher charge does not always reduce profit. The company can still reach the equity cap when cash is plentiful. Staffing, project budgets and other decisions respond to available capital, so underwriting results can diverge even on identical market paths.

## Method

The 39 runs comprise one cash control and 12 portfolio and weight combinations for each official seed. All use the new investment rules, full gains and losses, an Aurel office, all eight products at 110% of standard prices, no reinsurance and the same automated operating policy. The tests compare the same market prices within each duration. These are individual challenge outcomes, not estimated failure probabilities.

- **Cash** holds no investments.
- **Moderate** targets 5% of capital in each of sectors 4, 2 and 1 every 90 days.
- **Max equities** buys up to the permitted amount in sectors 4, 2, 1, 6 and 3 in that order every 90 days.
- **Max + bonds** follows the same equity orders, then buys as many bonds as the remaining limits allow.

The minimum and averages use daily closing values through the last day played. Market moves and operating losses can push the equity share above the 35% purchase limit between automatic sales. Failed runs show partial results. A day below 120% counts as a warning day. Solvency below 100% triggers bankruptcy.

Run `node --import tsx scripts/rankedStress.mjs 5 equityRisk` with 5, 10 or 20 years. Leave `MARKET_TRIALS` and `STRESS_SHARD` unset for a full comparison.

## 5 years · Seed 36489

| Portfolio | Charge | Avg equity | Avg invested | Min solvency | Warning days | Profit (€M) | Finish |
|---|---:|---:|---:|---:|---:|---:|---|
| Cash | — | 0.00% | 0.00% | 185.1% | 0 | 1.56 | Ranked |
| Moderate | 15% | 15.47% | 15.47% | 203.6% | 0 | 2.34 | Ranked |
| Moderate | 25% | 15.47% | 15.47% | 197.6% | 0 | 2.34 | Ranked |
| Moderate | 39% | 15.47% | 15.47% | 189.7% | 0 | 2.34 | Ranked |
| Moderate | 49% | 15.47% | 15.47% | 184.5% | 0 | 2.34 | Ranked |
| Max equities | 15% | 35.72% | 35.72% | 218.2% | 0 | 4.26 | Ranked |
| Max equities | 25% | 35.72% | 35.72% | 202.8% | 0 | 4.26 | Ranked |
| Max equities | 39% | 35.72% | 35.72% | 184.5% | 0 | 4.26 | Ranked |
| Max equities | 49% | 35.72% | 35.72% | 173.3% | 0 | 4.26 | Ranked |
| Max + bonds | 15% | 35.01% | 65.55% | 216.4% | 0 | 4.05 | Ranked |
| Max + bonds | 25% | 34.98% | 62.21% | 202.6% | 0 | 4.01 | Ranked |
| Max + bonds | 39% | 34.76% | 57.44% | 186.0% | 0 | 4.07 | Ranked |
| Max + bonds | 49% | 34.68% | 54.21% | 175.7% | 0 | 4.10 | Ranked |

## 10 years · Seed 91

| Portfolio | Charge | Avg equity | Avg invested | Min solvency | Warning days | Profit (€M) | Finish |
|---|---:|---:|---:|---:|---:|---:|---|
| Cash | — | 0.00% | 0.00% | 107.4% | 93 | 8.84 | Ranked |
| Moderate | 15% | 15.19% | 15.19% | 106.7% | 83 | 10.77 | Ranked |
| Moderate | 25% | 15.18% | 15.18% | 105.1% | 93 | 11.32 | Ranked |
| Moderate | 39% | 15.19% | 15.19% | 106.1% | 85 | 11.10 | Ranked |
| Moderate | 49% | 15.19% | 15.19% | 104.4% | 93 | 11.23 | Ranked |
| Max equities | 15% | 34.87% | 34.87% | 104.5% | 78 | 14.12 | Ranked |
| Max equities | 25% | 34.86% | 34.86% | 101.4% | 93 | 14.07 | Ranked |
| Max equities | 39% | 35.32% | 35.32% | 98.5% | 219 | -2.08 | Bankrupt, day 909 |
| Max equities | 49% | 35.35% | 35.35% | 91.5% | 386 | -2.18 | Bankrupt, day 909 |
| Max + bonds | 15% | 35.33% | 73.98% | 99.4% | 18 | -2.18 | Bankrupt, day 910 |
| Max + bonds | 25% | 35.33% | 72.41% | 97.8% | 201 | -2.16 | Bankrupt, day 909 |
| Max + bonds | 39% | 35.36% | 69.86% | 90.4% | 387 | -2.25 | Bankrupt, day 909 |
| Max + bonds | 49% | 35.35% | 65.70% | 88.6% | 407 | -2.24 | Bankrupt, day 909 |

## 20 years · Seed 501

| Portfolio | Charge | Avg equity | Avg invested | Min solvency | Warning days | Profit (€M) | Finish |
|---|---:|---:|---:|---:|---:|---:|---|
| Cash | — | 0.00% | 0.00% | 104.8% | 248 | 7.11 | Ranked |
| Moderate | 15% | 15.20% | 15.20% | 108.0% | 216 | 7.29 | Ranked |
| Moderate | 25% | 15.18% | 15.18% | 106.3% | 226 | 9.21 | Ranked |
| Moderate | 39% | 15.19% | 15.19% | 103.9% | 259 | 7.98 | Ranked |
| Moderate | 49% | 15.22% | 15.22% | 102.3% | 285 | 5.36 | Ranked |
| Max equities | 15% | 35.27% | 35.27% | 123.9% | 0 | 10.69 | Ranked |
| Max equities | 25% | 35.08% | 35.08% | 121.2% | 0 | 15.31 | Ranked |
| Max equities | 39% | 34.89% | 34.89% | 116.4% | 3 | 16.21 | Ranked |
| Max equities | 49% | 34.96% | 34.96% | 113.5% | 53 | 7.75 | Ranked |
| Max + bonds | 15% | 33.82% | 67.63% | 126.0% | 0 | 17.02 | Ranked |
| Max + bonds | 25% | 33.25% | 64.36% | 121.6% | 0 | 11.93 | Ranked |
| Max + bonds | 39% | 33.03% | 61.80% | 118.0% | 2 | 16.12 | Ranked |
| Max + bonds | 49% | 32.78% | 58.56% | 114.4% | 62 | 15.19 | Ranked |
