import { useState } from "react";
import {
  logos,
  type CompanyLogo as Logo,
  type LogoColors,
} from "../../config/logos";
import { CompanyLogo } from "../../components/CompanyLogo";
import { translator } from "../../lib/i18n";

const tr = translator("company");

export function LogoPicker({
  open,
  value,
  onChange,
}: {
  open: boolean;
  value: Logo;
  onChange: (logo: Logo) => void;
}) {
  // Keep each logo's own colors while the player compares shapes.
  const [edited, setEdited] = useState<Partial<Record<Logo["id"], LogoColors>>>(
    {},
  );
  if (!open) return null;
  const preset = logos.find(({ id }) => id === value.id)!.colors;
  function recolor(colors: LogoColors) {
    setEdited({ ...edited, [value.id]: colors });
    onChange({ id: value.id, colors });
  }
  const [primary, secondary] = value.colors;
  return (
    <div className="logoPicker" role="group" aria-label={tr("Company logo")}>
      <div className="logoHeading">
        <span>{tr("Company logo")}</span>
        <div className="logoColors">
          <button
            type="button"
            className="secondary"
            disabled={primary === preset[0] && secondary === preset[1]}
            onClick={() => recolor(preset)}
          >
            {tr("Use preset colors")}
          </button>
          <label>
            {tr("Primary color")}
            <input
              type="color"
              value={primary}
              onChange={(e) => recolor([e.target.value, secondary])}
            />
          </label>
          <label>
            {tr("Secondary color")}
            <input
              type="color"
              value={secondary}
              onChange={(e) => recolor([primary, e.target.value])}
            />
          </label>
        </div>
      </div>
      <div className="logoGrid">
        {logos.map(({ id, name, colors: standard }) => {
          const colors = edited[id] ?? standard;
          return (
            <button
              type="button"
              key={id}
              title={tr(name)}
              aria-label={tr(name)}
              aria-pressed={id === value.id}
              onClick={() => onChange({ id, colors })}
            >
              <CompanyLogo logo={{ id, colors }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
