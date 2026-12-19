import { FileSearch, Scale } from "lucide-react";
import type { Interview } from "../../engine/interviews";
import type { Site } from "../../engine/republic";
import { reviewInterview } from "../../stores/game";
import { translator } from "../../lib/i18n";

const tr = translator("map");

export function ClaimPin({ site, file }: { site: Site; file: Interview }) {
  const label = file.result
    ? "Read finding"
    : file.refusal
      ? "Under review"
      : "Review claim";
  const Icon = file.result ? Scale : FileSearch;
  return (
    <button
      className="claimPin"
      style={{
        translate: `calc(${site.x}px * var(--s)) calc(${site.y}px * var(--s))`,
      }}
      aria-label={`${tr(label)} #${file.claim.id} · ${file.town}`}
      onClick={() => reviewInterview(file.claim.id)}
    >
      <Icon size={18} />
      {tr(label)}
    </button>
  );
}
