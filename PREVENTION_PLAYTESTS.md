# Prevention campaigns and ranked scores

## Public awareness · Balance 0.20.0

Run `npm run sim:prevention -- --awareness` to reproduce 24 paired games across the three ranked levels with offices in Aurel and Highfold. Each strategy sells seven other products immediately and opens car insurance after eight weeks. The comparison uses no ads, eight weeks of national Eyes on the Road ads ending just before launch, ads starting at launch, or ads starting 16 weeks later. Each ad run costs €1,508.

| Level | First-year collisions prevented by pre-launch ads | Estimated player savings before launch¹ | Starting at launch | Starting 16 weeks later |
|---|---:|---:|---:|---:|
| Founder | 849 | €848–1,133 | €2,083–3,134 | €7,505–7,802 |
| CEO | 1,313 | €1,018–1,167 | €2,410–2,659 | €8,691–9,820 |
| Tycoon | 1,260 | €1,133–1,357 | €2,698–3,058 | €8,200–9,144 |

¹ The column measures savings on policies written **after** the early ads ended. Ranges cover the two offices and show gross modelled claims avoided over the campaign and its tail. The national figures compare published cases with the same seeded world without advertising.

The early campaign reduced risk for new buyers but its direct savings fell short of cost in all six trials. Later ads protected more of the growing book. Each timing strategy and the control reached two of six score targets. Full-game profits varied substantially with subsequent claims, pricing and investments. These comparisons test a single launch decision per game. They cannot establish a best timing for all products or for buying an existing partner book.

## Earlier campaign comparisons · Balance 0.19.0 · 16 December 2026

**Timing improved the return on prevention.** Selective campaigns increased profit in 27 of 30 ranked comparisons against no campaigns and outperformed heavy spending in 26. Selective play reached 10 targets, heavy spending reached 5, and skipping prevention reached 3. Selective play produced the best eligible score on each board.

With the previous 0.18.0 rules, selective play reached 18 targets and heavy spending reached 17. The new rules have made both harder, especially heavy spending. The strongest selective Tycoon run rose from €20.17 million to €21.06 million. The same seeds and opening rules were used in both versions, but the bots can change campaign choices in response to the new forecasts.

## Timing experiment

Each of four opening strategies (Aurel, Brennick, Highfold and hold) ran on each official board under four policies. The repeat and spaced groups started Defensive Driving Academy on day 57 with a standard budget, an eight-week duration and national reach. Repeat relaunched every eight weeks. Spaced allowed 52 weeks of rest between runs. The selective group used the wider catalogue and forecast-based rule described below. Off supplied the baseline. This makes 48 runs, including 24 baseline and selective runs also represented in the main comparison.

| Board | Median profit off | Continuous | Spaced | Selective | Spaced beat continuous |
|---|---:|---:|---:|---:|---:|
| The Founder | €220,798 | €684,736 | €1,132,752 | €1,344,574 | 4/4 |
| The CEO | €5,904,480 | €5,237,362 | €8,242,397 | €8,583,099 | 3/4 |
| The Tycoon | €8,360,624 | €739,693 | €10,061,533 | €13,281,311 | 2/4 |

Continuous repetition cost more than the modelled claims savings in all 12 scenarios. Spaced runs returned positive estimated net savings in all 12 and produced higher realised profit in 9. Two of the three exceptions involved companies that failed early under both schedules. Actual profit can diverge from modelled savings due to variable loss experience, growth and survival. These comparisons change total campaign volume as well as spacing.

The first run still has full reach. After a completed run an immediate repeat has 25% of normal reach for the overlapping audience. The factor recovers daily to 62.5% after 26 weeks and 100% after 52. Earlier penalties multiply together, so three consecutive eight-week runs reach approximately 100%, 25% and 9.1% of the normal audience. Setup and distribution costs remain unchanged. Other initiatives remain available at full reach, subject to their own history and the existing limits on combined protection.

## Ranked results

Each row covers ten games on that challenge's official seed. The targets are €1 million for The Founder, €7 million for The CEO and €14 million for The Tycoon. Eligibility additionally requires a complete game, premiums every year, active policies at finish and positive cumulative underwriting profit. All comparisons use the existing score calculation. No campaign points or leaderboard entries were added.

| Board | Use | Finished | Eligible | Target hits | Median spend | Median profit change vs off | Best eligible score |
|---|---|---:|---:|---:|---:|---:|---:|
| The Founder | off | 9 | 4 | 2 | €0 | — | €1,465,345 |
| The Founder | selective | 10 | 7 | 3 | €219,185 | €669,641 | €2,187,197 |
| The Founder | heavy | 10 | 6 | 3 | €1,307,917 | €228,350 | €1,343,357 |
| The CEO | off | 5 | 5 | 1 | €0 | — | €11,036,175 |
| The CEO | selective | 8 | 8 | 5 | €664,585 | €1,526,634 | €11,732,821 |
| The CEO | heavy | 6 | 6 | 1 | €3,208,594 | −€95,807 | €10,924,623 |
| The Tycoon | off | 4 | 4 | 0 | €0 | — | €13,948,236 |
| The Tycoon | selective | 7 | 7 | 2 | €2,300,806 | €5,342,203 | €21,064,536 |
| The Tycoon | heavy | 5 | 5 | 1 | €5,543,617 | €615,986 | €15,588,428 |

The paired median includes failed companies at their stopping date. Avoiding insolvency can add years of earnings, so the difference includes survival effects. The fixed worlds support comparisons within each board. These are strategy counts, not probabilities for a human player.

### How critical is prevention?

- **Five years** — Aurel and Saltmere reached target unaided. Selective use improved profit for all ten strategies. Three reached the target.
- **Ten years** — Selective use raised target hits from one to five. Heavy spending reached the target only once.
- **Twenty years** — The top selective strategy was Highfold at €21.06 million. Two selective strategies and one heavy strategy met the target. Highfold missed the target by €51,764 without campaigns in the main comparison. A separate 0.18.0 no-campaign test used all four headquarters at 103%, 104%, 106%, 107%, 108% and 109% of standard opening prices. Of 24 additional no-campaign games, 14 qualified and three beat the target. Aurel at 104% earned €14,351,923, Highfold at 107% earned €14,683,959, Saltmere at 109% earned €16,679,642. Separate checks with the existing ranked stress runner covered fixed portfolios and annual price reviews. None of those variants cleared €14 million.

### Paired results by strategy

✓ denotes a qualifying score at or above target. ‡ denotes an ineligible finish, including an early failure. Unmarked figures are eligible scores below target.

| Board | Strategy | Off | Selective | Heavy |
|---|---|---:|---:|---:|
| The Founder | balanced | €136,305 | €974,375 | €709,671 |
| The Founder | fair | −€18,898 ‡ | €918,685 | €386,493 |
| The Founder | hold | €456,599 | €959,935 | €758,166 |
| The Founder | partners | −€2,359,285 ‡ | −€1,082,548 ‡ | −€1,087,264 ‡ |
| The Founder | Aurel | €1,465,345 ✓ | €2,187,197 ✓ | €1,101,274 ✓ |
| The Founder | Brennick | −€15,003 ‡ | €1,729,212 ✓ | €1,033,302 ✓ |
| The Founder | Highfold | −€327,906 ‡ | €289,523 | −€311,699 ‡ |
| The Founder | Saltmere | €1,188,225 ✓ | €1,710,137 ✓ | €1,343,357 ✓ |
| The Founder | mixed | −€596,729 ‡ | −€44,191 ‡ | −€695,135 ‡ |
| The Founder | motor | −€1,295,756 ‡ | −€1,088,466 ‡ | −€1,719,789 ‡ |
| The CEO | balanced | €2,438,943 | €4,333,582 | €1,609,671 |
| The CEO | fair | −€2,805,090 ‡ | €2,613,237 | −€2,255,961 ‡ |
| The CEO | hold | €6,017,687 | €7,176,316 ✓ | €4,471,671 |
| The CEO | partners | −€2,527,231 ‡ | −€2,637,607 ‡ | −€2,693,171 ‡ |
| The CEO | Aurel | €11,036,175 ✓ | €11,732,821 ✓ | €10,924,623 ✓ |
| The CEO | Brennick | −€2,998,282 ‡ | €9,323,027 ✓ | −€3,070,396 ‡ |
| The CEO | Highfold | €5,791,273 | €7,843,171 ✓ | €5,711,212 |
| The CEO | Saltmere | −€2,842,866 ‡ | €7,024,224 ✓ | €6,456,365 |
| The CEO | mixed | €3,992,368 | €4,675,301 | €5,868,705 |
| The CEO | motor | −€3,223,056 ‡ | −€3,273,171 ‡ | −€3,444,977 ‡ |
| The Tycoon | balanced | −€1,863,481 ‡ | €9,623,820 | −€2,159,768 ‡ |
| The Tycoon | fair | −€1,743,912 ‡ | €11,171,185 | −€1,902,557 ‡ |
| The Tycoon | hold | €3,778,984 | €11,828,459 | €13,944,659 |
| The Tycoon | partners | −€2,779,280 ‡ | −€2,606,170 ‡ | −€2,601,883 ‡ |
| The Tycoon | Aurel | −€2,151,300 ‡ | −€1,988,805 ‡ | −€2,107,577 ‡ |
| The Tycoon | Brennick | €12,942,264 | €14,734,164 ✓ | €13,996,838 |
| The Tycoon | Highfold | €13,948,236 | €21,064,536 ✓ | €15,588,428 ✓ |
| The Tycoon | Saltmere | −€2,736,649 ‡ | −€2,825,916 ‡ | €11,929,852 |
| The Tycoon | mixed | −€2,224,197 ‡ | €9,336,072 | €5,232,324 |
| The Tycoon | motor | €4,048,608 | €7,616,713 | −€2,378,481 ‡ |

The balanced and fair strategies use the existing simulation bots. Hold skips the third-year price cut. Partners accepts each offer when it arrives and gives extra weight to partner campaigns. The four named headquarters start with all lines, with prices at 110% of standard for five and ten years and 105% for twenty. Mixed opens car, travel, buildings and liability. Motor opens car and motorbike. Those six strategies skip the initial expansion cut and add a diversified investment rule. The balanced bot's later price reviews remain enabled.

Both prevention strategies review 25 initiatives every eight weeks and respect available cash above required capital, slots, and grant limits. Selective use chooses at most one standard-budget 16-week initiative per review, requiring projected savings of at least 1.3 times cost. Heavy use fills available slots with eight-week maximum-budget campaigns ranked by gross projected savings. Strategies differ in duration, frequency, selection and spending, so this comparison cannot isolate budget intensity alone. The bots do not optimise the new research tree.

## Sandbox stress tests

Each row uses four seeds (17, 93, 305 and 1479) over five years. Sandbox games do not qualify for ranked scores.

| Settings | Completed off / selective / heavy | Selective profit increases | Median change selective | Median change heavy |
|---|---:|---:|---:|---:|
| Standard | 2 / 2 / 2 | 4/4 | €129,092 | −€48,250 |
| Easy growth | 4 / 4 / 4 | 4/4 | €480,639 | €168,826 |
| Capital squeeze | 0 / 0 / 0 | 2/4 | €1,016 | −€19,164 |
| Catastrophe season | 0 / 0 / 0 | 2/4 | €46,056 | €63,193 |

Neither prevention strategy rescued the balanced bot under Capital squeeze or Catastrophe season. The failures argue for keeping liquidity management and reinsurance in the decision, especially when severe hazards weaken prevention.

## Partner contracts

The single-initiative trials below are the original 0.18.0 measurements. Each trial launched only once, so none exercised repeat fatigue.

Each contract was tested on its own across four seeds with a matched untreated book. The trial aligned offers at the end of year one and followed the next 365 days. No direct product was sold. Run-off contracts could still lose policies at renewal. Average savings and net estimates use the engine's model of avoided losses. Actual profit change compares the two companies at the end of the year.

| Partner | Initiative | Cost | Est. savings | Est. net | Actual profit change | Improvements |
|---|---|---:|---:|---:|---:|---:|
| LexAid | Dog Training Cashback | €13,651 | €1,683 | −€11,968 | −€9,596 | 0/4 |
| StudyGo | Call Before You Pay | €5,285 | €18,964 | €13,679 | €12,707 | 4/4 |
| Coast Guild | Stormproof Your Home | €3,079 | €19,769 | €16,690 | €6,443 | 4/4 |
| Veritas | Defensive Driving Academy | €1,768 | €34,144 | €32,376 | €22,346 | 4/4 |
| Harbour Mutual | Charge Safely | €3,557 | €6,136 | €2,578 | €515 | 2/4 |
| Velora | Double Lock Cashback | €8,319 | €140,746 | €132,427 | €150,730 | 4/4 |

Velora was the strongest use case. Double Lock Cashback improved profit in all four trials during a period of elevated theft. The same campaign was far less reliable on a broad direct book. LexAid's dog training grant was consistently uneconomic at the tested price. Compare projected net savings before subsidising a low-cost peril.

## All 56 initiatives

Each row averages four isolated, national, eight-week standard-budget trials after a one-year build-up of all eight direct products. Every seed used the same starting portfolio for the campaign and control. For these trials and the partner trials, the seeds were 36489, 91, 501 and 305. High initial cash and 20 claims handlers kept failures from censoring individual comparisons. These are effectiveness tests outside ranked play.

Of 224 direct trials, 165 had positive estimated net savings, while 104 actually improved one-year profit. Actual profit averaged −€19,810 relative to the control, against a modelled net benefit of €9,827. A single intervention on a broad portfolio was unreliable. A change to a sampled claim can change subsequent draws, renewals and the insured population. Large losses consequently move individual pairs in either direction. Modelled savings price the sampled exposure with and without the campaign before settlement. They exclude indirect costs, investment effects and customer growth. Four seeds per initiative are insufficient for a precise ranking, particularly for rare events and reputation campaigns.

| Initiative | Cost | Est. savings | Est. net | Actual profit change | Improvements |
|---|---:|---:|---:|---:|---:|
| Eyes on the Road | €1,461 | €15,490 | €14,029 | −€19,563 | 1/4 |
| Defensive Driving Academy | €2,601 | €91,500 | €88,899 | €40,365 | 3/4 |
| Winter Road Readiness | €8,718 | €95,126 | €86,408 | €38,523 | 3/4 |
| Repair That Chip | €3,422 | €7,090 | €3,668 | €7,651 | 3/4 |
| Protect Your Keys | €1,461 | €16,339 | €14,878 | −€13,883 | 3/4 |
| Vehicle Security Cashback | €9,498 | €54,063 | €44,565 | €54,958 | 4/4 |
| Ride to Be Seen | €860 | €5,114 | €4,254 | −€21,355 | 0/4 |
| Back on Two Wheels | €1,600 | €17,717 | €16,117 | −€26,093 | 1/4 |
| Protective Gear Grant | €4,785 | €23,470 | €18,684 | €23,029 | 4/4 |
| Lock It Twice | €860 | €3,158 | €2,298 | −€1,659 | 0/4 |
| Secure Parking Partnership | €3,060 | €13,419 | €10,359 | −€32,011 | 0/4 |
| Park Smart | €860 | €627 | −€233 | −€2,171 | 0/4 |
| Lock It or Lose It | €1,351 | €7,425 | €6,074 | −€28,998 | 0/4 |
| Double Lock Cashback | €5,420 | €56,338 | €50,918 | −€98,541 | 2/4 |
| Find My Bike | €7,708 | €77,042 | €69,334 | €25,132 | 3/4 |
| Safer Electric Cycling | €2,418 | €6,092 | €3,674 | −€23,352 | 3/4 |
| Free Safety Check | €4,253 | €6,012 | €1,758 | −€25,222 | 2/4 |
| Safe Stands | €7,835 | €852 | −€6,983 | −€36,509 | 0/4 |
| Travel Prepared | €1,676 | €2,378 | €702 | −€74,334 | 2/4 |
| Call Before You Pay | €3,852 | €10,721 | €6,869 | €4,459 | 4/4 |
| Healthy Holidays | €2,960 | €5,745 | €2,785 | −€99,938 | 1/4 |
| Book with Confidence | €2,960 | €2,642 | −€318 | −€103,537 | 0/4 |
| Flexible Booking Cashback | €5,176 | €4,676 | −€500 | −€1,488 | 2/4 |
| Keep Your Bags Close | €1,676 | €1,165 | −€511 | −€79,894 | 1/4 |
| Storm Ready Campsites | €735 | €1,917 | €1,182 | €672 | 3/4 |
| Anchor Down | €2,429 | €8,944 | €6,515 | €7,139 | 3/4 |
| Know Your Dimensions | €735 | €1,445 | €710 | −€15 | 1/4 |
| Caravan Manoeuvring Course | €1,392 | €7,690 | €6,298 | €5,180 | 3/4 |
| Secure Winter Storage | €2,815 | €2,979 | €164 | −€322 | 1/4 |
| Motorhome Recovery Programme | €3,435 | €5,013 | €1,578 | −€463 | 1/4 |
| Know Your Stopcock | €1,538 | €6,585 | €5,046 | €3,417 | 4/4 |
| Leak Detector Grant | €8,732 | €29,372 | €20,640 | €11,560 | 2/4 |
| Prevent Frozen Pipes | €2,731 | €8,869 | €6,139 | −€16,293 | 1/4 |
| Stormproof Your Home | €2,731 | €14,955 | €12,224 | €8,583 | 4/4 |
| Roof Inspection Subsidy | €16,018 | €40,473 | €24,455 | €13,413 | 3/4 |
| Early Warning Saves Homes | €8,020 | €41,058 | €33,038 | €23,257 | 4/4 |
| Make It Look Occupied | €2,042 | €6,528 | €4,486 | −€14,812 | 2/4 |
| Secure Home Cashback | €15,432 | €28,277 | €12,845 | −€76,199 | 2/4 |
| Register Your Valuables | €3,571 | €16,429 | €12,858 | −€9,576 | 3/4 |
| Protect What Matters | €2,042 | €4,296 | €2,254 | €5,884 | 4/4 |
| Water Alarm Giveaway | €6,409 | €13,106 | €6,696 | €9,479 | 4/4 |
| Charge Safely | €2,042 | €4,529 | €2,486 | −€34,291 | 0/4 |
| Think Before You DIY | €2,799 | €841 | −€1,959 | −€7,234 | 0/4 |
| Borrow with Care | €4,833 | €1,831 | −€3,001 | −€8,133 | 0/4 |
| A Safer Home for Visitors | €4,833 | €3,346 | −€1,486 | −€2,035 | 1/4 |
| Early Resolution Helpline | €6,099 | €3,737 | −€2,362 | −€912 | 1/4 |
| Responsible Pet Ownership | €2,799 | €412 | −€2,388 | −€2,614 | 0/4 |
| Dog Training Cashback | €2,776 | €292 | −€2,485 | −€2,651 | 0/4 |
| Prevention Starts at Home | €5,380 | €9,207 | €3,827 | −€21,484 | 2/4 |
| Safe Roads Valdoria | €13,022 | €33,594 | €20,572 | −€53,988 | 2/4 |
| Weather Ready | €3,316 | €11,454 | €8,138 | €5,026 | 4/4 |
| Neighbourhood Watch | €18,164 | €37,018 | €18,854 | −€20,504 | 2/4 |
| Your Insurance Explained | €33,210 | €0 | −€33,210 | −€55,483 | 0/4 |
| We're Here When It Matters | €33,210 | €0 | −€33,210 | €26,103 | 2/4 |
| Supporting Local Communities | €33,210 | €0 | −€33,210 | −€306,643 | 2/4 |
| Valdoria Safety Week | €33,210 | €48,087 | €14,877 | −€100,996 | 1/4 |

## Reproduction

Run these commands from the repository root with dependencies installed.

```powershell
npm run sim:prevention
npm run sim:prevention -- --timing
npm run sim:prevention -- --controls
npm run sim:initiatives
node --import tsx scripts/rankedStress.mjs 20 fixedcitymix fixedmix
node --import tsx scripts/rankedStress.mjs 20 fixedtrend fixedreview
```

The first four commands write results.json, timing.json, controls.json and trials.json under reports/prevention. The last two print independent no-campaign checks, each including the same fixed reference. The main comparison contains 90 ranked and 48 sandbox games. The additional price sweep and 248 isolated interventions are separate. No browser saves were used or submitted.
