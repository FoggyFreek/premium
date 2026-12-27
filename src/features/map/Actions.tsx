import { useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Building2, X } from "lucide-react";
import { ActionSlot, ToolbarButton } from "../../components/Toolbar";
import { usePhone } from "../../components/usePhone";
import type { Game } from "../../engine/model";
import { marketAccess } from "../../engine/offices";
import type { Site } from "../../engine/republic";
import { rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { OfficeAction } from "./OfficeAction";

const tr = translator("map");

export function Actions({
  g,
  site,
  whole,
  background,
}: {
  g: Game;
  site?: Site;
  whole: boolean;
  background?: boolean;
}) {
  const slot = useContext(ActionSlot);
  const phone = usePhone();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const enabled = !!site && !background;
  const title = tr("Regional office");
  const hint =
    g.office < 0
      ? tr("Choose a gold capital for your HQ")
      : enabled
        ? tr("{0}% access", rounded(marketAccess(g, site.area) * 100))
        : tr("Select a location on the map.");

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!site) setOpen(false);
  }, [site]);
  useLayoutEffect(() => {
    if (open && trigger.current?.matches(":focus-visible"))
      panel.current?.focus({ preventScroll: true });
  }, [open]);

  const button = (
    <ToolbarButton
      ref={trigger}
      icon={Building2}
      label={title}
      caption={phone ? tr("Office") : title}
      hint={!phone && <em>{hint}</em>}
      aria-description={hint}
      data-action="office"
      disabled={!enabled}
      aria-expanded={enabled && open}
      aria-controls={open && site ? id : undefined}
      className={enabled && open ? "current" : ""}
      onClick={() => setOpen(!open)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close();
      }}
    />
  );
  return (
    <>
      {slot ? createPortal(button, slot) : button}
      {site && open && (
        <aside
          className="mapActions"
          id={id}
          ref={panel}
          tabIndex={-1}
          aria-label={title}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.defaultPrevented) close();
          }}
        >
          <div className="actionTitle">
            <strong>{title}</strong>
            <button onClick={close} aria-label={tr("Close action")}>
              <X size={18} />
            </button>
          </div>
          <div className="actionForm">
            {/* Keep the panel open across selections but reset purchase confirmation. */}
            <OfficeAction
              key={whole ? "province-" + site.area : site.id}
              g={g}
              area={site.area}
            />
          </div>
        </aside>
      )}
    </>
  );
}
