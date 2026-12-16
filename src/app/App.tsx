import { useEffect, useState } from "react";
import { Radio, History, Building2 } from "lucide-react";
import {
  useGame,
  screen,
  speed,
  changeSpeed,
  editionDue,
} from "../stores/game";
import { city } from "../lib/format";
import { Screen, screenNames } from "../lib/screens";
import { DailyPaper } from "../features/news/DailyPaper";
import { AuditNotice } from "../features/audit/AuditNotice";
import { RoutineDecision } from "../features/news/Decisions";
import type { Section } from "../features/finance/Statement";
import { RoadmapNotice } from "../features/research/RoadmapNotice";
import { roadmapDue } from "../engine/systems";
import { CampaignCenter } from "../features/company/CampaignCenter";
import { sections } from "../features/company/sections";
import { panels } from "./panels";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Resignations } from "../features/workforce/Resignations";
import { Dialog } from "./Dialog";

export function App() {
  const g = useGame(),
    [dialog, setDialog] = useState(g.campaign ? "" : "New company"),
    [focus, setFocus] = useState<Section>(),
    { component: Panel, heading } = panels[screen];
  function show(name: string) {
    if ((sections.includes(name) || name === "Company timeline") && speed)
      changeSpeed(0);
    setDialog(name);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (sections.includes(dialog)) return;
      if (e.key === "Escape") show("");
      if (
        g.campaign?.mode === "sandbox" &&
        !g.ending &&
        import.meta.env.DEV &&
        e.ctrlKey &&
        e.shiftKey &&
        e.code === "KeyB"
      ) {
        e.preventDefault();
        show("Balance controls");
      }
      if (e.code === "Space" && e.target === document.body) {
        e.preventDefault();
        changeSpeed(speed ? 0 : 1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [dialog, g]);
  useEffect(() => {
    if (g.ending) show(g.ending);
  }, [g.ending]);
  return (
    <>
      <Header
        show={show}
        statement={(section) => {
          setFocus(section);
          show("Financial statement");
        }}
      />
      <Sidebar show={show} />
      <div className="gameWorkspace">
        <Resignations g={g} />
        <main>
          {screen === Screen.Country ? (
            <Panel key={g.campaign?.id ?? g.seed} />
          ) : (
            <div className="page" key={screen}>
              <div className="pageHeading">
                <h1>{heading ?? screenNames[screen]}</h1>
                <span>
                  <Building2 size={16} /> {city(g.office)} HQ ·{" "}
                  {g.policies.toLocaleString()} policies
                </span>
              </div>
              <Panel />
            </div>
          )}
          {roadmapDue(g) && screen !== Screen.Research && (
            <RoadmapNotice low={screen !== Screen.Country} />
          )}
          {g.ending && (
            <button className="end" onClick={() => show("New company")}>
              {g.ending} · Start new game
            </button>
          )}
        </main>
      </div>
      <footer>
        <button onClick={() => show("News archive")}>
          <Radio size={18} />
          Live news
        </button>
        <div className="feed" aria-live="polite">
          {g.news.map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
        {!g.ending && g.cards.length > 0 && !editionDue(g) && (
          <RoutineDecision key={g.cards[0].id} card={g.cards[0]} />
        )}
        <button title="News archive" onClick={() => show("News archive")}>
          <History size={17} />
        </button>
      </footer>
      {sections.includes(dialog) ? (
        <CampaignCenter initial={dialog} close={() => show("")} />
      ) : (
        dialog && (
          <Dialog
            show={show}
            close={() => show("")}
            name={dialog}
            focus={focus}
          />
        )
      )}
      {g.audit.pending && !g.ending ? (
        <AuditNotice close={() => show("")} />
      ) : (
        !g.ending && editionDue(g) && <DailyPaper />
      )}
    </>
  );
}
