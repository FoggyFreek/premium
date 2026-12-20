# Short selling in PREMIUM

Balance 0.24.0 · 48 ranked games · 16 strategies per board

## A simple way to play

Open Investments and choose **Short** on an equity sector you do not own. Check the fee and required margin for **One lot** or **Max**, then confirm the amount. **Cover** buys back one lot or whatever remains. **Exit** closes the position. Ranked orders share the existing 90-day lock. You can finish trading on the opening day and inspect positions throughout the lock.

For a strategy you can reproduce with those controls, hire one consultant and check the outlook every 90 days. The consultant must complete 30 days first. Take the weakest **Short** signal, using estimate plus uncertainty to break ties. Hold only one short. Keep it if it remains the weakest qualifying position and says Hold. Exit when the signal disappears or another qualifies in its place. Top bonds up with Max before opening the new short. Sit out when there is no signal.

| Short result after fees | Founder | CEO | Tycoon |
|---|---:|---:|---:|
| One lot | €14,979 | €22,460 | €33,218 |
| Max | €80,753 | €170,226 | €319,260 |

These three controls and two sets of three trading runs use the actual desk order sizes. The rows below use percentage targets for comparison. Numbers reflect the short positions alone, including borrowing and trading costs. Consultant payroll belongs to company expenses.

## What paid off

| Strategy | Founder | CEO | Tycoon |
|---|---:|---:|---:|
| Short only when expected annual return is negative | −€9K | €171K | −€1,586K |
| Follow Short signals at 4% per sector | €32K | €148K | €259K |
| Follow Short signals at 7.5% | €61K | €277K | €486K |
| Follow Short signals at 10% | €81K | €272K | €484K |
| Short forecasts below −2% over 90 days | €221K | €248K | €1,411K |
| Always short the two weakest forecasts | −€177K | −€1,390K | −€1,942K |
| Always short Fossil and Tech | −€870K | −€2,296K | −€5,415K |

A relatively weak sector can still appreciate. A year of borrowing costs 3% of exposure and every round trip costs roughly 0.8% at unchanged prices. The game's Short signal requires the forecast to remain negative after allowing for uncertainty and these expenses, plus sufficient cash. The −2% strategy ignores uncertainty. It earned the largest Tycoon short profit but suffered a €1.25M peak-to-trough loss along the way. Following the signal at 7.5% had a €130K drawdown. The permanent Fossil and Tech short suffered a €6.16M drawdown and 24 forced covers.

**Company profit tells a different story.** With bonds, two long sectors and one consultant, the 20-year company earned €35.28M. Adding selective shorts reduced that to €35.19M. In CEO the same change improved €13.56M to €13.71M. In Founder there was no qualifying short in that mix. Changes in capital, staffing, project budgets and subsequent game outcomes can also change underwriting. A difference in company profit does not isolate a trade's return.

## Risk and regulation

- A €100,000 short initially requires €60,000 margin and costs €400 to open. No sale proceeds become available for underwriting. A 10% price decline earns €10,000 before fees, a 10% rise loses €10,000. Cash settles with price moves. The investment ledger includes short gains and losses. Trading fees and daily borrowing lower underwriting profit.
- The opening limits are 10% of capital per short sector, 15% for all shorts and 35% for long and short equities combined. Long and short positions cannot coexist in the same sector. Bonds can only be bought. The game trims excess ranked exposure at the normal allocation checks.
- At each daily close a 25% price rise from average entry forces a buyback. A gap can cause a larger loss. If cash falls below required capital, positions close in sector order until the shortfall clears or none remain. Automatic covers can occur during the lock. Remaining shorts close at the end of the term.
- At 10% total short exposure the regulator watches more closely, raising the chance of an audit. Legal shorting creates no violation. All 42 legal runs qualified without sanctions. The permanent pair drew 15 audits in Tycoon versus two for bonds alone.
- Continuous insider access lost all six licences, including the three bonds-only controls. Founder lost its licence on day 578 with shorts and day 1,704 without. CEO lost it on day 1,126 in both runs and Tycoon on day 761 in both. The insider rule already generates evidence and affects investment returns, so this is a regulatory stress test.

## Reproduction

Run `node --import tsx scripts/rankedLab.mjs shorts`. It writes [the 48-row comparison](../../reports/shorts.csv) and [full run results](../../reports/rank-shorts.jsonl). Each term has one fixed world and one run per configuration. These outcomes do not establish an optimum for other worlds.

All companies use Highfold, Car, Home buildings, Home contents and Liability. Pricing, cover, research, development and active claims management follow the [four-product playbook](RANKED_PLAYBOOK.md). All target up to 40% bonds at 90-day intervals. The public, fixed and insider cases have no consultant. Forecast cases have one. Except for desk trades, the short target is 7.5% for each of up to two qualifying sectors unless specified. The mixed cases buy the two highest estimate-plus-uncertainty sectors at 10% each, starting with Health and Real estate before forecasts arrive. All orders remain subject to game limits.

In the CSV, gross, fees, borrow, net, drawdown and worstDay refer only to shorts. Calls counts daily forced closes for loss or liquidity, excluding routine trims and end-of-term settlement. Watched counts days closing above the scrutiny threshold. Audits includes final reviews. Profit includes the whole company. Early failures report only the days played.
