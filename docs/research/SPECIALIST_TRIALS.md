# Can a specialist make money? · 0.36.0

A focused insurer can now earn enough premium to cover a small team. The main obstacle was the size of the market it could reach. The old marketing bonus improved the chance of winning a quote, but every successful direct quote still represented just seven policies. Adding products opened more markets while sharing the same staff and premises.

## What was going wrong

Over five years, the average single-line company in the old-rule control earned **€1.10M after incurred claims**. Payroll, training, rent and overhead alone averaged **€1.83M**. Total costs were €2.61M. With two lines, €2.38M remained after claims against €2.89M of costs. Higher prices also cost sales as customers switched to cheaper offers. The [earlier coverage trials](COVERAGE_TRIALS.md) used a larger staff and did not test a one-line launch.

The new rules give focused direct sales more customers per successful quote. Rates and risk still determine how many quotes convert, how much customers pay and what is owed on a claim. Increasing volume also increases commissions, claims workload and capital requirements. No subsidy is added to profit.

## Five-year results

Each row combines the same 24 development seeds and 24 additional validation seeds. A profitable finish requires completing five years with positive cumulative profit. Means include early failures through their final day. Combined ratios pool incurred claims and expenses over earned premium.

| Products | Approach | Finished | Profitable | Mean profit | Combined |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Original reach, researched | 46/48 | 2/48 | −€1,515,409 | 161.8% |
| 1 | Focused reach, same picks, fixed prices | 43/48 | 34/48 | €886,910 | 91.7% |
| 1 | Focused reach, researched | 42/48 | 37/48 | €1,185,841 | 87.9% |
| 2 | Original reach, researched | 44/48 | 13/48 | −€513,505 | 108.8% |
| 2 | Focused reach, same picks, fixed prices | 44/48 | 35/48 | €1,732,947 | 88.7% |
| 2 | Focused reach, researched | 41/48 | 34/48 | €1,966,457 | 84.7% |

The researched plans beat the original reach on cumulative profit in 46 of 48 solo comparisons and 47 of 48 pairs. With focused reach, active pricing and limit changes beat fixed prices in 34 solo comparisons and 31 pairs. The fixed-price pairs had **one more profitable finish**. A higher average profit came with more risk. Of the 13 early failures across both researched groups, 11 lost their licence and two went bankrupt.

- **Without product research**, rotating through the catalogue at preset terms and prices produced 26 profitable solo finishes and 29 profitable pairs. The same staffing and training policy applied. This comparison changes both selection and pricing.
- **Validation seeds alone** produced 21 profitable solo finishes and 19 profitable pairs with the new rules, against 1 and 8 at original reach. The first 24 seeds were harder, yielding 16 and 15 with the new rules.
- **Ten years** on eight validation seeds produced four profitable finishes each for one and two products. This small check includes the rotating cost shocks after year five. The five-year results should not be extrapolated to longer games.

## Where to specialise

Each line below stayed on sale alone for five years on the same twelve seeds. The player still reviewed prices and limits. These are small samples. Liability had the most consistent results and Car had the highest average profit with more failures.

| Product | New policies per winning group when solo | Profitable finishes | Mean profit |
| --- | ---: | ---: | ---: |
| Car | 14 | 7/12 | €2.12M |
| Motorbike / moped | 49 | 11/12 | €831K |
| Bike / e-bike | 56 | 9/12 | €600K |
| Travel | 49 | 7/12 | €918K |
| Caravan / camper | 63 | 8/12 | €387K |
| Home buildings | 18 | 11/12 | €917K |
| Home contents | 20 | 7/12 | €1.12M |
| Liability | 19 | 12/12 | €1.09M |

These are game balance choices. Niche lines receive larger increases to compensate for smaller eligible markets or lower premiums. The increment above seven halves with two products and drops to one fifth with three. At four or more, new quotes return to seven. The simulation caps all groups at their represented population. Pending quotes and direct renewals keep their actual count. Previously saved companies without the new balance setting retain their original reach.

In the same twelve-seed check, Buildings plus Contents had 12 profitable finishes, Contents plus Liability had 9, and Bike plus Travel had 7. A four-line Car, Bike, Travel and Buildings comparison had 9. Concentrated portfolios can still be hit hard by a single wave of claims.

## Decisions a player can repeat

1. Open in Saltmere. Hire one claims handler, one Product & ICT employee and one analyst. Set **Workforce → Maintain skill** to €15,000 per employee per year. Start the data mart, rules and MFA projects. Replace departures promptly.
2. In **Launch research**, compare the market price relative to the opening tariff. Prefer lines with declining three-year risk trends when prices look similar. Check the estimated contribution after claims, broker commissions and devices against company running costs. New sales build gradually.
3. The researched plans start around 7% above the current market price and adjust for history. Compare each provincial risk against its own national average. Revisit pricing annually. The trial uses a line’s own loss ratio after 40 reports and local loss ratios after 25 reports. The fixed comparison uses 113% of preset prices throughout.
4. Once the data mart is ready, check perils with at least 25 reports that consumed over a quarter of the line’s earned premium. The trial tests a limit of twice average reported severity, bounded between 40% and 100% of the preset and above the excess. It reassesses from the original terms each year.
5. Budget one claims handler per 450 reports in the last closed year, rounded up. Recheck every 30 days and temporarily add one per 30 overdue files, up to four extra. Keep the analyst and developer. No other departments are staffed.

Training is included in payroll and charged by the normal daily simulation. Across all runs, the minimum skills were 3 for Claims, 3 for Product & ICT and about 4.997 for the analyst. The game skips paid training on a day that starts at skill 5. Average cumulative training spend in the five-year researched groups was €278,012 for one line and €291,812 for two, including changes in handler headcount.

## Reproduce the 624 campaigns

Run from the repository root with Node 24 or 22.12+. The [trial script](../../scripts/specialistTrials.ts) writes per-company runs, annual prices, limits, skills and summary files under `reports/trained-specialists-*`. Summary monetary fields are in thousands of euros. Individual runs use euros.

```powershell
node --import tsx scripts/specialistTrials.ts 24 5
node --import tsx scripts/specialistTrials.ts 24 5 validation
node --import tsx scripts/specialistTrials.ts 48 5 preset
node --import tsx scripts/specialistTrials.ts 12 5 sweep
node --import tsx scripts/specialistTrials.ts 8 10 validation
```

The development set includes an additional arm holding limits fixed. The preset comparison uses the same 48 seeds in order. The sweep fixes product choice. The ten-year check reuses the first eight validation seeds. Scenarios share seeds, so the 624 campaigns are not 624 independent markets.

The tariff rule receives only the [player’s published research](../../src/engine/productResearch.ts), using values before display rounding. It has no access to individual customers, live hazards, future years or private case answers. Staffing uses public reports, overdue claims and headcounts. All strategies take the first decision-card option, leave interviews to the handler and make no discretionary investments or reinsurance purchases. These results test specific rules in one office.
