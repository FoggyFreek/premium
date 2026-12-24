import { logos, type CompanyLogo as Logo } from "../config/logos";

export function CompanyLogo({
  logo,
  size = 32,
}: {
  logo: Logo;
  size?: number;
}) {
  const shape = logos.find(({ id }) => id === logo.id);
  return (
    shape && (
      <svg
        className="companyLogo"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        aria-hidden="true"
      >
        <path fill={logo.colors[0]} d={shape.primary} />
        <path fill={logo.colors[1]} d={shape.secondary} />
      </svg>
    )
  );
}
