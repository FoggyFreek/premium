# Ranked emergency playtests

I replayed the highest-scoring eight-product company in each ranked world on balance 0.23.0. All three scores matched the previous playtests to the cent. Each board uses one fixed world. Replaying a world verifies the measurement, without adding an independent sample.

| Board | Emergency cards | Tagged claims or immediate market loss | Major | Hazard claims | Mean days to settle a claim |
|---|---:|---:|---:|---:|---:|
| Founder | 10 | 4 | 1 | 59 | 3.6 |
| CEO | 20 | 13 | 5 | 318 | 5.1 |
| Tycoon | 58 | 47 | 20 | 4,232 | 16.4 |
| Total | 88 | 64 | 26 | 4,609 | 15.5 |

I counted an emergency as major when gross tagged claims plus any immediate investment loss reached €100,000. This is an analysis threshold. The 64 adverse events comprise 58 with tagged claims and six with investment losses. Another ten produced immediate investment gains, while 14 had neither a market move on held assets nor tagged claims. This excludes ordinary stock bulletins, routine decisions and outages. Indirect effects such as extra travel claims from conflict are not individually tagged. Response costs are separate.

## Impact on operations

All 88 cards received a response on the day they appeared, after that day's simulation and before the next tick. The first day's shock had already happened. Each response cost €15,000, or €1.32M combined. I assigned a temporary claims handler to 72 local events and funded relief for 16 economic events. The temporary handler adds capacity while the event is active. Relief improves reputation. Neither action reverses asset losses. Normal staffing was reviewed every 14 days, direct claims above €1,000 with suspicion over 70 were investigated, and portfolio targets were reviewed every 90 days.

I also replayed three four-product cash companies twice each, changing only the emergency response policy. Temporary handlers averaged 3.35 days per settled event claim across 627 claims. Funding relief instead averaged 4.23 days across 614 claims. The handling time improved in each world. The different claim counts show why this is a comparison of strategies across whole games. Financial recovery was not consistently faster.

The 20 major insurance events included seven theft waves, six pile-ups, four coordinated theft sprees and three epidemics. They generated 4,183 claims worth €12.25M gross, about 91% of gross event claims. Every major claim settled. One €1,902 claim from a late storm remained open at the Tycoon finish. No individual storm, flood or fire crossed the €100,000 threshold in these runs.

## Duration and recovery

I measured company recovery from the last active event day to the first of seven consecutive daily closes with cumulative profit at least as high as on the eve of the event. The event window is the game's active hazard duration or the shock day for a direct stock move. Recovery of zero means the final active day started that streak. If profit never dipped during the active window, there is no recovery time to measure.

Of the 26 major events, two never pushed daily profit below its pre-event level. All 24 drawdowns recovered. Five had already regained their baseline by the last event day. The median was 31.5 days after the event or 47 days from onset. Six needed more than 90 days after the event and two exceeded 180 days. These are whole-company observations. Other shocks, trading and ordinary insurance results can lengthen or shorten recovery.

| Tycoon episode | Start day | Active window | Gross claims or immediate loss | Days after window to recover profit |
|---|---:|---:|---:|---:|
| Epidemic, 530 claims | 786 | 7 days | €438,347 | 399 |
| Market crash | 940 | 1 day for initial repricing | €320,359 | 151 |
| Epidemic, 1,692 claims | 4,789 | 7 days | €1,850,519 | 86 |
| Highfold pile-up, 40 claims | 5,333 | 7 days | €789,721 | 220 |
| Brennick theft spree, 205 claims | 6,848 | 7 days | €2,082,955 | 158 |

The first epidemic's claims were settled by day 818. The company did not regain its previous profit on a sustained basis until day 1,191. The crash on day 940 occurred inside that recovery period. The later epidemic averaged 26 days per claim, with the last settlement recorded 43 days after the event ended.

The game keeps pile-ups, coordinated sprees and epidemics active for seven days, fires for ten, floods for 14, storms for 30 and conflict-related travel risk for 60. Theft waves lasted 31–82 days here. A seven-day incident can generate its claims at onset and still leave a backlog well after the temporary handler departs.

## How long the market remembers

A shock reprices affected sectors immediately. It also adds 1.5 times the percentage move to annualized expected returns, subject to a sector cap of the lower of 22% and annual volatility. The extra return component halves every 120 days. About 59% remains after one 90-day trading interval, 25% after 240 days and 12% after a year, in isolation. There is no forced return to the previous price. Later headlines can compound or offset the effect.

To separate market performance from new deposits, profits and rebalancing, I froze the units held at each shock and valued them at subsequent closing prices. Recovery requires seven consecutive closes at or above the prior close, dated to the first of those days. The figures reflect the entire basket held at impact, including bonds. They measure realized market paths, not the isolated causal effect of a shock.

| Board and shock | Day | Immediate loss | Basket after 90 days | Company profit recovery | Frozen basket recovery |
|---|---:|---:|---:|---:|---:|
| CEO climate deal | 3,430 | €393,720 | −6.2% | 105 days | Unconfirmed after 220 days |
| CEO climate deal | 3,494 | €278,197 | +1.6% | 1 day | 1 day |
| Tycoon crash | 940 | €320,359 | −15.0% | 151 days | 691 days |
| Tycoon oil shock | 2,029 | €147,512 | −7.1% | 64 days | 1,345 days |
| Tycoon oil shock | 2,977 | €217,837 | −0.5% | 25 days | 92 days |
| Tycoon oil shock | 3,517 | €317,925 | −2.1% | 41 days | 105 days |

For comparison, including routine market bulletins gives 174 loss-making headlines, of which 48 cost at least €100,000. Of those 48, 23 regained their baseline within 30 days, 32 within 90 days and 45 by the finish. The remaining three had 42, 220 and 605 days of follow-up. Some recovery windows overlap. A lower price before a second shock also gives that second shock a lower recovery threshold.

## Reproduction

Run `node --import tsx scripts/rankedLab.mjs events` from the project root for the three winners and six cash comparisons. Use `markets` for the winners alone. The runner writes JSON lines in reports. The [event ledger](../../reports/ranked-events.csv) lists all 88 winner emergency cards. Empty investment cells indicate no direct investment loss or insufficient follow-up. The final storm extends nine days beyond the campaign. No balance or game engine settings were changed.
