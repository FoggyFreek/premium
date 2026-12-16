# Playing as a risk carrier

Balance 0.23.0 · 18 ranked simulations and 24 five-year sandbox simulations. No direct products, investments, reinsurance or research. Results include staffing, analyst fees, acquisition costs and campaign spending. The runner checks daily that every contract comes from a partner.

## Ranked results

| Strategy | Founder · 5 years | CEO · 10 years | Tycoon · 20 years |
|---|---:|---:|---:|
| Delegated claims, reviews, no campaigns | €1,003,600 | Bankrupt | −€1,354,606 |
| Delegated claims, reviews and campaigns | €1,415,399 | €2,339,436 | €2,468,322 |
| Broader selection, reviews and campaigns | €2,099,606 | €3,361,583 | Bankrupt |
| Broader selection, campaigns without reviews | €2,121,229 | €3,043,855 | Bankrupt |

The delegated strategy with campaigns qualified for the leaderboard in all three worlds. Only Founder reached its target. The broader approach earned more in the two shorter worlds and failed in Tycoon. Reviews have a cost and can delay diligence on other offers.

### A turnaround in Tycoon

On day 5,332 the analysts gave Coast Guild a D. Reported claims and allocated expenses reached 110.5% of earned premiums, a €151,123 loss over the review period. The player chose Restore margin and continued targeted campaigns. The next review on day 6,045 scored A at 41.3%, with €1,020,997 in book profit. Claim experience and shared expenses also changed between the two windows. The comparison shows recovery is possible and cannot isolate how much came from repricing.

In the same game the player ended LexAid on day 1,625 after a second poor review and signed a fresh book from LexAid on day 2,664. A later proposal arrived as late as year 20.

## Additional worlds

The same delegated strategy on seeds 4101–4112 finished 11 of 12 games both with and without campaigns. With campaigns, nine were profitable and mean cumulative profit was €780,858. Without campaigns, five were profitable and the mean was −€407,895. Both averages include the failed run. Seed 4109 went bankrupt both times. These are paired examples from a small sample. Campaigns can change subsequent renewals, staffing and decisions.

## Reproduce from the project root

~~~powershell
node --import tsx scripts/partnerTrials.mjs carrier,managed,hold off,strong
node --import tsx scripts/partnerTrials.mjs carrier off,strong 4101,4102,4103,4104,4105,4106,4107,4108,4109,4110,4111,4112
~~~

The runner writes individual JSON files to `reports/partnerManagement`. It opens in Highfold, uses the first event response, staffs one analyst and one service employee, scales claims staff to internal demand, and elects all offered services. It skips run-off purchases.

- **carrier** requires delegated claims handling and avoids e-bikes for the first two years. **managed** also considers internally handled claims and early e-bike deals. **hold** uses the broader selection with no post-signing reviews.
- The screen requires the analyst's estimated loss ratio, commission, a third of the purchase cost as a share of annual premiums, and a risk allowance to total under 95%. Allowances are 29 points for e-bikes, 16 for travel and eight elsewhere.
- Reviews start after 150 days and recur at least 300 days after the previous report, subject to analyst availability. The player expands below 75%, restores margin above 95% and otherwise uses Standard. The player exits above 115% if the previous review exceeded 100% and the book is already on Restore margin.
- **strong** compares 16-week Extensive campaigns every 56 days. It selects the largest projected net benefit among eligible partner campaigns with savings at least 1.3 times cost, a €50,000 grant cap and enough free cash. **off** spends nothing on campaigns.
