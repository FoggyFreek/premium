import { Fragment } from "react";
import { world } from "../engine/model";

export const rivals = world.partners
  .filter((p) => p.rival > 0)
  .sort((a, b) => a.rival - b.rival);

export const carrierMottos: Partial<Record<string, string>> = {
  Veritas: "Every risk has a number.",
  "Harbour Mutual": "A safe harbour for every home.",
};

export const partnerLogoSrc = (name: string) =>
  `/partners/${name.toLowerCase().replaceAll(" ", "-")}.svg`;

export function PartnerLogo({
  name,
  size = 36,
}: {
  name: string;
  size?: number;
}) {
  return (
    <img
      className="carrierLogo"
      src={partnerLogoSrc(name)}
      alt=""
      width={size}
      height={size}
    />
  );
}

// News, journal entries and report labels are stored as plain text.
const names = new RegExp(
  "\\b(" + rivals.map((p) => p.name).join("|") + ")\\b",
  "g",
);
export function CarrierText({ children }: { children: string }) {
  const parts = children.split(names);
  if (parts.length === 1) return children;
  return parts.map((part, i) =>
    i % 2 ? (
      <Fragment key={i}>
        <PartnerLogo name={part} size={18} />
        {part}
      </Fragment>
    ) : (
      part
    ),
  );
}
