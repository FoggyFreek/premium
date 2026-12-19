import { CarrierText } from "../../components/Carrier";
import type { ReactNode } from "react";



export function Box({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={"box " + className}>
      <div className="vizHead">
        <h3><CarrierText>{title}</CarrierText></h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
