import { useEffect, useRef, useState } from "react";
import {
  Ellipsis,
  ChartNoAxesCombined,
  Trophy,
  LockKeyhole,
  X,
  FileChartColumn,
  BookOpen,
  Award,
} from "lucide-react";
import { useCareer } from "../stores/career";
import { milestones } from "../lib/achievements";
import { useGame, screen, go } from "../stores/game";
import { money } from "../lib/format";
import { Screen, screenNames, type ScreenId } from "../lib/screens";
import { totals } from "../engine/campaign";
import { panels } from "./panels";

const navigationOrder = [
  Screen.Country,
  Screen.Products,
  Screen.Partners,
  Screen.Campaigns,
  Screen.Underwriting,
  Screen.Claims,
  Screen.Reinsurance,
  Screen.Investments,
  Screen.Workforce,
  Screen.Research,
  Screen.DataRoom,
];

const shortcuts = new Map<ScreenId, string>([
  [Screen.Country, "Country"],
  [Screen.Products, "Products"],
  [Screen.Claims, "Claims"],
  [Screen.Workforce, "Staff"],
]);
const compactNav = window.matchMedia?.(
  "(max-width: 760px), (max-height: 570px)",
);

export function Sidebar({ show }: { show: (name: string) => void }) {
  const g = useGame();
  const { earned } = useCareer();
  const [compact, setCompact] = useState(compactNav?.matches ?? false);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const resize = () => setCompact(!!compactNav?.matches);
    compactNav?.addEventListener("change", resize);
    return () => compactNav?.removeEventListener("change", resize);
  }, []);

  const counts = new Map(
    navigationOrder.map((id) => [id, panels[id].alerts?.(g) ?? 0]),
  );
  function destination(id: ScreenId, short = false) {
    const Icon = panels[id].icon;
    const name = screenNames[id];
    const count = counts.get(id) ?? 0;
    const locked = id !== Screen.Country && g.office === -1;
    return (
      <button
        key={id}
        aria-label={name}
        aria-description={count ? `${count} alerts` : undefined}
        aria-current={screen === id ? "page" : undefined}
        title={locked ? "Open an office to unlock" : name}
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
          {short
            ? shortcuts.get(id)
            : !compact && id === Screen.Research
              ? "R&D"
              : name}
        </span>
        {locked ? <LockKeyhole className="lock" /> : !!count && <b>{count}</b>}
      </button>
    );
  }
  function reference(name: string) {
    menu.current?.close();
    show(name);
  }
  const links = (
    <>
      <nav aria-label="Management">
        {!compact && <small>Management</small>}
        {navigationOrder.map((id) => destination(id))}
      </nav>
      <div className="sideEnd">
        <button
          className="boardLink"
          title="Leaderboards and company history"
          onClick={() => reference("Leaderboards")}
        >
          <Trophy size={17} />
          <span>
            Leaderboards
            <em>
              {g.campaign?.years}y · {money(totals(g).profit, true)} net
            </em>
          </span>
        </button>
        <button
          title="Company timeline"
          onClick={() => reference("Company timeline")}
        >
          <ChartNoAxesCombined size={17} /> Company timeline
        </button>
        <button
          title="Annual reports"
          onClick={() => reference("Annual reports")}
        >
          <FileChartColumn size={17} />
          Annual reports {g.reports.length || ""}
        </button>
        <button
          aria-label="Achievements"
          className="kitAwards"
          onClick={() => reference("Achievements")}
        >
          <Award size={17} /> Achievements
          <span>
            {milestones.filter((id) => earned[id]).length}/{milestones.length}
          </span>
        </button>
        <button title="Field guide" onClick={() => reference("Field guide")}>
          <BookOpen size={17} />
          Field guide
        </button>
      </div>
    </>
  );
  if (!compact) return <aside className="management">{links}</aside>;

  const alerts = navigationOrder.reduce<number>(
    (sum, id) => sum + (shortcuts.has(id) ? 0 : (counts.get(id) ?? 0)),
    0,
  );
  return (
    <aside className="dock">
      <nav aria-label="Quick access">
        {Array.from(shortcuts.keys(), (id) => destination(id, true))}
        <button
          aria-haspopup="dialog"
          aria-label="More"
          aria-description={alerts ? `${alerts} alerts` : undefined}
          className={shortcuts.has(screen) ? "" : "current"}
          onClick={() => menu.current?.showModal()}
        >
          <Ellipsis />
          More
          {!!alerts && <b>{alerts}</b>}
        </button>
      </nav>
      <dialog
        className="screenMenu"
        ref={menu}
        aria-label="All screens"
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div>
          <div className="menuHeading">
            <h2>All screens</h2>
            <button
              aria-label="Close menu"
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
