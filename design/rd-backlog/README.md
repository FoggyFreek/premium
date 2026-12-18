# Continuous R&D for PREMIUM

**Design proposal.** Let players plan a sequence once, then return when their priorities change. A quarter ending, a failed check or an empty backlog never requires a response. Keep quarterly impact reporting.

## Try it

Run `node design/rd-backlog/build.mjs` from the repository root after installing the project dependencies. Open `reports/rd-backlog.html` directly in a desktop browser. It works offline. The prototype uses an isolated sample company and cannot read or change your saved games.

| Preview | What to try |
| --- | --- |
| Current UI | Compare the existing paused Q2 roadmap and quarter budget with Backlog. This view is read-only. |
| Backlog | Add Instant settlement behind Digital claims intake and Fraud databank. Raise staffing from four to five. Move or replace Security baseline, then advance time. |
| Setback | See the same company four weeks later. Advance two weeks to complete rework, then advance one day to see the next fee charged. |
| Low cash | Move Security baseline above Customer portal and advance a day. The affordable project starts. |
| Maintenance | Add the Policy administration sprint. Advance three weeks and two days. Debt falls from 48 to 18. Queue another sprint or let the team handle routine maintenance. |

The preview controls step through simulated days. Navigation, speed and other management screens are illustrative. Only development advances, with fixed skill, immediate staffing changes, payroll, start fees and upkeep. The Setback example scripts one failure. Other checks succeed so the comparison is repeatable. Switching scenarios resets edits.

## What changes for the player

**One active project.** The top panel shows actual work completed, remaining weeks, estimated delivery date and the fee already paid. Alongside it, each queued row shows its own duration, cumulative delivery time from today and future start fee. Keep the system trees and inspector. Show a queue position on each scheduled project, with an explicit link back to its row.

**Editable until start.** Adding work authorizes automatic starts. No charge, reservation or separate confirmation at queue time. Reorder, replace or remove queued projects freely while their prerequisites remain valid. Selecting a distant goal previews missing prerequisites in order, total fees and final ETA. Add the entire chain in one action. Include each shared prerequisite once, even across systems. Explain which dependent must move or be removed before an edit. Never silently remove related work.

**Start and handoff.** On the next development day with capacity, check that the head is still eligible and affordable. Charge its project fee once and lock that item. Apply benefits on delivery. The next item can start on the following day. If an item starts while its inspector is open, reject stale edits by ID and show the new state.

**Idle and blocked teams.** With no developers, retain the queue and work earned, hide the ETA and charge no new fee. During a cyber outage respect the existing development stop and account for known recovery time. With insufficient cash show the shortfall, keep the order and retry daily. Allow moving affordable work forward. Use a sidebar badge and one news item on entering a blocked state. No modal or automatic spending on a different project.

## Time, cost and risk

- Reuse daily Product & ICT output, including skill, onboarding, sickness, morale, office and outage modifiers. Velocity is seven times today's output in developer-weeks. Backlog length never creates overtime or lowers delivery odds. Retire the 130% booking limit.
- For each item, divide remaining developer-weeks by current daily output, round up to whole days, then accumulate across items. Apply known effort reductions in order. Display weeks to one decimal place. Recalculate after staffing changes, interruptions and deliveries. Label estimates as conditional on today's capacity, sufficient cash and no new setbacks.
- At standard settings four healthy developers at skill three produce 1.53 developer-weeks a week. Six developer-weeks remaining take 28 days. A fifth fully productive developer brings this to 22 days. Existing payroll continues daily, including during rework and idle time. Show weekly payroll separately from future fees. Keep existing upkeep on delivery and show projected solvency after the next charge in the production inspector.
- Make one seeded check at planned completion. Retain skill, relevant experts, debt, difficulty and delivered upgrades at neutral booking. A failed check keeps the team on that project for rework, then delivers automatically. No new fee, retry click, extra debt penalty or repeated failure roll. Count down only while development is possible. Notify once and shift all later ETAs.

| Proposed setback by original effort | Delay |
| --- | --- |
| Up to 10 developer-weeks | 1 week |
| 11–24 developer-weeks | 2 weeks |
| 25 or more developer-weeks | 3 weeks |

## Maintenance sprints

Offer **Maintenance sprint** beside the debt gauge in each of the four systems. Reuse the existing refactor IDs and values. A sprint requires 5 developer-weeks and €25,000 on start. It removes up to 30 debt from the selected system and adds 3 quality, with no recurring upkeep. Show the before and after debt at current levels. Use the same queue, capacity, check and delay rules as projects. Allow one outstanding sprint per system and allow repeats after delivery.

Routine maintenance remains automatic when the team has no runnable work. Spend spare output on the most indebted system first at the existing rate of 3 debt per developer-week. A targeted sprint trades development time and money for control over which system improves. Only the system actively being worked on gets protection from normal debt growth.

## Implementation and verification

1. Preserve the existing daily development stage and quarterly reporting. Remove both roadmap clock gates, the forced notice and the due badge. Update the guide, achievement, finance preview, journal, bots and workforce load. Keep other pause reasons intact.
2. Persist ordered IDs, active effort, payment status, remaining rework and delivery history. Validate queue edits in the engine and log them through dispatch. Keep previews free of draws. Version the new rules for replay. Let a previously paid roadmap settle once under its original rules before switching an existing save. Replay older exports with the old schedule and RNG order.
3. Check fixed seeds across quarter and year boundaries, plain and compressed saves, mid-rework restores, cross-system dependencies, insufficient cash, staff loss, outages, sprint repeats, charge timing and replay. Verify no R&D pause at every speed.
4. Before shipping, compare identical seeds and staffing policies for delivery dates, effective spend, debt, outage days and ranked scores. Earlier unlocks and guaranteed delivery after rework may improve earnings. Tune the proposed delay tiers with those results, bump the balance version and record evidence in the balance changelog.
