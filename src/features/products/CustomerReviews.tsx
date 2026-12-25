import { Quote } from "lucide-react";
import type { Ref } from "react";
import type { Reviews } from "../../engine/renewalReviews";
import { grouped, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");
type Reason = keyof Reviews["stayed"] | keyof Reviews["left"];

const copy: Record<Reason, [string, string]> = {
  price: ["Competitive premium", "I compared quotes and liked the price here."],
  cover: ["Coverage", "The policy still covers what matters to me."],
  loyalty: [
    "Familiarity",
    "I know what to expect here. That’s worth a lot to me.",
  ],
  service: ["Good service", "They helped me when I needed it."],
  trust: ["Trust", "I feel I can count on this insurer."],
  partner: [
    "Partner arrangement",
    "It was easy to keep my insurance through the same partner.",
  ],
  expensive: ["High premium", "I could get a better price elsewhere."],
  coverGap: [
    "Policy terms",
    "I wanted a policy that would cover more of the bill.",
  ],
  poorService: ["Poor service", "I expected more help when I needed it."],
  distrust: [
    "Loss of trust",
    "I’d feel more comfortable with another insurer.",
  ],
  switch: [
    "Preference for another insurer",
    "I decided to try another insurer this year.",
  ],
  declined: [
    "Renewal declined",
    "I wanted to stay, but my renewal was turned down.",
  ],
  excluded: [
    "No longer eligible",
    "I no longer met the conditions for this policy.",
  ],
  suspended: [
    "Suspension",
    "My insurer was suspended and couldn’t renew my policy.",
  ],
  retired: [
    "Product withdrawn",
    "My policy was no longer available at renewal.",
  ],
  partnerEnded: [
    "Partnership ended",
    "My partner’s agreement with the insurer ended.",
  ],
};

export function CustomerReviews({
  ref,
  product,
  year,
  reviews,
}: {
  ref?: Ref<HTMLElement>;
  product: string;
  year: number;
  reviews: Reviews | null;
}) {
  return (
    <section className="box renewalReviews" ref={ref}>
      <h3>{tr("Customer reviews · {0} · {1}", product, year)}</h3>
      {!reviews ? (
        <p>{tr("No renewal reviews for this product in this period.")}</p>
      ) : (
        <>
          <div className="reviewGroups">
            {(["stayed", "left"] as const).map((side) => {
              const entries = Object.entries(reviews[side]) as [
                Reason,
                number,
              ][];
              const total = entries.reduce((sum, [, count]) => sum + count, 0);
              return (
                <div key={side}>
                  <h4 className={side === "stayed" ? "good" : "bad"}>
                    {tr(
                      side === "stayed"
                        ? "Why customers stayed"
                        : "Why customers left",
                    )}
                    <small>
                      {total === 1
                        ? tr("1 policy")
                        : tr("{0} policies", grouped(total))}
                    </small>
                  </h4>
                  {!total && (
                    <p>
                      {tr(
                        side === "stayed"
                          ? "No policies renewed."
                          : "All policies renewed.",
                      )}
                    </p>
                  )}
                  {entries
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([reason, count]) => {
                      const [label, quote] = copy[reason];
                      return (
                        <figure key={reason}>
                          <Quote aria-hidden="true" size={16} />
                          <figcaption>
                            {tr(label)}
                            <span>
                              {grouped(count)} ·{" "}
                              <b>{pct((100 * count) / total)}</b>
                            </span>
                          </figcaption>
                          <blockquote>“{tr(quote)}”</blockquote>
                        </figure>
                      );
                    })}
                </div>
              );
            })}
          </div>
          <p>
            {tr(
              "Simulated reviews show up to three reasons per group. Each policy counts once at renewal.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
