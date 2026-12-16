import {
  Coins,
  GraduationCap,
  ShieldCheck,
  Users,
  Megaphone,
} from "lucide-react";
import { types } from "../../engine/initiatives";

const categoryIcons = [Megaphone, GraduationCap, Coins, ShieldCheck, Users];

export function Category({ type }: { type: number }) {
  const Icon = categoryIcons[type];
  return (
    <span className="pvCategory" data-type={type}>
      <Icon size={15} />
      {types[type]}
    </span>
  );
}
