# HR and workforce trials · Balance 0.22.0

All 268 fresh games ran against the ranked worlds for 5, 10 and 20 years. Each duration has a single seed. These are comparisons of specific game strategies, not independent samples of future campaigns. Only positive underwriting profit and a completed eligible run count for ranking.

## Rules

Each HR employee supports 20 staff including HR. Support equals the covered fraction of the workforce times HR skill divided by five times HR attendance. At full support, non-HR recruits get one extra starting skill point, staff gain 0.2 skill per year from coaching, paid training is 50% more effective, overload adds sick leave half as fast and recovery is 50% faster. Skill caps at five. New hires start at 75% output and ramp to full capacity in 60 days without HR or 15 at full support. Daily progress is retained. The existing turnover reduction reaches 50% at full support. HR turnover uses a separate random draw.

## Lean insurer

The [two-product setups](LEAN_RANKED.md) use the original provincial factors, investments and 14-day recruitment cycle. HR is hired first. Results include all payroll, recruitment, trading costs and investment gains. Sick leave is the employee-day weighted average. Exits include HR staff.

| Years | HR | Exits | Sick leave | Mean skill | Payroll | Underwriting | Score |
|---|---:|---:|---:|---:|---:|---:|---:|
| 5 | 0 | 2 | 9.0% | 3.05 | €1.26M | €1.22M | €4.67M |
| 5 | 1 | 1 | 4.4% | 3.41 | €1.54M | €0.32M | €3.60M |
| 10 | 0 | 6 | 17.5% | 3.27 | €1.81M | €3.58M | €9.48M |
| 10 | 1 | 4 | 12.4% | 3.62 | €2.36M | €2.84M | €8.64M |
| 20 | 0 | 12 | 18.4% | 3.05 | €5.05M | €4.10M | €14.17M |
| 20 | 1 | 7 | 11.5% | 4.11 | €6.15M | €3.11M | €12.65M |

Immediate replacement also favored zero HR for all three main strategies. The two alternative three-person invested strategies likewise scored higher without HR at both replacement intervals. Score differences include changes in operations and investments as well as salaries.

## Large insurer

Open all eight products at full cover with uniform tariffs. Start with one in each of underwriting, claims, fraud, actuarial, service and compliance plus two developers, zero consultants and the tested HR count. Review staffing and studies every 14 days. Grow departments with policies, size claims to exposure and queue, and use the standard fraud-first research roadmap. Use the same investment baskets as the lean winners for each duration. No paid training in either strategy.

The table holds Saltmere HQ and pricing fixed within each row. Scores in millions of euros include investments. A dash means the company went bankrupt. Unranked means it reached the end without positive underwriting profit.

| Years | Standard price | 0 HR | 1 HR | 2 HR | 3 HR |
|---|---:|---:|---:|---:|---:|
| 5 | 105% | Unranked | 2.57 | 2.71 | 2.38 |
| 10 | 105% | 9.18 | — | — | — |
| 20 | 104% | 11.11 | 26.06 | 17.69 | — |
| 20 | 105% | 17.39 | 14.42 | 17.79 | 20.86 |
| 20 | 106% | 17.30 | 25.84 | 18.72 | 23.23 |
| 20 | 108% | — | 20.57 | 16.96 | 16.52 |
| 20 | 110% | 8.20 | 10.83 | 7.62 | 7.43 |

At 104% over 20 years the best run peaked at 26 people, averaged 19.6 staff and earned €14.28M before investments. With zero HR, the same opening averaged 19.6 staff, peaked at 29 and earned €4.93M before investments. One HR reduced exits from 35 to 17 and sick leave from 13.3% to 5.5%.

Best eligible scores across locations and tariffs, allowing each HR count to choose a different setup:

| Years | 0 HR | 1 HR | 2 HR | 3 HR |
|---|---:|---:|---:|---:|
| 5 | €3.28M | €2.77M | €2.71M | €2.38M |
| 10 | €9.68M | €5.44M | €4.59M | €2.91M |
| 20 | €20.06M | €26.06M | €18.72M | €23.23M |

A second large strategy grew from 8 to 24 non-HR staff over four years regardless of sales. Of 96 runs, 30 completed and none qualified. Avoid expanding on a fixed timetable. For the demand-driven strategy, only 7 of 11 twenty-year setups qualified without HR and 6 of 11 with one HR. The top score does not guarantee better survival.

## Reproduce

Run these commands from the repository root. The output files contain every result including failures. The first batch covers 40 lean games and 192 large games across all offices at 105% and 110%. The second adds 36 Saltmere games at 104%, 106% and 108%.

```sh
node scripts/hrTrials.mjs
node --import tsx scripts/lean.mjs reports/hrTrials.json
node --import tsx scripts/lean.mjs reports/hrPrices.json
```
