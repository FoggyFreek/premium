import type { ReactNode } from "react";
import { Help } from "./Help";

export function Box({ title, help, icon, children }: { title: string; help?: ReactNode; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="box">
      <h3 className={icon ? "withIcon" : undefined}>
        {icon}
        {title}
        {help && <Help label={title}>{help}</Help>}
      </h3>
      {children}
    </section>
  );
}
