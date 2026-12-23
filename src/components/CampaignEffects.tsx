import { grouped } from "../lib/format";
import { translator } from "../lib/i18n";
import type { Initiative } from "../engine/initiatives";

const tr = translator("prevention");

function Effect({ label, value }: { label: string; value: number }) {
  const score = value > 20 ? 3 : value > 10 ? 2 : 1;
  return (
    <span className="campaignEffect">
      {label}
      <span
        role="img"
        aria-label={tr("{0} out of 3", score)}
        className="effectDots"
      >
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= score ? "filled" : undefined} />
        ))}
      </span>
    </span>
  );
}

export function CampaignEffects({
  x,
  strength = 1,
  reputation = x.rep * strength,
}: {
  x: Initiative;
  strength?: number;
  reputation?: number;
}) {
  return (
    <span className="campaignEffects">
      {!!x.freq && (
        <Effect label={tr("Frequency −")} value={x.freq * strength} />
      )}
      {!!x.sev && (
        <Effect label={tr("Average claim −")} value={x.sev * strength} />
      )}
      {!!x.rep && (
        <span>
          {tr("Reputation +{0}", grouped(Number(reputation.toFixed(2))))}
        </span>
      )}
      {!!x.interest && (
        <Effect
          label={tr("Shopper interest +")}
          value={x.interest * strength}
        />
      )}
      {!!x.retention && (
        <Effect label={tr("Retention +")} value={x.retention * strength} />
      )}
      {!!x.acquisition && (
        <Effect label={tr("Acquisition +")} value={x.acquisition * strength} />
      )}
      {!!x.complaints && (
        <Effect
          label={tr("Late service complaints −")}
          value={x.complaints * strength}
        />
      )}
    </span>
  );
}
