import {
  CarFront,
  Flame,
  VenetianMask,
  Virus,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { storyKind } from "../stores/messages";

const emblems: Record<string, LucideIcon> = {
  storm: Zap,
  flood: Waves,
  fire: Flame,
  theft: VenetianMask,
  pileup: CarFront,
  epidemic: Virus,
};

export function EventArt({
  title,
  withEmblem = false,
}: {
  title: string;
  withEmblem?: boolean;
}) {
  const kind = storyKind(title);
  const scene = kind === "spree" ? "theft" : kind;
  const Icon = emblems[scene];
  if (!Icon) return null;
  return (
    <>
      <div aria-hidden="true" className="eventArt" data-kind={scene} />
      {withEmblem && (
        <span className="eventEmblem" aria-hidden="true">
          <Icon />
        </span>
      )}
    </>
  );
}
