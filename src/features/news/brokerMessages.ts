import { world, type Game } from "../../engine/model";

type Topic =
  | "hello"
  | "pitch"
  | "direct"
  | "current"
  | "high"
  | "low"
  | "declined"
  | "lapsed"
  | "former"
  | "larger"
  | "smaller"
  | "returning";

type Contact = Record<Topic, string> & {
  name: string;
  timely: (g: Game, area: number) => boolean;
};

const contacts: Record<string, Contact> = {
  LexAid: {
    name: "Mara Vos",
    timely: (g) => g.queue.length > g.teams[1].count * g.p.capacity,
    hello:
      "Our members come to us with two questions. Am I liable? And who will help me? We can answer the second. Could you cover the first?",
    pitch:
      "A neighbour’s broken window can turn into a long argument. We help our members through the argument. Will you insure the damage?",
    direct:
      "You already offer liability cover. I’d like to pair it with the legal help our members get from us. Shall we compare terms?",
    current:
      "You have claims waiting. If you’d like us to handle our members’ claims ourselves, I’ve left that option in the proposal.",
    high: "Your reputation carries weight with me. I’d feel comfortable putting your name beside ours on a member’s policy.",
    low: "Our members will ask about your reputation. Before I recommend you, I’d like to know who will handle their claims.",
    declined:
      "You declined our last proposal. Fair enough. This time, could we start by deciding which responsibilities you want us to keep?",
    lapsed:
      "The last offer expired without a decision. I’ve put the closing date in writing again so we both know where we stand.",
    former:
      "We’ve shared responsibility for our members before. If we do it again, I’d like us to be clear about who takes the first call.",
    larger:
      "There are more policies here than in my last proposal. Please allow for the extra calls if you decide to handle claims yourself.",
    smaller:
      "I’m bringing you fewer policies than last time. Would a smaller commitment make it easier to agree on responsibilities?",
    returning:
      "I have another group of members looking for liability cover. May I put their case to you?",
  },
  StudyGo: {
    name: "Sam Meijer",
    timely: (g) => g.active.some((e) => e.kind === "epidemic" && e.end > g.day),
    hello:
      "A student books a trip, ticks a box and heads for the airport. We sort the cover at checkout. Want to be the insurer behind it?",
    pitch:
      "Picture a student buying a ticket on the bus to class. That’s how little time we get to arrange cover. We do the checks online. Are you in?",
    direct:
      "You’ve got travel cover. We’ve got students booking trips. Can we put the two together at checkout?",
    current:
      "The epidemic is disrupting travel. Take a close look at cancellations before you put a price on these student trips.",
    high: "With your reputation, I’d be happy to put your name on our checkout screen. Shall we talk student travel?",
    low: "Students can look up an insurer before the payment page loads. Your reputation gives me pause. How would you win them over?",
    declined:
      "You passed last time. Fancy another look? One thing hasn’t changed. We still make the call on who qualifies at checkout.",
    lapsed:
      "We ran out of time on the last batch of trips. Here’s the next one. Can you give me a yes or no before this window closes?",
    former:
      "We’ve done the checkout routine together before. Ready to cover another group of students?",
    larger:
      "Bigger batch of travel policies this time. Got room for a few more departures?",
    smaller:
      "Fewer policies than I sent over last time. Maybe this batch fits your travel plans a little better?",
    returning:
      "Another round of student trips, another chance to team up. We’ll take care of the online checks as usual.",
  },
  "Coast Guild": {
    name: "Iris de Wit",
    timely: (g, area) =>
      g.active.some(
        (e) => e.area === area && e.kind === "flood" && e.end > g.day,
      ),
    hello:
      "I look after the families who own these homes along the Saltmere coast. Would you be willing to insure them?",
    pitch:
      "When a roof goes, our members want someone local at the door. We can send our own adjusters. Could you provide the cover?",
    direct:
      "I see you insure homes already. How would you feel about taking on a stretch of the Saltmere coast?",
    current:
      "Saltmere is flooding. Before you decide, look at how many homes you’d be covering along the same stretch of coast.",
    high: "Your good name matters here. When a neighbour asks who stands behind the Guild’s cover, I’d be glad to mention you.",
    low: "It’s a small coast and people talk. With your reputation where it is, I’d prefer to keep our local adjusters involved.",
    declined:
      "I remember your answer last time. I hope you won’t mind me asking again on behalf of our homeowners.",
    lapsed:
      "We reached the closing date without hearing from you. I’m back with another group of homes, if you have time to look.",
    former:
      "You’ve looked after Guild homes before. Would you consider coming back to the coast?",
    larger:
      "There are more homes in this proposal than the last one. They’re still on the same coast, so do look at the map.",
    smaller:
      "I’m asking you to cover fewer homes this time. Even a small group here can share the same storm.",
    returning:
      "I’ve brought you another proposal from Saltmere. Our adjusters are available if you’d like a local hand with claims.",
  },
  Veritas: {
    name: "Leon Hart",
    timely: (g, area) =>
      g.active.some(
        (e) => e.area === area && e.kind === "pileup" && e.end > g.day,
      ),
    hello:
      "Brennick motor policies for sale. One purchase price, no ongoing commission. Interested?",
    pitch:
      "We’re selling our Brennick motor book outright. Our terms run to renewal. After that, you’ll need your own car product to keep the drivers.",
    direct:
      "You have a car product ready for renewals. I have a book of Brennick drivers to sell. Let’s talk price.",
    current:
      "There’s been a motorway pile-up in Brennick. Check your exposure there before bidding for more motor policies.",
    high: "Your reputation earns you a lower asking price against our standard terms. Check the figure.",
    low: "Your reputation puts a premium on the purchase price. Run the numbers before you commit.",
    declined:
      "You passed on the last sale. Different book, fresh price. Worth another calculation?",
    lapsed:
      "Our last sale window closed without an answer. The new figures are in the offer. The closing date is firm.",
    former:
      "You’ve bought a motor book from us before. Same arrangement. Our terms until renewal, then yours if the drivers stay.",
    larger:
      "More policies on the table than last time. Compare the price per driver before you compare the totals.",
    smaller:
      "Smaller motor book this round. Fewer policies to move across at renewal. Does the price work for you?",
    returning:
      "Another Brennick sale. I’d start with the claims figures and work back to what you can afford to pay.",
  },
  "Harbour Mutual": {
    name: "Nora Ellis",
    timely: (g) => g.active.some((e) => e.kind === "fire" && e.end > g.day),
    hello:
      "We’re looking for a new home for our contents policies. We’ll handle claims on our terms until each policy comes up for renewal.",
    pitch:
      "Moving insurers can be unsettling. We’ll keep answering claims on the old policies while you prepare for renewals. Could you take them on?",
    direct:
      "You already offer contents cover. That gives our customers somewhere to go when their Harbour policies come up for renewal.",
    current:
      "With a wildfire burning, I’m thinking about what it takes to replace a household’s belongings. Please check the fire risk before you decide.",
    high: "Handing over a customer takes trust. Your reputation makes that part a little easier for me.",
    low: "I’m uneasy about your reputation. We’ll be there for claims until renewal, but I need to think about what comes after.",
    declined:
      "You decided against taking our policies last time. Would you consider this group if we walked through the handover together?",
    lapsed:
      "Our last proposal closed without an answer. I’d be grateful for a decision this time, even if it’s a no.",
    former:
      "You’ve taken on our contents policies before. Could we arrange another handover, one renewal at a time?",
    larger:
      "There are more contents policies to hand over this time. We’ll keep settling claims on each one until its turn comes.",
    smaller:
      "This handover involves fewer policies than the last proposal. Would that leave you enough time to prepare for each renewal?",
    returning:
      "I have another set of contents policies to place. Could you look at what you’d offer these households when they renew?",
  },
  Velora: {
    name: "Ravi Smit",
    timely: (g) =>
      g.active.some(
        (e) => (e.kind === "theft" || e.kind === "spree") && e.end > g.day,
      ),
    hello:
      "We sell the bike, arrange the cover and handle the claim if it goes missing. Want to carry the risk for our e-bike riders?",
    pitch:
      "Customers want to ride out of the shop insured. My team makes the call at the counter and handles claims later. Can you back us?",
    direct:
      "You insure bikes already. Want a place at our checkout too? We’ll keep the sales and claims decisions in store.",
    current:
      "There’s a theft wave on. Before you take on our e-bikes, have a look at where you’re already exposed.",
    high: "I’d put your name beside our bikes in the shop window. You’ve earned that reputation. Want to talk cover?",
    low: "My staff have to stand behind the name on the policy. Your reputation could make that a hard sell. Take a look at our terms.",
    declined:
      "You said no last time. I’ll save you a question up front. We still handle both acceptance and claims. Interested?",
    lapsed:
      "The clock ran out on our last offer. I’ve got another batch of e-bike policies ready if you want a look.",
    former:
      "We’ve worked the same counter before. How about another run? We’ll take the customers and claims, you take the risk.",
    larger:
      "More e-bike policies than I brought you last time. How much room have you got for bikes on your books?",
    smaller:
      "A smaller batch of e-bike policies this time. Want to give us a test ride?",
    returning:
      "Back with another batch from the shops. Have a look at the claims record before you decide what our riders are worth to you.",
  },
};

// Read only information available when the proposal arrives. The contact never
// sees the underlying loss estimate or consumes a simulation random draw.
export function brokerMessage(g: Game, id: number) {
  const { name, line, area } = world.partners[id];
  const contact = contacts[name];
  const { previous, round, policies, reputation } = g.offers[id];
  const rep = reputation ?? g.rep;
  const reputationTopic = rep >= 75 ? "high" : rep <= 25 ? "low" : null;
  const direct = g.products[line] !== null;

  function choose(): Topic {
    const timely = contact.timely(g, area);
    if (timely && (!previous || name !== "LexAid")) return "current";
    if (!previous) {
      if (reputationTopic) return reputationTopic;
      if (direct) return "direct";
      if (round > 1) return "returning";
      return (g.seed + id) % 2 ? "hello" : "pitch";
    }
    const { outcome, streak } = previous;
    const history =
      outcome === "signed" || outcome === "ended" ? "former" : outcome;
    // A changed response gets acknowledged first. Repeated outcomes alternate
    // with other relevant talking points, including a change in book size.
    const topics: Topic[] = [history];
    if (timely) topics.push("current");
    if (reputationTopic) topics.push(reputationTopic);
    if (policies !== previous.policies)
      topics.push(policies > previous.policies ? "larger" : "smaller");
    if (direct) topics.push("direct");
    topics.push("returning");
    return topics[(streak - 1) % topics.length];
  }
  const topic = choose();
  return { contact: contact.name, message: contact[topic], topic };
}
