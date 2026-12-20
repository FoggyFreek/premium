# Partners and offers only

This records the original 0.22.0 balance. The current runner includes repeat proposals and performance reviews. See [the 0.23.0 results](PARTNER_MANAGEMENT.md) for updated commands and outcomes.

Balance 0.22.0 · 42 ranked runs across three fixed worlds and 48 five-year sandbox runs across 12 additional worlds.

**Extensive and Maximum prevention kept the lean Coast Guild company solvent through every ranked term. None of the 42 ranked runs earned a leaderboard place.** Buying all six books went bankrupt on days 1,649, 1,666 and 740 respectively. Dropping just the two run-off portfolios still led to three bankruptcies.

## Ranked results

Each column uses one fixed seed. Amounts are cumulative company profit after all costs, rounded to thousands. Bankruptcy ends the run early, so compare survival first.

| Policy | Founder · 5 years | CEO · 10 years | Tycoon · 20 years |
|---|---:|---:|---:|
| Buy all, no campaigns | Bankrupt | Bankrupt | Bankrupt |
| Screen ongoing offers, no campaigns | −€1,249k | Bankrupt | Bankrupt |
| Screen ongoing offers, Extensive | −€884k | Bankrupt | Bankrupt |
| Coast Guild lean, no campaigns | −€619k | −€1,009k | Bankrupt day 7,192 |
| Coast Guild lean, Extensive | −€291k | −€680k | −€3,448k |
| Coast Guild lean, Maximum | −€273k | −€443k | −€3,651k |

Founder illustrates the trade-off. Against the same lean book with no campaigns, Maximum reduced incurred claims by €468k. Premium fell €29k and costs increased €92k, leaving a €347k improvement. The company still spent €1.68M against €1.41M of premium left after claims. In Tycoon, Extensive finished with only 285 policies and minimum daily closing solvency of 133.5%. Maximum fell to 113.6%.

## How to play the strongest tested strategy

1. Open in Highfold. Leave direct products, investments, research and reinsurance alone. Choose the first response to each event. Use a temporary analyst from day 112, reviewed fortnightly. In the lean variant there are no permanent hires. This assumes the engine's default underwriting rules and delegated claims handling.
2. Analyse Coast Guild when it arrives on day 121. Include the optional claims service. Sign only if the analyst's estimated loss ratio plus 13% commission plus one third of purchase price divided by annual premium is below 95%. This is a screening heuristic before shared costs. Decline all other books in this concentrated strategy. Without a direct product, Veritas and Harbour Mutual lose their customers at renewal.
3. Every 56 days, compare live 16-week prevention quotes aimed specifically at that partner and line. Require projected savings of at least 1.3 times total cost and enough cash above required capital. Start at most one eligible campaign with the highest projected net saving. Use a €50k grant cap. Roof Inspection Subsidy, Early Warning Saves Homes and Leak Detector Grant were the first three Extensive launches in each ranked world, in varying order.
4. Maximum performed best over five and ten years. Extensive preserved more capital over twenty. These choices were identified after seeing the ranked outcomes. Neither budget reliably covers overhead.

## Additional five-year worlds

Seeds 4101–4112 use standard sandbox settings. Seven offers passed the screen. The other five companies earned no premiums and still paid overhead. This is a material weakness of relying on one offer.

| Campaign policy | Mean profit, all 12 | Mean profit, seven signed | Mean campaign spend, seven signed |
|---|---:|---:|---:|
| Off | −€1,019,577 | −€1,047,685 | €0 |
| Modest every 112 days | −€842,507 | −€744,136 | €53,520 |
| Extensive | −€712,971 | −€522,074 | €157,570 |
| Maximum | −€705,999 | −€510,122 | €168,609 |

Both higher budgets improved all seven signed worlds versus no campaigns. Only seed 4106 became profitable, reaching €387,247 on Maximum. Extensive reduced mean claims by €729k versus no campaigns, with €55k less premium and €149k more costs. The €526k mean improvement measures the whole simulated strategy. Changes in renewals and subsequent random events can affect the comparison. Planner savings are estimates and are never added to profit.

## Reproduce

Run from the repository root with Node and tsx. Each command writes one JSON file per scenario under reports/partners. The accompanying summary.csv contains the 90 original outcomes. The runner checks daily for direct products or non-partner contracts and checks the final investment ledger.

~~~powershell
node --import tsx scripts/partnerTrials.mjs all,renew,screen off
node --import tsx scripts/partnerTrials.mjs screen select,push,strong
node --import tsx scripts/partnerTrials.mjs lean,coast off,select,double
node --import tsx scripts/partnerTrials.mjs lean strong,max
node --import tsx scripts/partnerTrials.mjs lean off,select,strong,max 4101,4102,4103,4104,4105,4106,4107,4108,4109,4110,4111,4112
~~~

All strategies request all available partner services. The broad strategies use one customer service employee and add a claims handler when needed. The renew variant buys every ongoing book. The screen variant analyses all ongoing books and applies the same 95% test with each partner's commission. The coast variant adds a customer service employee to lean. The select and push modes use Modest quotes every 112 days with €10k grant caps. Push relaxes the savings gate to any positive gross saving. Double uses the select gate every 56 days. Strong and max denote Extensive and Maximum. The broad and lean comparisons change staffing as well as portfolio selection. Use within-strategy comparisons to assess campaign effects.

