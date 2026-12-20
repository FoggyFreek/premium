import { world } from "../../engine/model";
import { translator } from "../../lib/i18n";
import { useGame } from "../../stores/game";

const tr = translator("partners");
const reactions = {
  accepted: {
    title: "Counterbid accepted · Ready to sign",
    lines: [
      "We can work with those terms.",
      "You’ve got our agreement. Shall we sign?",
      "That works for us. Over to you.",
    ],
  },
  refused: {
    title: "Counterbid refused · Offer unchanged",
    lines: [
      "Our original offer stands.",
      "We can’t agree to that cut.",
      "We’ll stick with our figures.",
    ],
  },
  signed: {
    title: "Portfolio purchased",
    lines: [
      "The portfolio is yours. Look after our customers.",
      "All signed. We’ll arrange the handover.",
      "It’s a deal. Welcome aboard.",
    ],
  },
  renewed: {
    title: "Agreement renewed",
    lines: [
      "Good to have another year together.",
      "We’re staying with you for another year.",
      "Let’s build on last year’s work.",
    ],
  },
  withdrawn: {
    title: "Offer withdrawn",
    lines: [
      "We’re too far apart. We’ll take our book elsewhere.",
      "That’s as far as we go. We’re pulling the offer.",
      "Those terms end the discussion for us.",
    ],
  },
  missed: {
    title: "Renewal missed",
    lines: [
      "We didn’t hear back, so we signed elsewhere.",
      "The deadline passed. We’ve moved our portfolio.",
      "We couldn’t wait any longer. We found another insurer.",
    ],
  },
  declined: {
    title: "Offer declined",
    lines: [
      "Understood. We’ll keep looking.",
      "Thanks for considering the portfolio.",
      "Perhaps another time, then.",
    ],
  },
  lapsed: {
    title: "Offer expired",
    lines: [
      "Time’s up. We’ve moved on.",
      "We’ve closed the offer for this round.",
      "We needed an answer sooner.",
    ],
  },
  ended: {
    title: "Agreement ended",
    lines: [
      "We’ll arrange a handover for our customers.",
      "Understood. We’ll move our book at renewal.",
      "We’ll make other arrangements for our customers.",
    ],
  },
};

export function PartnerReaction({ id }: { id: number }) {
  const g = useGame(),
    o = g.offers[id];
  const { response, renewal, bids, happiness } = o.deal;
  const negotiating = o.state === "pending" || !!renewal;
  const year =
    !world.partners[id].migration &&
    (o.state === "signed" || o.state === "ended")
      ? Math.floor(((o.ended || g.day) - o.signed) / 365)
      : 0;
  const outcome = negotiating
    ? response
    : response === "withdrawn" || response === "missed"
      ? response
      : o.state === "signed" && year
        ? "renewed"
        : o.state;
  if (!outcome || outcome === "pending") return <div role="status" />;
  const { title, lines } = reactions[outcome];
  // Use stable deal facts so a draft, a reload or a language change never rerolls the reply.
  const variant =
    Math.abs(g.seed + id + o.round + year + bids.length) % lines.length;
  const success =
    outcome === "accepted" || outcome === "signed" || outcome === "renewed";
  return (
    <div role="status" className={negotiating ? "dealReply" : "box dealReply"}>
      <div>
        <b className={success ? "good" : "bad"}>
          {!negotiating && world.partners[id].name + " · "}
          {tr(title)}
        </b>
        {!negotiating && (
          <small>{tr("Partner happiness · {0}/100", happiness)}</small>
        )}
      </div>
      <q>{tr(lines[variant])}</q>
      {o.state === "ended" && (
        <small>
          {tr("New sales have stopped. Policies leave at renewal.")}
        </small>
      )}
    </div>
  );
}
