import { useEffect, useState } from "react";
import { Radio, History, Building2, BookOpen } from "lucide-react";
import { Artwork } from "../features/learning/Art";
import { Guide, AwardNotice, useGuide } from "../features/learning/Guide";
import { byScreen } from "../features/learning/lessons";
import { useCareer } from "../stores/career";
import type { Badge } from "../lib/achievements";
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
import { InterviewNotice } from "../features/claims/Interview";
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
    [badge, setBadge] = useState<Badge>(),
    { component: Panel, heading } = panels[screen];
  function show(name: string, selected?: Badge) {
    if (
      (sections.includes(name) ||
        ["Company timeline", "Field guide", "Achievements"].includes(name)) &&
      speed
    )
      changeSpeed(0);
    setBadge(selected);
    setDialog(name);
  }
  const guide = useGuide(screen, show);
  const { notices } = useCareer();
  const notice = notices.find((id) => id !== guide.topic);
  const showingWin = guide.topic && notices.includes(guide.topic);
  useEffect(() => {
    if (!dialog) guide.clearFinance();
  }, [dialog]);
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
      <Artwork />
      <Header
        show={show}
        statement={(section) => {
          setFocus(section);
          show("Financial statement");
        }}
      />
      <Sidebar show={show} />
      <div className="gameWorkspace">
        {screen !== Screen.Claims && <InterviewNotice />}
        <Resignations g={g} />
        <div className="kitWorkspace">
          <main
            onClickCapture={(e) => {
              if (
                e.target instanceof Element &&
                e.target.closest(".measureToggles:not([open]) > summary")
              )
                guide.riskIntroduction();
            }}
          >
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
                  {!guide.topic && (
                    <button
                      className="kitToggle"
                      onClick={() => guide.open(byScreen[screen])}
                    >
                      <BookOpen size={15} /> Show guide
                    </button>
                  )}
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
          {guide.topic && (
            <Guide
              key={guide.topic + guide.replay}
              topic={guide.topic}
              open={guide.open}
              hide={guide.hide}
              show={show}
            />
          )}
        </div>
      </div>
      {notice &&
        !dialog &&
        !editionDue(g) &&
        !g.audit.pending &&
        !showingWin && <AwardNotice key={notice} id={notice} show={show} />}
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
            key={dialog}
            badge={badge}
            openTopic={guide.open}
            financeReplay={guide.financeReplay}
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
