# Regional claim risk · 0.25.0

The map now shows 15 incident statistics plus population. The legend lists the products that use the selected statistic. Travel measures trips by residents of the selected location, wherever the incident took place. Domestic leaks and burst pipes have their own series. Floods still generate catastrophe claims.

## What drives each claim

Each cell gives the local weights for one claim type. National risk stays at the baseline when local rates change. Fraud operates separately across all products. The [claim model](../../src/engine/localRisk.ts) combines 35% historical and 65% current conditions. Regional tariffs and the map's recent comparisons use the [baseline claim shares](../../src/config/risks.json) to combine those weights across claim types.

| Product | First claim type | Second claim type | Third claim type |
|---|---|---|---|
| Car | Collision — 100% collisions | Glass — 35% hail, 30% collisions, 20% vandalism, 15% storms | Theft — 100% theft |
| Motorbike / moped | Accident — 100% collisions | Theft — 100% theft | Vandalism — 80% vandalism, 20% crime |
| Bike / e-bike | Theft — 100% theft | Accident damage — 65% collisions, 35% personal accidents | Vandalism — 80% vandalism, 20% crime |
| Travel | Medical — 70% travel incidents, 30% national | Cancellation — 75% travel disruptions, 25% national | Baggage — 65% travel incidents, 15% travel disruptions, 20% national |
| Caravan / camper | Storm — 45% storms, 35% hail, 20% floods | Collision — 100% collisions | Theft — 100% theft |
| Home buildings | Water — 70% water damage, 20% floods, 10% storms | Storm — 75% storms, 25% hail | Fire — 100% fires |
| Home contents | Burglary — 90% burglary, 10% crime | Water — 60% water damage, 30% floods, 10% storms | Fire — 100% fires |
| Liability | Property damage — 85% accidental property damage, 15% national | Injury — 80% personal accidents, 20% national | Pet damage — 40% accidental property damage, 25% personal accidents, 35% national |

The [world generator](../../src/engine/republic.ts) starts with annual rates of 26 domestic water incidents per 1,000 homes, 6 hail cases per 1,000 properties, 12 vandalism cases and 24 personal accidents per 1,000 residents, 18 accidental property damage cases per 1,000 households, and 21 travel incidents and 32 disruptions per 1,000 trips. It assumes 1.4 trips per resident each year and one property per household. These are game design assumptions. The simulated history determines the national reference for each world.

## Geographic results

Across 200 matched seeds, the original eight incident histories, their local cost factors and the hazard calendars were identical. The table measures the spread of first-year claim frequency across settlements and the gap between the historical tariff basis and first-year frequency. Both use population weights and average the results over seeds. Values are points on a scale where 100 represents baseline frequency. A smaller gap means the starting tariff tracks local conditions more closely.

| Product | Spread before | Spread after | Mean absolute gap before | Mean absolute gap after |
|---|---:|---:|---:|---:|
| Car | 34.79 | 35.23 | 7.80 | 7.84 |
| Motorbike / moped | 42.06 | 40.87 | 7.66 | 7.26 |
| Bike / e-bike | 49.49 | 45.86 | 19.30 | 6.82 |
| Travel | 10.54 | 19.47 | 4.15 | 6.20 |
| Caravan / camper | 30.43 | 30.07 | 14.51 | 6.83 |
| Home buildings | 20.92 | 21.74 | 10.70 | 7.49 |
| Home contents | 23.13 | 21.43 | 9.44 | 5.91 |
| Liability | 19.88 | 20.63 | 3.58 | 6.58 |

Spread is the population-weighted standard deviation of the first playable year's frequency factor, including regional conditions, before seasonality and daily hazards. The share of frequency tied to local statistics rose from 17.5% to 75.35% for Travel and from 33% to 80.5% for Liability. Liability's geographic spread changed little because the old crime proxy already varied widely across settlements.

## Balance simulations

The [simulation harness](../../scripts/sim.ts) ran all seven strategies on 200 matched seeds starting at seed 1 for up to 20 years each, first at revision 6794c55 and then with the new mapping. After adding regional events, Fair and Balanced ran again on those same seeds for five years. These bots do not launch prevention campaigns. Early failures count against profitability. The combined ratio is the median among companies reporting a ratio for year five.

| Year-five metric | Original | Mapping only | With regional events | Target |
|---|---:|---:|---:|---:|
| Balanced combined ratio | 97.76% | 98.05% | 97.10% | 92–98% |
| Balanced profitable | 50% | 47.5% | 51.5% | ≥70% |
| Fair combined ratio | 97.29% | 98.01% | 97.49% | 92–98% |
| Fair profitable | 51% | 46.5% | 45% | ≥70% |

Both final combined ratios meet the target. Neither strategy met the profit goal in any version. The final change in profitable runs was +1.5 percentage points for Balanced and −6 points for Fair. Approximate paired 95% margins were ±6.7 and ±6.0 points respectively. More seeds would help establish whether Fair has become harder.

In the longer runs, Balanced reached year 20 in 10 of 200 original games and 13 with the mapping. Fair finished 9 and 11 respectively. Three other targets were already missed and stayed outside range. Licence revocations rose from 92% to 94% for Criminal. Passive failures in years 8–15 stayed at zero. The Unchecked loss ratio penalty fell from 6.25 to 5.81 points. No Fair run qualified for the buffered shock check in either 20-year batch.

### Year-five product results

These are pooled combined ratios for the 114 Balanced seeds with year-five product data in all three versions. The calculation divides incurred claims plus allocated expenses by earned premiums. Each interval estimates the final change versus the original in percentage points, using paired seed residuals for the two ratios. All intervals include zero. The sample excludes early failures and cannot establish a need to change any individual base premium.

| Product | Original % | Mapping % | With events % | Change | Approx. 95% interval |
|---|---:|---:|---:|---:|---:|
| Car | 92.88 | 94.02 | 94.82 | +1.94 | −0.23 to 4.12 |
| Motorbike / moped | 101.85 | 100.60 | 99.57 | −2.28 | −6.94 to 2.38 |
| Bike / e-bike | 97.22 | 98.84 | 99.58 | +2.37 | −4.46 to 9.19 |
| Travel | 98.04 | 99.16 | 98.94 | +0.90 | −1.25 to 3.04 |
| Caravan / camper | 105.78 | 106.08 | 102.74 | −3.04 | −9.16 to 3.08 |
| Home buildings | 92.82 | 91.59 | 92.19 | −0.63 | −4.42 to 3.16 |
| Home contents | 96.14 | 95.48 | 94.98 | −1.17 | −3.07 to 0.73 |
| Liability | 102.30 | 103.35 | 102.99 | +0.69 | −1.06 to 2.45 |

## Events and campaign responses

Each year has an 80% chance of one [regional event](../../src/engine/regionalEvents.ts) in one province. The game draws all ten scenarios before repeating one. They change expected local incidence for that year, including years in the historical record. The multiplier applies to the statistic before claim weights and the historical blend. The game announces current events in the news, map and campaign overview. A suggested public response opens the planner with the province selected.

| Major event | Change to expected incidence | Public campaign | Policyholder option |
|---|---|---|---|
| Deep freeze | Water damage +80%, personal accidents +18% | Before the Thaw | Pipe Inspection Vouchers |
| Severe hail season | Hail damage +140% | Under Cover Before Hail | Padded Caravan Covers |
| Vandalism wave | Vandalism +85% | Park in the Light | Secure Cycle Lockers |
| Cycle route closures | Personal accidents +50%, accidental property damage +12% | Share the Path | Safer Steps Grant |
| Renovation boom | Accidental property damage +65%, personal accidents +12% | Moving Day Checklist | Neighbour Repair Service |
| Overseas health emergency | Travel incidents +60%, disruptions +20% | Departure Briefing | Baggage Tracing Service |
| Regional airline collapse | Travel disruptions +90%, incidents +10% | Check Before Departure | Emergency Rebooking Desk |

Three beneficial events reduce risk. Housing repairs reduce water damage by 27%. Safer streets reduce vandalism by 27% and personal accidents by 15%. Airport modernisation cuts travel incidents by 10% and disruptions by 28%. Existing local stories also affect vandalism, water damage and personal accidents. The annual effects flow through ordinary claims. They do not generate duplicate catastrophe losses or separate reinsurance events.

### Prevention trials

The [trial harness](../../scripts/preventionTrials.ts) tested all 70 initiatives on direct portfolios and six partner interventions across four seeds, for 304 trials. Each trial compares a year of play with a control starting from the same portfolio. After six options showed negative estimated net savings in all four worlds, the revisions adjusted grant size, covered perils or benefit duration. All 14 new options ran again on all four seeds.

The revised trials showed positive estimated savings after costs in 51 of 56 cases. Realised company profit beat the control in 26 of 56. The Neighbour Repair Service covered its estimated costs in only one of four trials. Treat the planner as an estimate and check local exposure before spending. These four seeds are a small sample used for tuning.
