import { CarrierText } from "../../components/Carrier";
import { Help } from "../../components/Help";
import type { ReactNode } from "react";

export function Box({
  title,
  help,
  aside,
  children,
  className = "",
}: {
  title: string;
  help?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"box " + className}>
      <div className="vizHead">
        <h3>
          <CarrierText>{title}</CarrierText>
          {help && <Help label={title}>{help}</Help>}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
