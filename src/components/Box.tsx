import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Help } from "./Help";

export function Box({
  title,
  help,
  helpIcon,
  icon,
  children,
}: {
  title: string;
  help?: ReactNode;
  helpIcon?: LucideIcon;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="box">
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
