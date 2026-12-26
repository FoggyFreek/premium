import { useEffect, useRef, useState } from "react";
import { Ellipsis, LockKeyhole, Map as MapIcon, X } from "lucide-react";
import { usePhone } from "../components/usePhone";
import { weatherForecast } from "../engine/weather";
import { useGame, screen, go } from "../stores/game";
import { Screen, screenNames, type ScreenId } from "../lib/screens";
import { panels } from "./panels";
import { translator } from "../lib/i18n";

const tr = translator("app");

const navigationOrder = [
  Screen.DataRoom,

  Screen.Products,
  Screen.Partners,
  Screen.Campaigns,

  Screen.Underwriting,
  Screen.Claims,
  Screen.Reinsurance,

  Screen.Workforce,
  Screen.Research,
  Screen.Investments,
];

const shortcuts = new Map<ScreenId, string>([
  [Screen.Products, "Products"],
  [Screen.Claims, "Claims"],
  [Screen.Workforce, "Staff"],
]);
const compactNav = window.matchMedia?.(
  "(max-width: 760px), (max-height: 570px)",
);

export function Sidebar() {
  const g = useGame();
  const phone = usePhone();
  const [compact, setCompact] = useState(compactNav?.matches ?? false);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const resize = () => setCompact(!!compactNav?.matches);
    compactNav?.addEventListener("change", resize);
    return () => compactNav?.removeEventListener("change", resize);
  }, []);

  const counts = new Map<ScreenId, number>(
    navigationOrder.map((id) => [id, panels[id].alerts?.(g) ?? 0]),
  );
  if (phone && g.office >= 0 && !g.ending)
    counts.set(Screen.Country, weatherForecast(g).length);
  function destination(id: ScreenId, short = false) {
    const Icon = id === Screen.Country ? MapIcon : panels[id].icon;
    const name = screenNames[id];
    const count = counts.get(id) ?? 0;
    const locked = id !== Screen.Country && g.office === -1;
    return (
      <button
        key={id}
        aria-label={tr(name)}
        aria-description={
          locked
            ? tr("Open an office to unlock")
            : count
              ? tr("{0} alerts", count)
              : undefined
        }
        aria-current={screen === id ? "page" : undefined}
        onClick={() => {
          menu.current?.close();
          go(id);
        }}
        data-group-start={
          id === Screen.Products ||
          id === Screen.Underwriting ||
          id === Screen.Workforce ||
          undefined
        }
        className={screen === id ? "current" : ""}
        disabled={locked}
      >
        <Icon />
        <span>
          {tr(short ? shortcuts.get(id) : name)}
          {!compact && locked && <em>{tr("Open an office to unlock")}</em>}
        </span>
        {locked ? <LockKeyhole className="lock" /> : !!count && <b>{count}</b>}
      </button>
    );
  }
  const links = (
    <nav aria-label={tr("Management")}>
      {phone && destination(Screen.Country)}
      {navigationOrder.map((id) => destination(id))}
    </nav>
  );
  if (!compact) return <aside className="management">{links}</aside>;

  const alerts = navigationOrder.reduce<number>(
    (sum, id) => sum + (shortcuts.has(id) ? 0 : (counts.get(id) ?? 0)),
    0,
  );
  return (
    <aside className="dock">
      <nav aria-label={tr("Quick access")}>
        {phone && destination(Screen.Country)}
        {Array.from(shortcuts.keys(), (id) => destination(id, true))}
        <button
          aria-haspopup="dialog"
          aria-label={tr("More")}
          aria-description={tr(alerts ? `${alerts} alerts` : undefined)}
          className={
            screen === Screen.Country || shortcuts.has(screen) ? "" : "current"
          }
          onClick={() => menu.current?.showModal()}
        >
          <Ellipsis />
          {tr("More")}
          {!!alerts && <b>{alerts}</b>}
        </button>
      </nav>
      <dialog
        className="screenMenu"
        ref={menu}
        aria-label={tr("All screens")}
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div>
          <div className="menuHeading">
            <h2>{tr("All screens")}</h2>
            <button
              aria-label={tr("Close menu")}
              onClick={() => menu.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          {links}
        </div>
      </dialog>
    </aside>
  );
}
