# Claim handling and duration

Proposal for PREMIUM 0.46.0. Keep live rules unchanged during the study.
The decision to improve is whether to staff, automate, delegate or decline a book.
Show the expected work and capital commitment alongside the seller's loss ratio.

## Evidence and scope

[Anker](https://www.ankerrechtshulp.nl/service-contact/hoe-helpen-wij-je/) separates first contact from case resolution.
[Univé](https://www.unive.nl/binaries/br/content/assets/rechtshulp-particulier/downloads/welkom/0126.12_21-welkom-bij-unive-rechtshulp.pdf) describes months of work and occasional cases lasting years.
[DAS 2024, pp. 141–142](https://assets.das.nl/v3/assets/bltc9480c8ac1be880d/blt4484c8a7137ce5cf/683413632f78448c0992a8d7/Jaarverslag_2024_DAS_Holding_NV.pdf) estimates future internal hours separately from external bills.
[Univé travel](https://www.unive.nl/reisverzekering/medische-kosten/vergoed-door-reis-of-zorgverzekering) and [Eurocross](https://eurocross.nl/informatie-medische-en-reishulpverlening/) illustrate the difference between invoice reimbursement and emergency coordination.
These sources inform the mechanics. Hours, case mix, escalation rates and prices remain tuning assumptions.

## Before implementation

1. Run fixed seeds with current staffing, offers and claims. Compare LexAid in house and delegated, StudyGo and a mixed direct book. Keep each claim stream fixed across cost scenarios.
2. Measure current reported losses, handling volume and open balances. Model effort and elapsed days independently. Test low, central and high workloads, shared capacity, extra payroll and the break-even delegation fee. Report closing outstanding amounts separately from profit.
3. Check whether ordinary books remain playable and which conclusions change with the assumptions. Use the results to choose a prototype. Do not infer ranked outcomes from a static comparison.

## Implementation sequence

1. **Work and time.** Give each peril a distribution of severity, active effort, elapsed time and estimate uncertainty. Preserve the existing loss draw initially. Keep simple eligible files instant. Schedule intake, evidence, assessment, negotiation and closure as needed. Waiting consumes no handler capacity. Prioritise due tasks so a long case cannot block the queue. Penalise missed actions only. Show open, actionable and overdue counts and the next deadline.
2. **Financial development.** Reserve estimated indemnity and outside invoices at report. Revise on evidence, allow advances and release only the remaining balance at closure. Forecast remaining internal hours separately from booked payroll. Reconcile any future provision against actual expense exactly once. Preserve original treaty, disputes and year boundaries. Show prior-year development and separate cash, reported and incurred views.
3. **Specialisation and delegation.** Distinguish legal assistance from liability. Model advice, negotiation and litigation, with a separate legal product considered after testing. Split routine travel invoices from emergencies. Compare training, automation, hiring specialists and outsourcing. Specify who pays external bills and carries reserves after termination. Show analysts' ranges for hours, staffing gap, duration, outstanding claims, fees and combined ratio using only published information.

## Release checks

- Start with a shadow calculation. Then replay matched multi-year bots with feedback from delays, solvency, renewal, staffing and failure. Compare survival, net result, peak workload, overdue tasks, open reserves and strategy rankings. Revisit assumptions if one strategy dominates across seeds.
- Test FIFO blocking, instant cases, delegation, reserve conservation, partial payments, late claims, outages and unattended play. Preserve random streams and replay determinism. Test both save encodings and version any format change. Keep previews pure and decisions dispatched.
- Verify Dutch and English UI, focused tests, full suite and build. Version simulation changes and record matched runs in the [balance log](../BALANCE_CHANGELOG.md). Obtain approval before changing ranked rules.

## Pre-implementation study

**Recommendation.** Prototype scheduled work by peril, with explicit deadlines. Keep routine travel claims fast. Test liability injury duration before adding a legal rider. Keep today's fees for the prototype and measure whether delegation becomes too attractive. The experiment provides no basis for changing live prices or ranked rules yet.

### Engine runs

At commit `e5f186d`, Node 24.13.0, seeds 23–46, all 192 runs completed. Each pair used the same seed and policy. Default capacity is four files per handler per day with a two-day minimum review. The stress run uses two files and five days through existing parameters. Both inputs change together. All other parameters use defaults.

Open office 0, buy only the named book at arrival with acceptance delegated, or launch all eight standard products on day zero. Target one handler for in-house partners, zero for delegated, three handlers and two acceptance staff for direct. Adjust every 14 days. Otherwise use unattended ticks. Observe 365 days after signing or launch. StudyGo arrives later, so compare settings within each book. No inherited open files are priced in this experiment.

| Book             | Defaults, mean annual files | Reported loss ratio | Mean peak in-house queue, default → stress | Mean closing reputation, default → stress | Mean earned premium change |
| ---------------- | --------------------------: | ------------------: | -----------------------------------------: | ----------------------------------------: | -------------------------: |
| LexAid in house  |                         329 |              45.31% |                                 7.9 → 13.4 |                               51.8 → 38.7 |                    −€8,091 |
| LexAid delegated |                         323 |              45.11% |                                      0 → 0 |                               33.7 → 33.7 |                         €0 |
| StudyGo          |                         467 |              51.18% |                                61.9 → 96.5 |                               40.0 → 21.9 |                   −€29,531 |
| Direct           |                         541 |             103.61% |                                22.6 → 31.7 |                               57.0 → 35.9 |                    −€7,458 |

Ratios divide total amounts at report by total earned premium. Every run reconciled captured file counts to the ledger. Stress reduced mean closing capital less required capital by €5,599 for LexAid in house, €17,274 for StudyGo and €4,919 for direct. Delegation bypassed the in-house queue. Separate delegated runs had different sales and claims, so they cannot isolate the value of the fee.

### Fixed-file estimates

Reprice work on the default in-house streams, keeping claim amounts and arrivals fixed. Central assumptions in hours / calendar days follow the peril order in [risks.json](../../src/config/risks.json).

| Line      | First          | Second            | Third           |
| --------- | -------------- | ----------------- | --------------- |
| Car       | Collision 4/28 | Glass 0.3/3       | Theft 3/30      |
| Motorbike | Accident 3/28  | Theft 2/21        | Vandalism 1/10  |
| Bike      | Theft 1/10     | Accident 1/12     | Vandalism 0.5/7 |
| Travel    | Medical 1/8    | Cancellation 2/12 | Baggage 0.6/6   |
| Caravan   | Storm 3/21     | Collision 4/28    | Theft 2/21      |
| Buildings | Water 5/30     | Storm 3/20        | Fire 20/120     |
| Contents  | Burglary 2/18  | Water 3/21        | Fire 8/60       |
| Liability | Property 4/30  | Injury 32/300     | Pet 3/20        |

Instant files skip manual work. Use zero-based file index within each run. Medical files at multiples of 20 become emergencies (16/14). LexAid indices ending in 0 or 1 add ten legal hours and take at least 120 days. Schedule 30% at intake, 40% halfway and 30% at closure. One handler supplies 1,600 productive hours annually, spread evenly. Cost additional whole hires at the default €55,000 salary, excluding hiring, training and specialist premiums. Round up per seed before averaging.

| Book    | Mean hours due in year one, in FTE-years | Mean total work generated, in FTE-years | Extra annual payroll at repeated volume | Mean closing open amount, actual → scheduled |
| ------- | ---------------------------------------: | --------------------------------------: | --------------------------------------: | -------------------------------------------: |
| LexAid  |                                     2.05 |                                    3.04 |                                €146,667 |                            €8,354 → €225,347 |
| StudyGo |                                     0.44 |                                    0.45 |                                  €2,292 |                             €25,115 → €9,647 |
| Direct  |                                     0.89 |                                    1.06 |                                      €0 |                           €23,072 → €279,135 |

Scheduled open amounts assume timely completion and hold the full reported amount until closure. They omit queue delays, advances, revisions and later denials. StudyGo's actual median was €780 versus €8,440 scheduled. Two unusually large actual backlogs drive its higher mean. Open amounts affect capital needs and should never be subtracted again as new losses. Direct has spare staff in this setup and already exceeds 100% reported losses at standard prices.

### LexAid sensitivity

At €941,102 mean earned premium, a 5% handling fee costs €47,055. Assume one existing handler is already paid and available. Compare just the additional annual capacity required if this year's volume repeats. Fractional cost assumes teams can share staff across books.

| Scenario                                  | Work generated in FTE-years | Extra whole-hire payroll | Extra fractional cost | Seeds with fractional cost above fee |
| ----------------------------------------- | --------------------------: | -----------------------: | --------------------: | -----------------------------------: |
| Light, half hours and days, 10% legal     |                        1.42 |                  €52,708 |               €23,931 |                                 6/24 |
| Central liability only                    |                        2.62 |                 €110,000 |               €89,352 |                                20/24 |
| Central with 20% legal                    |                        3.04 |                 €146,667 |              €112,168 |                                22/24 |
| Heavy, 1.5× hours, double days, 40% legal |                        5.18 |                 €254,375 |              €229,870 |                                24/24 |

For light and heavy use the first one or four indices per ten respectively, then scale hours and days. The central first-year due work alone implies €80,208 extra whole-hire payroll on average. At repeated volume the €146,667 estimate adds 15.58 percentage points of earned premium. The corresponding pooled break-even fee is about 11.9% with fractional staffing. Neither figure is a recommended tariff. Actual fee economics depend on quality, existing spare capacity, hiring dates and who bears external invoices.

The dominant assumption is injury effort. Removing legal work still leaves 2.62 handler-years. Test injury mix and duration independently next. These calculations do not feed changed effort into payroll, renewals, failures or reputation. Only the engine stress comparison includes behavioural feedback.

### Reproduce locally

The experiment helpers and raw files are local generated outputs under `reports/claims046/`, excluded from Git. Run from this workspace with those helpers present.

```sh
node --import tsx reports/claims046/run.mjs 24
node --import tsx reports/claims046/run.mjs 24 --slow
node reports/claims046/stress.mjs
node reports/claims046/estimate.mjs
```

`stress.csv` contains paired engine outcomes. `results.csv` contains fixed-file scenarios. The current FTE column there is nominal throughput (files divided by 1,460), excluding skill and absence effects. Scenario FTE uses total hours generated. The liability-only scenario duplicates central for non-LexAid books.
