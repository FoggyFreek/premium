import { Lightbulb } from "lucide-react";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function SolvencyInsight() {
  return (
    <span className="solvencyInsight">
      <Lightbulb size={15} aria-hidden="true" />
      {tr("Effects on solvency")}
    </span>
  );
}
