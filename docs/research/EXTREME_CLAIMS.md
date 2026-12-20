# Extreme claims · The claims interview

At most once every 183 game days, a large claim reaches your desk in **Claims & fraud**. You have time for three questions. Can you tell a missing receipt from a fabricated loss? Pay the claim or send a reasoned refusal. Two or three weeks later, the same customer may come back with a ruling from the Valdoria Disputes Board.

## Current rules in 0.28.0

The [catalogue](../../src/config/interviewScenes.ts) covers all 24 product and peril combinations. Each has two openings. The [generator](../../src/engine/interviewStory.ts) alternates them on repeat visits and rotates six disputes over paperwork across the company. One-off public incidents with confirmed losses stay in ordinary handling.

The same opening, missing documents, questions and investigator hint can lead to either finding. Two routes let you compare a customer statement with an independent record. For example, a workshop fitted frame G-618, and a camera shows the chain for G-618 being cut. If the workshop instead fitted G-681 and that bike left with its owner, the same footage undermines the claim. The risk score and explanation appear when the file closes.

The [closed file](../../src/engine/interviewImpact.ts) carries one year of product effects. Verified grants build loyalty. Citing a checked record when catching fraud improves automatic detection. Paid fraud weakens detection. Wrongful refusals hurt renewals even without an appeal, and a second within two years brings greater regulatory scrutiny. See the [playing guide](../PLAYING.md#interview-a-claimant) for magnitudes and the [balance trials](../BALANCE_CHANGELOG.md#0280--claim-interviews) for results.

## Original design for 0.27.0

The example and proposals below describe the first iteration. Existing ranked campaigns and old replays retain the [original stories](../../src/config/claimStories.ts). Existing interview-enabled sandbox companies adopt the new rules for new reports from the next day. Open files keep their original evidence and consequences.

The interview is a decision about a claim the company already owes or suspects. It uses the policy sold, the loss the simulation generated and the money already reserved. The Board is fictional. Question counts, selection odds and sanctions below are starting values for playtesting.

## What playing one feels like

### Case #1842 · The second frame

**Bike / e-bike · Cargo bike · Theft · €6,300 at stake**

> “I locked it in the station cage just before eight. When I got back at six, the chain was on the floor. I bought the bike from North Quay Cycles. They shut last winter. I’ve looked everywhere for the receipt.”

| What the player can see | File at intake |
|---|---|
| Issued cover | 80% of the eligible loss, then €100 deductible. Waiting period served. |
| Requirements | Registered frame and proof of purchase. A receipt **or valuation report** qualifies. |
| Amount | €8,000 reported value × 80% − €100 = **€6,300** |
| Registration | Frame C-481. The customer wrote C-418 on the theft form. |
| Attachments | Photo of a cut chain. No receipt or valuation attached. |

The two frame numbers appear side by side. The player can ask about **the morning journey**, **the missing receipt**, **the frame number** or **the broken chain**. Each answer adds a source to the file. Here is one route through two possible versions of the case. A player sees just one column.

| Player spends one question per row | A genuine theft | A fabricated theft |
|---|---|---|
| **Why does the form say C-418?** | “I copied it off the old service card. The frame cracked last spring. They replaced it under warranty.” | “I copied it off the old service card. The frame cracked last spring. They replaced it under warranty.” |
| **Who else valued the bike?** | “The cargo-bike club did, for their lending scheme.” The club sends a signed €8,000 valuation of C-481, dated last month. | The club sends the same valuation. It establishes last month’s value and ownership. |
| **Follow up with the workshop about the replacement.** | The warranty record links C-418 to C-481. This morning the workshop’s mobile mechanic logged a brake adjustment on C-481 at the station cage. | The warranty record links both numbers. A later work order places C-481 in the workshop overnight. The mechanic scanned it there at opening and again at noon. Its owner collected it at 17:20. |
| **Decision** | **Grant €6,300.** The valuation satisfies the policy. The repair explains the number on the form. | **Reject · Incident contradicted.** Cite the custody record. The insured bike could not have been parked at the station all day. |

The first answer unlocks the workshop check. There’s also a route through **the morning journey**. “I used the staffed entrance. The attendant helped me through the wide gate.” Spend a second turn checking the gate camera. In one version it shows the attendant scanning C-481, then someone else cutting its chain that afternoon. In the other, the customer walks in carrying the cut chain and takes the submitted photo beside an empty rack. The third turn can still secure the valuation. Asking about the photo alone yields no time or location data.

Suppose you refused the genuine claim because there was no receipt. Eighteen days later a **Live news** item opens the original file with your refusal beside the Board’s finding.

> **Refusal overturned · #1842**
>
> “Your policy accepts a valuation. The club identified the registered frame and the workshop confirmed the replacement. You required a receipt your own wording did not require.”
>
> Claim paid **€6,300** · Fine **€3,150** · Cash out **€9,450** before reinsurance · Reputation **−2** at default settings

If you never obtained the valuation, the ruling instead says the customer supplied it during review. It distinguishes evidence you overlooked from evidence you never saw.

## Which claims reach the desk

1. Use [the existing loss calculation](../../src/engine/claims.ts). Select only a positive, in-house loss on an in-force policy for a line currently offered by the player. A partner-sourced policy qualifies if the company handles its claims. Delegated settlement and instant payment keep priority. An incident or regional hazard retains its original identity.
2. A claim is extreme when its **payable amount is at least three times the line’s configured base severity**. This gives a specialist bike insurer a chance to see a case. At the current €1,525 bike baseline the threshold is €4,575. Require a compatible story for the actual segment, peril, terms, amount and event.
3. Give each eligible report a seeded 20% chance in normal filing order. Take the first success. Never reroll the fraud finding to meet a quota. If a valid story cannot be built, leave the claim in normal processing.
4. **Enforce a company-wide rolling minimum of 183 days between openings.** An interview on day 300 makes day 483 the next possible opening. Apply the limit across products, partners, years, renewals and reloads. Start it on presentation, regardless of verdict. Discard skipped opportunities. No waiting list, guaranteed event or catch-up roll. A Board ruling uses no new slot.
5. Skip year-closing days so the player can act before the report locks, and require at least 21 days left in the campaign. Ordinary handling continues on skipped days. If the company fails early, preserve outstanding reserves in the closing figures and stop scheduling interactions.

## How the interview works

**Arrival.** Stop the browser clock after the reporting day, even at top speed. Finish any mandatory audit or emergency first. Show one headline with product, town, amount and **Review claim**. The player can inspect the rest of the company while paused. Returning to the file preserves every answer. No real-time countdown or saved routine response.

**Read.** Keep the issued wording, payout calculation and customer’s account visible beside the transcript. On compact screens stack them with a collapsible policy summary and sticky question count and verdict controls. Use the existing risk score as a fallible lead when screening is online. Hide it during outages. Never label an answer as a lie.

**Ask.** Offer four short, case-specific questions about time, proof, identity or cause. Each new question or independent check costs one of three turns. An answer can unlock a targeted follow-up. Preview the source being contacted and the cost before spending a turn. Already revealed documents and testimony are free to reread. No free-text matching. Label sources and highlight exact mismatches in words as well as colour. Support keyboard navigation and announce newly revealed evidence.

**Use staff.** With effective [fraud investigator skill](../../src/engine/model.ts) of at least four, show one free lead at intake, for example “Compare the frame on the valuation with the registration.” Pin skill and screening availability when the case opens. Training, sickness and workload can affect the hint. Every case remains solvable without it. Existing prevention measures and fraud research still affect which losses occur.

**Decide.** Grant at any time or reject citing one visible document, statement or missing requirement and a reason such as *required proof missing*, *wrong insured object* or *incident contradicted*. Offer only reasons relevant to that policy and evidence. A weak reason is allowed. Show the quoted term, proposed response, amount at risk and possible appeal consequences before confirmation. No partial payments, paid shortcut to reveal truth or second attempt.

**Learn.** Link the response from **Recent decisions**. Keep the case accessible by ID even if routine settlements push it out of that list. Once final, show the decisive source, which questions revealed it, any missed route and the actual financial effect. A refusal that passes without appeal reads **Closed without challenge**. During the review window show only **Refused · review window open**.

## Build the story from facts

Use authored text fragments and a small set of evidence records, generated locally. A case contains one fixed account of what happened, one customer statement, and records the player may uncover. Write the facts first. Derive dates, identifiers, amounts, answers and the eventual ruling from those same facts.

- **Freeze the policy at report.** Copy the issued terms from `g.contracts`, segment, start and renewal dates, applicable [measures and perils](../../src/config/risks.json), location, peril, hazard and book. Preserve the pre-cover loss from the existing calculation for display and reconcile rounding to the filed amount. Repricing, withdrawing a product or losing the customer cannot rewrite the file.
- **Fix the answer.** Use the claim’s hidden fraud finding. Genuine versions establish an eligible loss and can satisfy every applicable requirement. Fraudulent versions establish a material falsehood that defeats the whole claim. Skip templates that would support only a partial reduction. Do not invent exclusions, turn a risk modifier into a contractual obligation, or undo the engine’s waiting-period check.
- **Vary the evidence.** Each template defines compatible facts, plausible discrepancies, source records, prerequisite questions and the decisive finding. Vary which discrepancy matters. Include truthful customers who correct themselves and smooth, well-documented false accounts. Keep names, tone, answer length and question order independent of guilt. Avoid demographic clues. Tie the motive and records to the fraud type where relevant.
- **Guarantee a fair path.** For each version, require two routes to a defensible decision within three questions, including any required proof. Supply a visible lead for each route. Reject impossible chronologies, answers referring to unseen evidence, implausible amounts and conflicts with a known event. Missing paperwork alone never proves fabrication.

### First story set

Start with one paired scenario per product. Other perils keep standard handling until their own evidence paths exist. These examples describe the decisive check. The player has to discover it.

| Product and peril | Opening doubt | Evidence supporting payment | Evidence supporting refusal |
|---|---|---|---|
| Car · Collision | Tow slip predates the reported crash | Dispatcher recorded the booking in a different time zone | Dated inspection shows the identical damage before cover began |
| Motorbike / moped · Theft | Both keys are still at home | Loading-bay footage shows the bike lifted into a van | Signed handover and the buyer’s records show a sale before the alleged theft |
| Bike / e-bike · Theft | Two frame numbers | Warranty replacement and station service record | Workshop had custody during the alleged theft |
| Travel · Cancellation | Booking appears to have been refunded | The refund covers only airport taxes. The claim excludes them | Airline and bank confirm a full refund for those same tickets |
| Caravan / camper · Storm | Campsite says the pitch was empty | Warden moved the caravan to another pitch before the storm | Storage records and photos place it under cover elsewhere with the same old damage |
| Home buildings · Water | A plumber visited before the reported leak | Earlier job concerned a different pipe. Meter data dates the new rupture | Earlier completion photos match the submitted damage and repairs exactly |
| Home contents · Burglary | No broken window or damaged lock | Building footage shows entry with a stolen key and removal of the goods | The serial numbers match goods sold by the claimant before the break-in |
| Liability · Property damage | Two unusually similar invoices | Contractor reissued one estimate with corrected billing details | Contractor confirms the only job was at another address for someone else |

## Settlement and external disputes

Keep the original reserve and treaty notification open for **every** refusal. A seeded review date falls 14–21 days after the decision. Until then the financial statements, status and notifications look the same for all refusals. The customer has received a response, so the file leaves the handlers’ workload and accrues no backlog fees. No extra intervention is needed.

| Verdict and finding | Final outcome |
|---|---|
| Grant a genuine claim | Pay the filed amount now. Apply normal prompt service effects. |
| Grant a fabricated claim | Pay the filed amount now. Show the missed evidence in the debrief. No fraud saving or clawback. |
| Reject a fabricated claim | Close unpaid on the review date. Record fraud caught and the amount saved once. |
| Reject a genuine claim, no escalation | Close unpaid on the review date. Log one complaint and poor service. The debrief explains the error. No Board fine. |
| Reject a genuine claim, escalated | The Board overturns the decision on the review date. Pay the filed amount, charge a fine and publish the finding. Apply one complaint, poor service and the Board reputation penalty. |

**Proposed balance.** A wrongfully refused customer escalates with 75% probability. The Board orders full payment plus a fine of 50% of the refused amount, rounded to euros. Apply the standard complaint effect once (currently −0.3) and an additional −1.7 reputation for a public ruling. Respect reputation limits. Do not also apply a routine late-payment penalty or count a mistaken interview decision as deliberate misconduct in the licence audit. Complaints still feed existing regulatory scrutiny.

For the €6,300 example, refusing a valid claim costs an expected €7,087.50 before reinsurance and service effects, versus €6,300 to grant. Rejecting everything should be expensive even before lost sales. Check that expectation again under heavy reinsurance and across real portfolios. The Board’s arrival and the written reason are the consequence of the earlier decision. There is no second trial.

## Fit with the simulation

- **One claim, one reserve.** After normal reporting and treaty notification, route the selected claim into a single open case slot instead of the ordinary queue. Include it once in [required capital](../../src/engine/model.ts), [quarterly outstanding losses](../../src/engine/impact.ts), open totals and relevant map details. Keep it out of automatic handlers, the ordinary Pay/Investigate action and overdue calculations. [Data room](../../src/engine/analytics.ts), partner grades and prevention statistics keep the one original report.
- **Close once.** Share the payment, [reserve release](../../src/engine/performance.ts), recovery and impact bookkeeping in [settlement](../../src/engine/actions.ts). Explicit verdicts bypass automatic flags, abusive refusal rolls and hidden payout reductions. Settle [reinsurance](../../src/engine/reinsurance.ts) once using the original treaty year, event and covered share. Charge the fine separately via `cost` under [regulatory fines](../../src/engine/statement.ts). No recovery on fines. A December refusal overturned in January releases December’s reserve against January’s payment. Only the fine and applicable recoveries affect January’s net result for that case.
- **Seed and persist.** Use independent, versioned hashes of campaign seed, report day and claim ID with separate keys for selection, story, wording, review day and appeal. Never draw from live simulation streams for the interview. Save the frozen facts, version, question order, responses, verdict, citation, review outcome, due day and last opening day. Generate the potential ruling before the first question. Opening, reordering questions and reloading cannot reroll it.
- **Actions and clock.** Send `askClaim` and `decideClaim` through [dispatch](../../src/stores/game.ts), validate IDs, prerequisites, budget, citation and state in the engine, and describe actions in the [journal](../../src/engine/journal.ts). Stop both clock entry and fast-forward when a decision is due. For unattended simulations that advance with no verdict, grant at the start of the next tick before advancing the date. Bots can submit normal actions first. Process due reviews after day setup and before monthly checks, solvency and year close. Preserve existing stage order.
- **Keep the answer private during play.** Project only revealed evidence into the interview, news, journal, map fraud overlay and history. No fraud label, audit finding or pending appeal flag before closure. Give old saves and [telemetry replays](../../src/engine/replay.ts) without the feature version their original rules. Store the version in new campaigns, company archives and exports. Bump the ranked balance version and document measured results when the simulation ships.

## Acceptance and playtesting

1. With fixed seeds, check no sales, withdrawn lines, delegated and instant claims, one-product books, multiple same-day losses and a catastrophe. Force selection on days 300, 482 and 483. Only 300 and 483 can open, including after reload.
2. Enumerate question paths for both versions of each story. Verify proof alternatives, two solvable routes, consistent transcripts in either order and no repeat charges. Reject stale actions, fabricated citations and double settlement. Test with zero staff and during an outage.
3. Replay each outcome through a quarter and year boundary. Check reserves, cash, paid and incurred totals, treaty credit, complaints, fines, reputation, early failure and final scoring. Round-trip plain and compressed saves mid-interview and mid-review. Compare with uninterrupted play and telemetry replay.
4. Exercise desktop and compact layouts, keyboard-only play, a simultaneous emergency, maximum speed, and a ruling after the ordinary history list has rolled over.
5. Compare ordinary handling, always granting, always rejecting and evidence-based decisions on the same seeds and settings. Track interviews per company-year, product mix, fraud share, wrongful refusals, Board cases, net cost after recoveries, solvency and time spent. Tune selection and evidence quality if cases become predictable. Keep the 183-day floor fixed.
