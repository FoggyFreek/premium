# How starting history changes the first year

Run the paired experiment from the project root.

```sh
npx tsx scripts/history-impact.ts 1024 634144 132963
```

The two worlds were drawn before implementing the changes. Each comparison uses the province with the highest average annual theft rate over 2022–2024. The rates were 69.2 per 1,000 households in Brennick (634144) and 157.1 in Aurel (132963).

## Experiment

Each company opens in Aurel, launches one standard product with full cover and no deductible, makes no discretionary interventions and runs 364 daily ticks before the annual reset. Trial zero uses the original gameplay random stream. The other trials vary that stream while keeping each world's population, history, hazard calendar and opening decisions fixed. The paired controls start with the same random draws. Different decisions and claims can change later draws.

For each province, the normal car game is compared with three separate controls. Each control changes one input for the selected province only.

- **Frequency** replaces only the historical theft multiplier with 1. Current theft conditions, the price and the demand multiplier remain intact.
- **Claim size** sets local severity multipliers to 1. Object value, coverage, peril severity, fraud and random loss sizes still apply.
- **Demand** sets the historical new-business multiplier to 1. Actual issued policies are counted through the game's monthly ledger.

Brennick also has a scheduled theft wave on days 178–208. For cars and motorbikes separately, the event control sets the theft multiplier to 1 and leaves the calendar intact. Aurel has no first-year theft wave.

## Results

The experiment ran 11,264 company simulations with 1,024 trials per scenario. Normal car runs produced 33,466 claims over 210,682 policy-years in Brennick and 74,422 claims over 557,506 policy-years in Aurel. Frequency is claims per 100 policy-years. Claim size is the filed amount before reviews. Sales are mean new policies per company over the test period.

| World and measure | Normal | Control | Difference | Approximate 95% interval for difference |
|---|---:|---:|---:|---:|
| Brennick · car theft frequency | 2.660 | 2.067 | +0.593 | +0.530 to +0.656 |
| Brennick · other car frequency | 13.224 | 13.285 | −0.061 | −0.207 to +0.084 |
| Brennick · total car frequency | 15.885 | 15.352 | +0.532 | +0.378 to +0.686 |
| Brennick · average claim | €2,485.14 | €2,555.73 | −€70.59 | −€74.97 to −€66.21 |
| Brennick · new car policies | 488.03 | 403.88 | +84.15 | +80.23 to +88.07 |
| Aurel · car theft frequency | 3.676 | 3.027 | +0.649 | +0.592 to +0.706 |
| Aurel · other car frequency | 9.673 | 9.643 | +0.030 | −0.066 to +0.127 |
| Aurel · total car frequency | 13.349 | 12.670 | +0.679 | +0.568 to +0.790 |
| Aurel · average claim | €2,677.48 | €2,787.79 | −€110.31 | −€112.28 to −€108.35 |
| Aurel · new car policies | 1,094.88 | 1,007.85 | +87.03 | +81.65 to +92.40 |
| Brennick wave · car theft frequency | 4.783 | 2.820 | +1.964 | +1.549 to +2.378 |
| Brennick wave · motorbike theft frequency | 12.674 | 7.317 | +5.356 | +4.542 to +6.171 |

Wave rates include only policy-days in affected settlements during the event. The script reconciles filed claims to the game counters and monthly ledger, and checks that every scheduled hazard fired. Intervals use paired standard errors for pooled rates. They describe gameplay randomness within these two worlds. They do not measure variation across all possible seeds.

## Design choices

Each peril uses 35% historical incidence and 65% current underlying risk. The historical component uses the existing credibility adjustment and six-year half-life. The original product tariff remains separate. It still charges a fraction of historical location risk. A theft wave affects vehicle theft and contents burglary. Overlapping events use the strongest applicable multiplier per peril.

Starting records contain incident counts. To model costs, an independent seeded stream generates repair and replacement cost indices and annual variation. The model weights the 1995–2024 costs by recency and incident count, adds 30 national-average cases for stability, then normalises each peril by expected claims. High theft frequency can coexist with inexpensive repairs, as it did in these two provinces.

New direct business receives a 4% relative demand change per 10% change in historical product incidence, bounded between 0.70× and 1.45×. Renewals and negotiated partner transfers keep their own rules. These coefficients are gameplay choices. The simulations verify their effects and do not establish that the overall game is balanced.
