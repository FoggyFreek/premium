import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

export function Stat({
  name,
  value,
  icon: Icon,
  color,
  children,
}: {
  name: string;
  value: string;
  icon?: LucideIcon;
  color?: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <small>
        {Icon && <Icon size={15} />}
        {tr(name)}
      </small>
      <strong className={color}>{value}</strong>
      {children}
    </div>
  );
}
