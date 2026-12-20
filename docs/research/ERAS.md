# Alternative histories of Valdoria · 0.26.0

Every seed gives Valdoria its own past and a continuation of the same processes into play. The strongest evidence for replay value is geographical. Every province was the lowest-risk opening for every product in at least some worlds. Five years later another province had a material advantage in roughly one-third to one-half of worlds, depending on the product. Product selection still has a clear favourite on one measure. Liability had the lowest projected loss ratio in all 64 opening portfolios tested at default prices.

## Three seeds to try in Sandbox

Open **Country → History** and select a statistic. Compare the last available year, 2024, before opening an office. The observations below are per 1,000 exposed units. The last column gives simulator results and contains opening-year spoilers.

| Seed | What the archive shows | What to investigate | 2025 national claim multiplier |
| --- | --- | --- | --- |
| 1248156548 | Prolonged drought. Storm damage 5.36, water damage 14.37 | Compare building cover with fire exposure in wooded areas | Home buildings 0.77× |
| 3571818050 | Years of rain overlap a maintenance backlog. Storm damage 20.10, water damage 38.10 | Check concentration along rivers and test a higher buildings premium | Home buildings 1.40× |
| 3698163126 | A cycling boom and 53.18 thefts per 1,000 households | Check theft exposure before expanding the bicycle book | Bike / e-bike 1.40× |

These are deliberately contrasting cases. The full distribution is narrower.

## How a seed works

1. **Identity.** Twelve national characteristics influence the country. Separate deterministic streams drive the economy, population, weather, crime, technology, international developments, insurance and other processes. The generator runs from 1965. Only records from 1995 onward are available to study.
2. **Shared conditions.** Employment, traffic, age structure, maintenance, travel and other conditions evolve annually. Employment changes feed maintenance with a lag. Each province has a local economic cycle.
3. **Eras.** Twenty-four templates run in eight groups. Separate groups can overlap. Episodes grow, peak, decline and leave fading effects. A credit squeeze can increase the chance of organised theft or deferred maintenance. An investigation can raise detection while reducing underlying fraud. Public recognition can lag onset by up to two years.
4. **Statistics.** All fifteen series combine shared conditions with the existing geography, settlement stories and noise. The rates have common design anchors across worlds. Travel volumes vary by province and year. Ordinary wind damage is possible without named storms.
5. **Provinces.** Employment shares in seven sectors evolve with conditions. Manufacturing and logistics amplify economic cycles. Tourism amplifies travel cycles. Population growth and migration change local exposures while retaining the launch census of 4.2 million residents.
6. **Events.** Conditions affect the chance or location of storms, river floods, theft waves, wildfires, pile-ups, theft sprees and travel epidemics. The ten regional bulletins use a weighted draw without replacement. Their effects enter the statistics once.
7. **Insurance.** Local risk describes the distribution within the country. A separate national frequency multiplier uses the existing product weights and 70% of the difference from design levels, bounded to 0.75–1.40. Acquisition responds to conditions in the province. Forecasts and rival pricing use completed years weighted 50%, 30% and 20% from newest to oldest. Rivals pass through 65% of the change, capped at −12% and +18%. Players control their own tariffs.
8. **Public history.** The timeline and news archive show recognised eras, regional reports, hazards and local stories. Select a province for its leading sectors. Active eras have no visible scheduled end date.
9. **Analysts.** An analyst compares three-year averages. Effective skill 3 adds correlations in annual changes with a check for outliers. Skill 4 adds possible explanations and persistent risk alerts. Early-warning models at skill 4 add a one-year outlook with a range derived from past errors. These investigations use published observations. Associations can have other explanations.

The generated continuation covers 2025–2050. Campaign lengths are unchanged. The update uses fresh save and decision-log slots. Phases 10 and 11 remain deferred.

## Review of 1,000 histories

The audit covers 30,000 historical and 26,000 subsequent national years, including disasters. It checked population, counts, rates, risk, demand and national bounds throughout. All checks passed. Three independent regenerations after cache eviction matched their original fingerprints. The audit uses 1,000 distinct unsigned 32-bit seeds, starting at 1 and advancing by 2,654,435,761 modulo 2³².

### Realism

These are fictional design ranges. They measure plausibility inside the game and do not establish historical accuracy for a real country. The table shows the 5th percentile, median and 95th percentile of published annual national rates for 1995–2024. The last two columns include both low and high exceptions.

| Statistic | Ordinary band | P05 | Median | P95 | Outside 1995–2024 | Outside 2025–50 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Vehicle and bicycle theft | 15–45 | 16.97 | 24.62 | 38.58 | 2.28% | 4.26% |
| Burglary | 3–16 | 5.02 | 7.27 | 11.22 | 0.02% | 0.12% |
| Collisions | 30–65 | 33.47 | 42.83 | 53.69 | 1.05% | 2.98% |
| House fires | 0.5–4 | 1.09 | 1.56 | 2.21 | 0% | 0.01% |
| Recorded crime | 40–100 | 46.43 | 62.03 | 86.10 | 1.01% | 2.80% |
| Fraud cases | 0.5–4 | 1.25 | 1.87 | 2.84 | 0.10% | 0.41% |
| Floods | 0.2–3 | 0.43 | 0.77 | 4.97 | 11.00% | 14.20% |
| Storm damage | 5–25 | 7.16 | 10.09 | 16.03 | 0.11% | 0.23% |
| Water damage | 15–45 | 18.58 | 25.40 | 35.05 | 0.22% | 0.44% |
| Hail | 1–12 | 4.03 | 5.36 | 7.55 | 0.05% | 0.17% |
| Vandalism | 8–35 | 10.92 | 15.51 | 22.92 | 0.04% | 0.08% |
| Personal accidents | 15–40 | 19.65 | 24.76 | 31.54 | 0.05% | 0.25% |
| Property damage | 5–20 | 9.66 | 12.36 | 15.87 | 0.08% | 0.26% |
| Travel incidents | 8–30 | 15.81 | 19.50 | 24.94 | 0.35% | 0.78% |
| Travel disruptions | 10–45 | 20.09 | 26.76 | 36.56 | 0.38% | 0.59% |

Floods stand out. In seed 4206687048, the Ambray and Brenna floods together reached 36,316 homes in 2006. The published national rate that year reached 20.47 per 1,000 homes including ordinary flooding. In the continuation, the maximum was 26.33. The low median and large peaks fit a catastrophe peril. The frequency of exceptional years deserves review. At the opposite extreme, hail and property damage spend almost every year inside their bands.

Correlations across changes between consecutive five-year averages within each world were +0.86 for theft and burglary, +0.78 for crime and vandalism, +0.66 for storms and hail, +0.64 for the two travel series and −0.03 for theft and hail. Related risks generally move together. Theft and burglary may still move too closely to reward separate investigations.

### Variety

All 1,000 national histories and public era sequences were unique. Even after removing dates, order and repeated occurrences, 998 distinct sets remained. A typical archive contained 21 episodes, with four active in the opening year and three new starts in the first five years. The middle 90% of historical annual population growth rates spanned −0.11% to +0.68%.

All 24 types appeared. Package holiday booms appeared in 944 worlds, credit squeezes in 817, travel health crises in 413 and route reopenings in 358. High recurrence of the holiday boom limits variety in travel stories. Trends can reverse. Theft rose by over 10% in 30.3% of worlds and fell by over 10% in 34.1% between the first and last five historical years. In 17.2%, the last five-year move reversed by over 10% in the opening five years.

### Replayability

Launch multipliers below are the middle 90% across seeds. The switch column measures how often another province beat the initial lowest-risk province by more than 2% in 2030. Risk here means claim frequency relative to the historical tariff basis. Profit also depends on severity, demand, expenses and the player's decisions.

| Product | Launch frequency | Most frequent demand leader | Switch |
| --- | --- | --- | ---: |
| Car | 0.87–1.14× | Brennick 65.1% | 36.1% |
| Motorbike / moped | 0.85–1.14× | Brennick 43.3% | 34.0% |
| Bike / e-bike | 0.85–1.19× | Aurel 62.1% | 34.3% |
| Travel | 0.93–1.24× | Saltmere 47.6% | 47.5% |
| Caravan / camper | 0.89–1.14× | Highfold 70.9% | 33.7% |
| Home buildings | 0.86–1.25× | Aurel 61.5% | 37.9% |
| Home contents | 0.82–1.20× | Aurel 66.9% | 35.5% |
| Liability | 0.93–1.18× | Highfold 34.3% | 50.5% |

Forecast ranges computed using 1995–2024 observations contained the 2025 outcome in 77.0–82.7% of worlds depending on the series. Point estimates beat a simple trailing three-year average on mean absolute error for only four series, burglary, collisions, fire and fraud. Flood error was 1.40 versus 1.21 per 1,000 homes. The interval is more useful than a precise prediction of a disaster year.

### First-year playtests

The first 64 seeds also ran through the daily game in three scenarios each. Aurel headquarters, three extra claims staff, all eight products, no further actions for 365 days. All 192 firms survived. The steady control retains opening geography and local pricing, freezes future local risk, sets demand and national multipliers to one and removes mapped hazards and clustered incidents. This comparison bundles those changes together.

| Opening strategy | Median policies | Median combined ratio | 95th percentile | Median profit | Profitable |
| --- | ---: | ---: | ---: | ---: | ---: |
| Steady control, default tariffs | 15,540 | 120.5% | 136.6% | −€308,999 | 1/64 |
| Live history, default tariffs | 17,325 | 121.4% | 146.6% | −€371,725 | 1/64 |
| Live history, 115% of opening market | 11,578 | 115.7% | 139.3% | −€201,053 | 7/64 |

At default prices, seven products led projected take-up in some live worlds, compared with two in the control. Liability led projected annual premium less expected claims in 29 worlds, contents in 26, car in five and buildings in four. Pricing at 115% of market shifted that lead to car in 35 worlds. These are opening projections before expenses. The passive first-year results cannot establish long-term campaign difficulty.

## Recommendations for a later balance pass

1. Test selective launches and active repricing over full campaigns before changing base prices. Look especially at Liability's consistent loss-ratio advantage and whether Caravan has a worthwhile niche.
2. Review repeated flood years and the joint exposure of major settlements before changing event frequency. Investigate whether a little more independent variation in burglary and fewer holiday booms would improve the stories.
3. Compare the current analyst projection with simpler forecasts on fresh seeds, especially for disasters. Keep uncertainty visible.

## Reproduce

Run `node --import tsx scripts/eraAudit.ts 1000` and `node --import tsx scripts/eraPlaytest.ts 64`. The scripts write detailed JSON summaries under the ignored `reports/` directory. The first generates histories. The second runs actual first-year campaigns. Neither changes live saves.
