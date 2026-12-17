# The CEO · Ten years with partners and prevention campaigns

**€2,139,616 profit, 4,696 active policies and 519% closing solvency.** This run qualified for the ranked leaderboard and missed the €7 million target by €4,860,384. Minimum daily closing solvency was 311%. The company earned €21.93 million in premiums and spent €10.33 million on claims and €9.46 million on other costs, including €597,402 on 60 campaigns.

This is a replay for balance 0.26.0, ranked seed 91. I chose the exit date after testing the same world repeatedly. Its advantage depends on the timing of year-six losses and the terms of a later proposal.

## How to play

1. Open in Highfold. Hire one Actuarial / data employee and one Customer service employee. Replace departures every 14 days. Choose the first response on event cards. Leave direct products, investments, reinsurance and research alone.
2. Analyse only Coast Guild and Velora. Take all available partner services, including delegated claims. Sign Coast Guild on day 151. Decline Velora on day 331 and sign its second proposal on day 696. The estimated loss ratio fell from 50% to 27%.
3. Every 56 days from opening, compare 16-week **Extensive** campaigns for each signed partner and its product. Use all regions, the default segment and a €50,000 grant cap. Choose one available campaign starting tomorrow with the largest projected savings minus cost. Require savings of at least 1.3 times cost and enough cash after required capital. The [calendar](PARTNER_CEO.csv) lists every launch and actual spend.
4. Request a performance review 150 days after signing and 300 days after each report, retrying when the analyst is available. Choose **Grow the book** below 75% combined, **Restore margin** above 95% and **Standard** in between.
5. **End Coast Guild on day 1,825**, even though its latest review was an A. Existing policies leave at renewal. Keep Velora running and target its e-bike customers throughout year six. Resume considering Coast Guild on day 2,190. Sign the fresh offer on day 2,381 at an estimated 34% loss ratio.

For each offer, add the analyst's loss ratio, commission and purchase price divided by three years of quoted premium. Accept below 87% for Coast Guild and 66% for Velora. If your game diverges, use the live estimates and planner quotes.

## Annual checkpoints

Amounts in euros, independently rounded. Costs include campaigns. The company recovered from two consecutive losing years with €416,310 cumulative profit still intact at the end of year seven.

| Year | Premium | Claims | Costs | Profit | Cumulative profit | Launches |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 698,314 | 290,502 | 734,546 | −326,734 | −326,734 | 4 |
| 2 | 1,537,530 | 285,885 | 814,934 | 436,711 | 109,977 | 7 |
| 3 | 2,631,218 | 855,152 | 1,029,617 | 746,450 | 856,427 | 6 |
| 4 | 2,667,368 | 2,160,416 | 1,019,540 | −512,588 | 343,838 | 7 |
| 5 | 2,947,789 | 673,857 | 1,008,598 | 1,265,334 | 1,609,172 | 6 |
| 6 | 2,013,839 | 1,895,058 | 808,442 | −689,661 | 919,511 | 7 |
| 7 | 1,587,192 | 1,134,523 | 955,869 | −503,200 | 416,310 | 6 |
| 8 | 2,522,456 | 759,740 | 1,032,120 | 730,597 | 1,146,907 | 7 |
| 9 | 2,632,196 | 1,006,544 | 1,080,812 | 544,839 | 1,691,746 | 6 |
| 10 | 2,690,487 | 1,269,712 | 972,905 | 447,870 | 2,139,616 | 4 |

## What changed the score

Ten-year profit by Coast Guild exit date and campaign budget. Each run uses the same decision rules, but later offers, reviews and renewals can differ.

| Strategy | Exit day | No campaigns | Extensive | Maximum |
|---|---:|---:|---:|---:|
| duo | Keep both | −€2,613,963 | €1,173,049 | €459,804 |
| early | 1,460 | −€1,855,289 | −€528,671 | €41,169 |
| mid | 1,643 | −€1,502,028 | €178,419 | €675,870 |
| rotate | 1,713 | −€1,942,713 | €1,449,690 | €238,601 |
| late | 1,825 | −€2,114,599 | **€2,139,616** | €178,079 |

Run the first command for the recommended scenario or the second for the table. Reports go to `reports/partnerCEO/`.

~~~powershell
node --import tsx scripts/partnerTrials.mjs late strong ceo
node --import tsx scripts/partnerTrials.mjs duo,early,mid,rotate,late off,strong,max ceo
~~~
