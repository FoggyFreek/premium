import { useEffect, useState, type ComponentType } from "react";
import { translator } from "../lib/i18n";

const tr = translator("app");

function LoadError() {
  return (
    <div role="alert">
      <p>{tr("Could not open this page.")}</p>
      <button onClick={() => window.location.reload()}>
        {tr("Reload game")}
      </button>
    </div>
  );
}

// Show the panel as soon as the import resolves. Suspense kept its fallback
// visible for about 300 ms even when the shared charts were already cached.
export function loadPanel(load: () => Promise<ComponentType>) {
  let cached: ComponentType | undefined;
  return function DeferredPanel() {
    const [Panel, setPanel] = useState(() => cached);
    useEffect(() => {
      if (Panel) return;
      let active = true;
      load().then(
        (component) => {
          cached = component;
          if (active) setPanel(() => component);
        },
        () => {
          if (active) setPanel(() => LoadError);
        },
      );
      return () => {
        active = false;
      };
    }, [Panel]);
    return Panel ? <Panel /> : <p role="status">{tr("Loading…")}</p>;
  };
}
