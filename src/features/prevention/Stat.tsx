import type { ReactNode } from "react";
import { Help } from "../../components/Help";
import type { LucideIcon } from "lucide-react";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

export function Stat({
  name,
  value,
  icon: Icon,
  color,
  help,
  children,
}: {
  name: string;
  value: string;
  icon?: LucideIcon;
  color?: string;
  help?: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <small>
        {Icon && <Icon size={15} />}
        {tr(name)}
        {help && <Help label={tr(name)}>{help}</Help>}
      </small>
      <strong className={color}>{value}</strong>
      {children}
    </div>
  );
}
