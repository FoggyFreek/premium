import { useId, useState, type ReactNode } from "react";
import { translator } from "../../lib/i18n";

const tr = translator("partners");

const labels = ["Services", "Commission", "Track records"] as const;

export function OfferTabs({
  panels,
  children,
}: {
  panels: Record<(typeof labels)[number], ReactNode>;
  children: ReactNode;
}) {
  const prefix = useId();
  const [active, setActive] = useState(0);
  return (
    <section className="box offerDetails">
      <div
        className="offerTabs"
        role="tablist"
        aria-label={tr("Offer details")}
        onKeyDown={(event) => {
          let next;
          switch (event.key) {
            case "ArrowRight":
              next = (active + 1) % labels.length;
              break;
            case "ArrowLeft":
              next = (active + labels.length - 1) % labels.length;
              break;
            case "Home":
              next = 0;
              break;
            case "End":
              next = labels.length - 1;
              break;
            default:
              return;
          }
          event.preventDefault();
          setActive(next);
          event.currentTarget.querySelectorAll("button")[next].focus();
        }}
      >
        {labels.map((label, index) => (
          <button
            key={label}
            role="tab"
            id={prefix + "-tab-" + index}
            aria-controls={prefix + "-panel-" + index}
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
          >
            {tr(label)}
          </button>
        ))}
      </div>
      {labels.map((label, index) => (
        <div
          key={label}
          role="tabpanel"
          id={prefix + "-panel-" + index}
          aria-labelledby={prefix + "-tab-" + index}
          hidden={active !== index}
          tabIndex={0}
        >
          {active === index && panels[label]}
        </div>
      ))}
      {children}
    </section>
  );
}
