import { usePlotArea, useXAxisScale } from "recharts";
import { partnerLogoSrc, rivals } from "../../components/Carrier";
import { clamp, type Game } from "../../engine/model";
import { money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");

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
        const x = i === 0 ? a : b;
        const left = i === 0 ? a <= b : b < a;
        const center = left
          ? clamp(x, plot.x + gap / 2, middle - gap / 2)
          : clamp(x, middle + gap / 2, plot.x + plot.width - gap / 2);
        const color = rival === 1 ? "#e4a8f7" : "#71dfeb";
        const price = money(prices[i]);
        const response = rival === 1 ? game.p.veritas : game.p.harbour;
        const profile =
          response > 0.5
            ? "Tracks your pricing closely"
            : "Leans on market costs";
        const label = `${name} · ${price} · ${tr(profile)}`;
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
