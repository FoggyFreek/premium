# Launch and coverage trials · 0.35.0

Optional upgrades improved the seven-line portfolio in this sample. The best mean profit came from changing selected limits as well. The highest median came from keeping those limits fixed. Turning a main peril into an optional extra on a smaller portfolio lost customers and money.

## Reproduce the comparison

Run `node --import tsx scripts/coverageTrials.ts 32 5` from the repository root. The [trial](../../scripts/coverageTrials.ts) pairs ten strategies on the same 32 seeds, starting with 3698163126, 537, 42 and 2025. It writes one row per company to `reports/coverage-trials-32x5/runs.csv`. The adjacent `runs.json` includes the annual tariff decisions and research cutoffs. Add `--summarize` to read the completed runs again. The trial rejects incomplete pairs, mismatched premium allocations and unreconciled settlement totals.

Each strategy receives the same [research projection](../../src/engine/productResearch.ts) that powers **Launch research**. It sees awareness-adjusted statistics through the last published year, provincial observations, and up to twelve closed months in the Data room. Changes require an analyst. Peril results require the data mart. The trial uses underlying numeric values before display rounding. No strategy receives the seed, household data, live event rates, future history, demand forecasts or private case answers.

All start in the same province. All use the same staffing targets, with handler capacity based on prior reported volume. They pursue the data mart, rules and MFA, take the first card response and let the handler make provisional decisions. No special investments or reinsurance are purchased. The player can make different operational decisions. These results test particular strategies under a common operating policy.

## Five-year outcomes

Each row starts with 32 companies. Profitability requires finishing the full term with positive cumulative profit. Mean and median profit include all companies through their final day, including failures. Combined ratio divides pooled incurred claims and expenses by pooled earned premium. Retention uses all eligible renewals. A shorter failed run contributes fewer months.

| Strategy | Finished | Profitable finishes | Mean profit | Median profit | Combined | Retention |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Unlimited | 6 | 0 | −€2,899,110 | −€3,042,347 | 130.00% | 66.5% |
| Included | 25 | 0 | −€1,221,277 | −€1,119,191 | 111.32% | 53.2% |
| Regional | 27 | 1 | −€1,170,728 | −€1,209,577 | 110.87% | 60.4% |
| History | 25 | 5 | −€1,045,592 | −€1,339,628 | 110.98% | 66.5% |
| Experience | 29 | 3 | −€1,183,773 | −€1,366,887 | 113.29% | 67.9% |
| Modules | 27 | 1 | −€1,650,055 | −€1,629,342 | 124.79% | 48.4% |
| Broad history | 25 | 16 | −€37,709 | €54,879 | 100.28% | 65.0% |
| Diversified | 23 | 10 | −€67,608 | −€242,800 | 100.52% | 67.4% |
| Riders | 28 | 15 | €7,154 | €198,272 | 99.94% | 67.9% |
| Tailored | 27 | 16 | €62,215 | €33,433 | 99.48% | 68.2% |

### What changed between strategies

- **Unlimited** uses the engine’s original direct contract as a control. **Included** uses three finite perils. Both launch Car, Bike, Travel and Buildings at 113% of their preset price. **Regional** also adjusts provincial rates in 5-point steps from the latest three-year local averages relative to the national averages.
- **History** launches the four lines with the lowest average change across their first two risk series. It updates prices annually from the same series. **Experience** also responds to loss ratios after 40 reports per product or 25 per province. **Modules** additionally sells a secondary peril separately and discounts the base. It uses reported cost per policy-year to revise that surcharge when enough observations exist.
- **Broad history** and **Diversified** apply the History and Experience strategies respectively to seven lines. **Riders** adds the first available upgrade on each Diversified product unless at least 20 reports show average severity at or above the main limit. **Tailored** also reduces other peril limits to 80% of preset when at least 30 reports cost over 38% of the product’s earned premium. Each year starts from preset limits. Reductions do not compound.

## What the comparisons show

- Tailored beat Riders on cumulative profit in 21 pairs, averaging €55,061 more. Riders finished one more campaign and had the higher median. On seed 3698163126, Riders earned €1,344,331 and Tailored earned €1,050,524.
- Riders beat Diversified in 19 pairs and improved mean profit by €74,762. Tailored beat Diversified in 19 pairs and improved it by €129,823. Comparing four lines with seven also changes scale and overhead per policy, so those differences cannot be attributed to coverage alone.
- Reacting to experience did not consistently improve the tariff. Experience finished four more campaigns than History but earned less in 22 pairs. Diversified beat Broad history in only 13. Research gives the player a choice about how much evidence to require.
- Two Tailored companies lost their licences while showing positive profit. Only 16 of 18 positive balances were successful finishes. Nine Tailored companies had at least 100 more reports than closed cases at exit. Keep an eye on claims capacity when expanding. Open reserves count toward incurred losses.

Across 320 campaigns the trial recorded 4,804 product revisions, 915,097 reports, 2,786 interviews, 2,311 coverage disputes and 303 Board reversals on those disputes. Every product line appeared in an interview. The common handler policy leaves room for better decisions. These are exploratory game results, with no independent holdout or guarantee of future performance.

## Claims and contract checks

Run `node --import tsx --test tests/coverage.test.ts tests/pricing.test.ts`. The [engine checks](../../tests/coverage.test.ts) exercise all eight schedules, application snapshots, new sales, renewals, object pricing, timed reviews, replay, saves and archived results. The [screen checks](../../tests/pricing.test.ts) exercise the forecast, module controls, regional prices and a signed decision.

Across six constructed Travel files, an evidence-led decision rule paid €1,700 in total and received six supported findings. Blanket approval, denial and fraud accusations each cost more and earned less reputation. A €750 December payment against €950 due left €200 reserved. The January appeal paid that €200 and fined the company €100. Eight legitimate roof repairs prevented €144,000 in proposed overpayments. Requiring one replacement reduced the saving to €126,000 and wrongly cutting that invoice incurred a €9,000 fine. These are controlled examples, separate from the randomly occurring campaign files.
