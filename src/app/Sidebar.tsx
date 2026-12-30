import { useEffect, useRef, useState, type Ref } from "react";
import { Toolbar, ToolbarButton } from "../components/Toolbar";
import { ShareBar } from "../components/Metrics";
import { DisasterArrival } from "../components/ImpactReview";
import { Ellipsis, LockKeyhole, Map as MapIcon, X } from "lucide-react";
import { usePhone } from "../components/usePhone";
import { weatherForecast } from "../engine/weather";
import { useGame, screen, go, plannedWorkforce } from "../stores/game";
import { Screen, screenNames, type ScreenId } from "../lib/screens";
import { panels } from "./panels";
import type { NavigationStatus } from "./navigationStatus";
import { pct } from "../lib/format";
import { translator } from "../lib/i18n";

const tr = translator("app");

function Workload({
  teams,
}: {
  teams: NonNullable<NavigationStatus["workload"]>;
}) {
  return (
    <div className="navWorkload">
      <div>
        <strong>{tr("Workforce")}</strong>
        <small>{tr("Workload")}</small>
      </div>
      {teams.map(({ name, load, high }) => (
        <div key={name} className={high ? "bad" : undefined}>
          <span>{name}</span>
          {load === null ? (
            <em>{tr("Maintenance")}</em>
          ) : (
            <>
              <ShareBar share={load} />
              <strong>{pct(100 * load)}</strong>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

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

const muteKey = "premium:mutedNavigation";
function readMutes(): string[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(muteKey) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function Sidebar({ actionSlot }: { actionSlot: Ref<HTMLDivElement> }) {
  const g = plannedWorkforce(useGame());
  const phone = usePhone();
  const [compact, setCompact] = useState(compactNav?.matches ?? false);
  const [muted, setMuted] = useState(readMutes);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const resize = () => setCompact(!!compactNav?.matches);
    compactNav?.addEventListener("change", resize);
    return () => compactNav?.removeEventListener("change", resize);
  }, []);

  const statuses = new Map<ScreenId, NavigationStatus>(
    navigationOrder.map((id) => [id, panels[id].status?.(g) ?? {}]),
  );
  if (phone && g.office >= 0 && !g.ending)
    statuses.set(Screen.Country, { count: weatherForecast(g).length });

  // A mute belongs to one active warning in this company, across both layouts.
  const active = new Set<string>();
  const visible = new Map<ScreenId, [string, string][]>();
  if (g.office >= 0 && !g.ending) {
    for (const [id, status] of statuses) {
      const rows: [string, string][] = [];
      for (const [kind, message] of Object.entries(status.warnings ?? {})) {
        const key = `${g.campaign?.id}:${id}:${kind}`;
        active.add(key);
        if (!muted.includes(key)) rows.push([key, message]);
      }
      if (rows.length) visible.set(id, rows);
    }
  }
  useEffect(() => {
    const remaining = muted.filter((key) => active.has(key));
    if (remaining.length !== muted.length) setMuted(remaining);
  }, [muted, active]);
  useEffect(() => {
    sessionStorage.setItem(muteKey, JSON.stringify(muted));
  }, [muted]);

  function destination(id: ScreenId, short = false) {
    const Icon = id === Screen.Country ? MapIcon : panels[id].icon;
    const name = screenNames[id];
    const { count = 0, workload } = statuses.get(id) ?? {};
    const warnings = visible.get(id);
    const locked = id !== Screen.Country && g.office === -1;
    const showWorkload = !locked && (!compact || short) && !!workload?.length;
    return (
      <div className="navItem" key={id}>
        <ToolbarButton
          icon={Icon}
          data-screen={id}
          label={tr(name)}
          caption={tr(short ? shortcuts.get(id) : name)}
          hint={!compact && locked && <em>{tr("Open an office to unlock")}</em>}
          aria-describedby={showWorkload ? "workforcePreview" : undefined}
          aria-description={
            locked
              ? tr("Open an office to unlock")
              : warnings
                ? warnings.map(([, message]) => message).join(". ")
                : count
                  ? tr("{0} alerts", count)
                  : undefined
          }
          aria-current={screen === id ? "page" : undefined}
          onClick={(event) => {
            if (
              !menu.current?.open &&
              (event.target as Element).classList.contains("navAlert")
            ) {
              event.currentTarget.focus();
              return;
            }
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
          {warnings && (
            <i className="navAlert" aria-hidden="true">
              !
            </i>
          )}
          {locked ? (
            <LockKeyhole className="lock" />
          ) : (
            !!count && <b>{count}</b>
          )}
        </ToolbarButton>
        {id === Screen.Claims && (!compact || short) && <DisasterArrival />}
        {(showWorkload || warnings) && (
          <div
            className="navWarnings"
            id={showWorkload ? "workforcePreview" : undefined}
          >
            {showWorkload ? (
              <Workload teams={workload} />
            ) : (
              !compact && <strong>{tr(name)}</strong>
            )}
            {warnings?.map(([key, message]) => (
              <div className="navWarningRow" key={key}>
                {message}
                <button
                  type="button"
                  className="muteWarning"
                  aria-label={tr("Mute alert: {0}", message)}
                  title={tr("Mute until resolved")}
                  onClick={(event) => {
                    event.currentTarget
                      .closest(".navItem")
                      ?.querySelector<HTMLButtonElement>(".navDestination")
                      ?.focus({ preventScroll: true });
                    setMuted((current) => [...current, key]);
                  }}
                >
                  <X aria-hidden="true" size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
  const office = <div className="navItem" ref={actionSlot} />;
  const links = (
    <Toolbar label={tr("Management")}>
      {!compact && office}
      {phone && destination(Screen.Country)}
      {navigationOrder.map((id) => destination(id))}
    </Toolbar>
  );
  if (!compact) return <aside className="management">{links}</aside>;

  const more = navigationOrder.filter((id) => !shortcuts.has(id));
  const alerts = more.reduce<number>(
    (sum, id) => sum + (statuses.get(id)?.count ?? 0),
    0,
  );
  const warnings = more
    .filter((id) => visible.has(id))
    .map((id) => tr(screenNames[id]));
  return (
    <aside className="dock">
      <Toolbar label={tr("Quick access")}>
        {screen === Screen.Country && office}
        {phone && destination(Screen.Country)}
        {Array.from(shortcuts.keys(), (id) => destination(id, true))}
        <button
          aria-haspopup="dialog"
          aria-label={tr("More")}
          aria-description={
            warnings.join(", ") ||
            (alerts ? tr("{0} alerts", alerts) : undefined)
          }
          className={
            screen === Screen.Country || shortcuts.has(screen) ? "" : "current"
          }
          onClick={() => menu.current?.showModal()}
        >
          <Ellipsis />
          {tr("More")}
          {!!warnings.length && (
            <>
              <i className="navAlert" aria-hidden="true">
                !
              </i>
              <em className="navWarnings">{warnings.join("\n")}</em>
            </>
          )}
          {!!alerts && <b>{alerts}</b>}
        </button>
      </Toolbar>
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
