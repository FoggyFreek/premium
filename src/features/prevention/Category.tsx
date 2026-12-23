import {
  Coins,
  GraduationCap,
  ShieldCheck,
  Users,
  Megaphone,
  Telescope,
} from "lucide-react";
import { types } from "../../engine/initiatives";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

const categoryIcons = [
  Megaphone,
  GraduationCap,
  Coins,
  ShieldCheck,
  Users,
  Telescope,
];

export function Category({ type }: { type: number }) {
  const Icon = categoryIcons[type];
  return (
    <span className="pvCategory" data-type={type}>
      <Icon size={15} />
      {tr(types[type])}
    </span>
  );
}
