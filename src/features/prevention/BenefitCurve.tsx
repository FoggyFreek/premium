import { projectedReach } from "../../engine/prevention";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

export function BenefitCurve({ weeks, half }: { weeks: number; half: number }) {
  const width = 320,
    height = 64,
    days = weeks * 7;
  const points = Array.from({ length: 53 }, (_, w) => [
    (w * width) / 52,
    height * (1 - projectedReach(w * 7, days, half)),
  ]);
  const peak = points[weeks][0];
  return (
    <div className="pvCurve">
      <svg
        viewBox="0 -5 320 72"
        role="img"
        aria-label={tr(
          "Expected reach peaks after {0} weeks. {1}% of peak remains at week 52.",
          weeks,
          Math.round(100 * projectedReach(364, days, half)),
        )}
      >
        <path
          d="M0 16H320 M0 32H320 M0 48H320 M0 64H320 M80 0V64 M160 0V64 M240 0V64"
          stroke="var(--line)"
          opacity=".65"
        />
        <polygon
          points={"0,64 " + points.join(" ") + " 320,64"}
          fill="var(--teal)"
          fillOpacity=".08"
        />
        <path
          d={"M" + peak + " 0V64"}
          stroke="var(--muted)"
          strokeDasharray="3 3"
        />
        <polyline
          points={points.slice(0, weeks + 1).join(" ")}
          fill="none"
          stroke="var(--gold)"
          strokeWidth="2"
        />
        <polyline
          points={points.slice(weeks).join(" ")}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="2"
        />
        <circle cx={peak} cy="0" r="4" fill="var(--gold)" stroke="var(--bg)" />
      </svg>
      <div className="pvRow">
        <small className="amber">
          {tr("Peak · week")} {weeks}
        </small>
        <small>
          {Math.round(100 * projectedReach(364, days, half))}
          {tr("% of peak at week 52")}
        </small>
      </div>
    </div>
  );
}
