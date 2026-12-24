# Partner deals

[Desktop mockups](PARTNER_DEALS.html) · [Player guide](PLAYING.md#partners-and-reviews)

## What the player decides

Before buying a book, open **Negotiate purchase** from the offer. Keep the services and track record available. Compare the seller’s premium-weighted loss ratio with the analyst’s estimate, if available. A worse forecast gives a credible reason to bid lower. You can also negotiate without an analyst. Signing the standing price is always a separate decision, even if the partner accepts a bid.

Every 365 days from signing, a continuing distributor offers another year. Veritas and Harbour Mutual sell their books outright, so they have no ongoing mandate to renew. Open the renewal above the optional analyst review. Show the exact agreement dates, earned premium, reported claims, commission, contribution before other costs and loss ratio. Freeze the figures while the player decides. Keep the old terms in force during a 30-day response window. The next anniversary stays fixed.

Negotiate distribution, acceptance and claims handling at purchase and renewal. Show a separate slider for each applicable fee, including required services. The purchase price appears only on the first deal. Send all proposed cuts together. A partner that accepts the package locks the selected services and the rates until signing. The annual savings estimate uses opening premium at purchase and the last full year’s earned premium at renewal.

Signed commission cuts carry forward. The annual distribution adjustment is one percentage point below normal above 80% losses, one above normal below 60%, and zero otherwise. Replace last year’s adjustment to avoid stacking the same change each year. Issued terms stay in force until the individual policy renews.

## Two chances

Offer a reduction in whole percentages of each asking amount. Add the price cut and twice each commission cut when evaluating a submitted bid. A 3% price cut and a 2% cut to a 10% distribution fee propose 9.80% commission and weigh as much as a 7% price cut. A refusal leaves the whole standing offer available. Two refusals leave only sign or decline. Editing a draft never spends an attempt.

Happiness starts at 75. Modest bids cost a little goodwill, deep cuts cost more. The tolerance for a discount increases with happiness and with adverse evidence (analyst gap or high annual losses). At 20 or below the partner withdraws immediately. Signing restores some goodwill for next year. A missed renewal drops happiness to zero. A withdrawal, explicit termination or missed renewal stops sales, expires pending referrals and lets current customers leave at their own renewal. Open claims keep their original treatment.

Reputation is locked when each negotiation opens. Below 30, the partner refuses all counterbids. Otherwise, each five reputation points above or below 50 shifts the acceptable discount by roughly one point. Start with one discount point per eight happiness points. Add up to 15 more for an analyst forecast above reported losses or a renewal loss ratio above 70%. Without an analyst, the seller’s record gives no extra leverage. Never reveal the true underlying losses.

## Product changes and reminders

The partner proposes one additional applicable measure at renewal while there are still undiscovered options. It never imposes a whole-segment exclusion. Signing unlocks the partner’s discovery on its own product. The player can also require any combination of measures already unlocked for the same product line and revise these requirements next year. List each with its relevant peril, effect and cost. Apply changes to future sales and renewals. Keep issued policies and pending quotes unchanged.

Give the negotiation its own panel. Show current happiness, reputation and remaining attempts. Only financial figures change as the player edits. Keep the partner's reaction private until submission, including the risk of withdrawal. Never change the submit button's appearance based on the partner's likely reaction. Paid analyst reviews and pricing plans remain available separately.

In the reaction card, pair the actual outcome with one short quote from the partner. Distinguish an accepted bid from a signed purchase or renewal, and a refusal from a withdrawal. A missed deadline or a player decision to walk away gets its own reply. Vary wording by partner, proposal, year and attempt. Reopening the same deal keeps the same quote. Show no reply to a draft.

## Deadlines

Announce renewals through the offer notification and partner list. Respect muted offers. Show the same last day to sign in the Daily Paper, offer details and negotiation panel. A purchase stays open for `offerValid` days (120 by default) and a renewal for 30 days, counting the opening day. A counterbid leaves the deadline unchanged.

[`offerExpiry`](../src/engine/partnerDeals.ts) returns the first day the partner rejects both bids and signatures. Subtract one when displaying the deadline. For example, a renewal offered on day 366 expires on day 396. Show day 395 as the last day to sign.

Keep the consequence visible on the deal. Use deterministic decisions with no random draws. Save the standing offer, bids, happiness, anniversary figures and partner measures. Verify both languages, replay through two anniversaries and [test expiry without a browser](../tests/partnerDeals.test.ts).
