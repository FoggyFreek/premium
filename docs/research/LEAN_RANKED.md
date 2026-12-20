# Two-product ranked playbook

Tested on local balance 0.21.0 with ranked seeds 36489, 91 and 501. Across six screening batches I ran 1,266 games, including failures and repeat configurations. All 28 pairs entered the initial screen at 105% of standard with a 20% surcharge. Later rounds focused on promising pairs, payroll, price, cover and investment choices. These are the best scores found with provincial pricing in that search. The investment baskets were selected on the same fixed worlds used for scoring. Results can change with different play or balance updates.

## Opening settings

Buy the €300,000 Highfold office. Set the annual base and cover below, leaving deductibles at standard. Use 100% in the two preferred provinces and the last column in both others. Keep the tariffs fixed. The game still applies individual discounts and risk factors.

| Years | Product | Base | Cover | Preferred provinces | Others |
|---|---|---:|---:|---|---:|
| 5 | Car | €683 | 90% | Saltmere, Highfold | 105% |
| 5 | Home contents | €152 | 90% | Saltmere, Brennick | 105% |
| 10 | Home buildings | €285 | 90% | Aurel, Brennick | 105% |
| 10 | Liability | €60 | 90% | Saltmere, Highfold | 105% |
| 20 | Home buildings | €314 | 100% | Aurel, Saltmere | 110% |
| 20 | Liability | €60 | 100% | Highfold, Saltmere | 110% |

The province ranking uses an opening risk estimate for each product. It averages base claim frequency weighted by local historical peril rates, local severity and each peril’s share of losses among potential buyers. It does not predict future shocks. Even with these surcharges the preferred provinces accounted for only 53%, 46% and 52% of closing policies respectively, up from 41%, 44% and 41% with flat prices.

## Operating routine

- Hire one each in Claims, Customer service and Product & ICT. Add one Actuarial / data employee for 5 and 20 years. Check every 14 days from opening and replace departures. Leave other teams empty.
- With an analyst, use the existing research routine every 14 days. Start the introductory study when available, follow alerts and leads, and apply the first new non-exclusion measure found. The 5-year winner unlocked proof of purchase on contents. The 20-year winner used proof of purchase and a 14-day waiting period on both lines.
- Choose the first response on every event card. No paid campaigns, development roadmap or reinsurance.
- At opening and every 90 days target 40% of capital in bonds, then 35% split equally across Fossil, Defence and Tech for 5 and 10 years, or Defence, Tech and Health for 20 years. Place orders in that order on the same day. The engine enforces limits. The remainder stays in cash.

## Results in millions of euros

| Years | Staff | Costs | Underwriting | Investment | Ranked profit | Flat profit | Targeted cash-only | Flat cash-only |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 4 | 3.220 | 1.226 | 3.453 | 4.679 | 4.546 | 1.093 | 0.823 |
| 10 | 3 | 5.122 | 3.576 | 5.906 | 9.482 | 9.377 | 3.897 | 4.036 |
| 20 | 4 | 12.804 | 4.066 | 10.061 | 14.127 | 11.742 | 4.570 | 1.985 |

Costs include trading fees. The office purchase reduces opening cash outside the score. Flat controls remove provincial surcharges only. Cash-only controls rerun the game without trading, which can also change the underwriting outcome. All 20 finalists and controls ranked and reproduced on a second run.

**Three-person alternatives.** For five years, use Home contents at €152 in Saltmere and Brennick and Liability at €60 in Highfold and Brennick. Use 100% cover, charge 105% elsewhere and invest in Green, Fossil and Tech alongside bonds. This cut costs to €2.386M and scored €4.263M. For twenty years, dropping the analyst and associated research cut costs to €10.652M and scored €12.395M, below the €14M target.

## Reproduction

Run `node --import tsx scripts/lean.mjs` from the repository root. It reads `scripts/leanFinalists.json` and writes `reports/leanFinalists.jsonl`. Each row includes the official eligibility check. The settings order lists province indices from lowest to highest estimated risk and each book array reports closing counts in that order. Province indices 0 through 3 are Aurel, Brennick, Highfold and Saltmere. The script runs offline and submits no scores.
