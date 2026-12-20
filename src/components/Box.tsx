import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Help } from "./Help";

export function Box({
  title,
  className,
  help,
  helpIcon,
  icon,
  children,
}: {
  title: string;
  className?: string;
  help?: ReactNode;
  helpIcon?: LucideIcon;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={className ? `box ${className}` : "box"}>
      <h3 className={icon ? "withIcon" : undefined}>
        {icon}
        {title}
        {help && (
          <Help label={title} icon={helpIcon}>
            {help}
          </Help>
        )}
      </h3>
      {children}
    </section>
  );
}
