import { usePlotArea, useXAxisScale } from "recharts";
import { PartnerLogo, partnerLogoSrc, rivals } from "../../components/Carrier";
import { Help } from "../../components/Help";
import {
  clamp,
  effectiveBase,
  type Game,
  type Product,
} from "../../engine/model";
import { rivalReport, rivalStrategy, rivalTerms } from "../../engine/rivals";
import { entryThresholds } from "../../engine/rivalMarket";
import { warThreshold } from "../../engine/rivalReview";
import { benchmark } from "../../engine/marketOutlook";
import { city, date, grouped, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");

const ruleNames = {
  open: "Standard terms",
  repeat: "No repeat claimants",
  proof: "Proof for high values",
};

function status({ rule, until, area, offered }: ReturnType<typeof rivalTerms>) {
  if (!offered) return tr("Not offered");
  if (!until) return tr(ruleNames[rule]);
  return area < 0
    ? tr("Closed through {0}", date(until))
    : tr("{0} closed through {1}", city(area), date(until));
}

export function RivalTerms({
  game,
  line,
  draft,
}: {
  game: Game;
  line: number;
  draft: Product;
}) {
  const days = Math.round(game.p.reprice);
  const next = game.day + days - (game.day % days);
  const discount =
    effectiveBase(draft, game.seed) < 0.97 * benchmark(game, line);
  return (
    <div className="rivalTerms">
      <span>
        {tr("Next review")} <b>{date(next)}</b>
      </span>
      {rivals.map(({ rival, name }) => {
        const terms = rivalTerms(game, rival, line);
        const { rule, until, area, offered } = terms;
        const learned = (game.rivalReview?.observations ?? 0) >= 4;
        const limits = learned
          ? entryThresholds(rivalStrategy(game.seed, rival))
          : null;
        const { lastLaunch, priceStreak, shareStreak } = game.rivalMarket;
        const last = lastLaunch[rival - 1];
        const watching =
          !offered &&
          limits &&
          (last === null || next / days - last >= 4) &&
          (priceStreak[line] || shareStreak[rival - 1]);
        const { ambition } = rivalReport(game, rival);
        const threshold =
          ambition === null ? null : warThreshold(game.p, ambition);
        const warning =
          threshold && discount && game.lines[line].active >= threshold;
        return (
          <div key={rival}>
            <PartnerLogo name={name} size={22} />
            <strong>{name}</strong>
            <span
              className={!offered || until || rule !== "open" ? "amber" : ""}
            >
              {status(terms)}
            </span>
            {!!watching && <b className="amber">{tr("Possible launch")}</b>}
            {offered && !!warning && (!until || area >= 0) && (
              <b className="amber">{tr("Price war risk")}</b>
            )}
            <Help label={name}>
              {!offered && (
                <p>
                  {limits
                    ? tr(
                        "Two reviews with the other insurer above {0} of rival policies or its price {1} above costs can trigger a launch. At most one launch per four reviews.",
                        pct(limits.share * 100),
                        pct(limits.premium * 100),
                      )
                    : tr(
                        "Only one rival sells this product. Analysts can uncover when the other insurer might enter.",
                      )}
                </p>
              )}
              {until && (
                <p>
                  {tr(
                    "No quotes in {0} through {1}.",
                    area < 0 ? tr("all provinces") : city(area),
                    date(until),
                  )}
                </p>
              )}
              {offered && (!until || area >= 0) && (
                <p>
                  {tr(
                    rule === "repeat"
                      ? "Applicants with at least two claims are turned away."
                      : rule === "proof"
                        ? "High-value customers prefer cover without proof of purchase."
                        : "No additional requirements.",
                  )}
                </p>
              )}
              {offered && (
                <p>
                  {threshold === null
                    ? tr(
                        "Keep an analyst on staff for a price review to estimate the risk of a price war.",
                      )
                    : tr(
                        "A discount over 3% against the benchmark risks a price war from {0} active policies. You have {1}.",
                        grouped(threshold),
                        grouped(game.lines[line].active),
                      )}
                </p>
              )}
            </Help>
          </div>
        );
      })}
    </div>
  );
}

export function RivalRates({ game, line }: { game: Game; line: number }) {
  const plot = usePlotArea();
  const scale = useXAxisScale();
  if (!plot || !scale) return null;
  const prices = game.rivals.map((rates) => rates[line]);
  const xs = prices.map((price) => scale(price));
  const [a, b] = xs;
  if (a == null || b == null) return null;

  // Keep the lines at their exact rates. Spread only the badges when prices converge.
  const gap = 86;
  const middle = clamp((a + b) / 2, plot.x + gap, plot.x + plot.width - gap);
  return (
    <g role="group" aria-label={tr("Competitors’ annual base premiums")}>
      {rivals.map(({ name, rival }, i) => {
        const sole = game.rivalMarket.sole[line];
        if (sole && sole !== rival) return null;
        const x = i === 0 ? a : b;
        const left = i === 0 ? a <= b : b < a;
        const center = sole
          ? clamp(x, plot.x + gap / 2, plot.x + plot.width - gap / 2)
          : left
            ? clamp(x, plot.x + gap / 2, middle - gap / 2)
            : clamp(x, middle + gap / 2, plot.x + plot.width - gap / 2);
        const color = rival === 1 ? "#e4a8f7" : "#71dfeb";
        const price = money(prices[i]);
        const label = [name, price, status(rivalTerms(game, rival, line))].join(
          ", ",
        );
        return (
          <g className="rivalRate" key={rival} role="img" aria-label={label}>
            <title>{label}</title>
            <line
              x1={x}
              x2={x}
              y1={plot.y}
              y2={plot.y + plot.height}
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            <path
              d={`M${center} 24 L${x} ${plot.y}`}
              stroke={color}
              fill="none"
            />
            <image
              href={partnerLogoSrc(name)}
              x={center - 36}
              y={1}
              width={22}
              height={22}
            />
            <text
              x={center - 10}
              y={16}
              fill={color}
              fontSize={12}
              fontWeight={600}
            >
              {price}
            </text>
          </g>
        );
      })}
    </g>
  );
}
