import { CarrierText } from "../components/Carrier";
import { getLanguage, subscribeLanguage, translator } from "../lib/i18n";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Radio, History, Building2, BookOpen } from "lucide-react";
import { Artwork } from "../features/learning/Art";
import { Guide, AwardNotice, useGuide } from "../features/learning/Guide";
import { byScreen } from "../features/learning/lessons";
import { useCareer } from "../stores/career";
import {
  mutedHeadline,
  routineCards,
  useMutedMessages,
} from "../stores/messages";
import type { Badge } from "../lib/achievements";
import {
  useGame,
  screen,
  speed,
  changeSpeed,
  annualReportPause,
  workforceAlertDue,
  closeAnnualReport,
  editionDue,
  reviewing,
} from "../stores/game";
import { city, grouped } from "../lib/format";
import { Screen, screenNames } from "../lib/screens";
import { DailyPaper } from "../features/news/DailyPaper";
import { InterviewNotice, InterviewModal } from "../features/claims/Interview";
import { AuditNotice } from "../features/audit/AuditNotice";
import { RoutineDecision } from "../features/news/Decisions";
import type { Section } from "../features/finance/Statement";
import { CampaignCenter } from "../features/company/CampaignCenter";
import { sections } from "../features/company/sections";
import { panels } from "./panels";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Resignations } from "../features/workforce/Resignations";
import { WorkforceAlert } from "../features/workforce/WorkforceAlert";
import { Dialog } from "./Dialog";

const tr = translator("app");

function NewsFeed({ news }: { news: string[] }) {
  const [copies, setCopies] = useState(2);
  const sizeNewsTrack = useCallback((track: HTMLDivElement | null) => {
    const feed = track?.parentElement;
    const lap = track?.firstElementChild;
    if (!track || !feed || !lap) return;
    const observer = new ResizeObserver(() => {
      const width = lap.getBoundingClientRect().width;
      if (!width) return;
      // Scroll one lap at 42 px/s and keep the viewport filled as it exits.
      track.style.setProperty("--lap", `${width}px`);
      track.style.animationDuration = `${width / 42}s`;
      setCopies(1 + Math.ceil(feed.getBoundingClientRect().width / width));
    });
    observer.observe(feed);
    observer.observe(lap);
    return () => observer.disconnect();
  }, []);
  const headlines = news.filter((n) => !mutedHeadline(n)).map((n) => tr(n));
  const items = headlines.map((headline, i) => (
    <span key={i} title={headline}>
      <CarrierText>{headline}</CarrierText>
    </span>
  ));
  return (
    <div
      className="feed"
      tabIndex={0}
      role="region"
      aria-label={tr("Live news")}
      aria-live="polite"
    >
      <div className="feedTrack" ref={sizeNewsTrack} key={headlines[0]}>
        <div>{items}</div>
        {Array.from({ length: copies - 1 }, (_, i) => (
          <div key={i} aria-hidden="true">
            {items}
          </div>
        ))}
      </div>
    </div>
  );
}

export function App() {
  useSyncExternalStore(subscribeLanguage, getLanguage);
  const g = useGame(),
    [requestedDialog, setDialog] = useState(g.campaign ? "" : "New company"),
    yearEnd = annualReportPause !== undefined,
    dialog = yearEnd ? "Annual reports" : requestedDialog,
    [focus, setFocus] = useState<Section>(),
    [badge, setBadge] = useState<Badge>(),
    { component: Panel, heading } = panels[screen];
  function show(name: string, selected?: Badge) {
    if (yearEnd && !name) {
      if (requestedDialog === "Annual reports") setDialog("");
      closeAnnualReport();
      return;
    }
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
  useMutedMessages();
  const requests = routineCards(g.cards, reviewing);
  const request = requests.find((card) => card.id === reviewing) ?? requests[0];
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
  }, [dialog, g, yearEnd, requestedDialog]);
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
        {screen === Screen.Country ? <InterviewModal /> : <InterviewNotice />}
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
                  <h1>{tr(heading ?? screenNames[screen])}</h1>
                  <span>
                    <Building2 size={16} /> {city(g.office)} {tr("HQ ·")}{" "}
                    {grouped(g.policies)}{" "}
                    {tr(g.policies === 1 ? "policy" : "policies")}
                  </span>
                  {!guide.topic && (
                    <button
                      className="kitToggle"
                      onClick={() => guide.open(byScreen[screen])}
                    >
                      <BookOpen size={15} /> {tr("Show guide")}
                    </button>
                  )}
                </div>
                <Panel />
              </div>
            )}
            {g.ending && (
              <button className="end" onClick={() => show("New company")}>
                {tr(g.ending)} {tr("· Start new game")}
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
          {tr("Live news")}
        </button>
        <NewsFeed news={g.news} />
        {!g.ending && request && !editionDue(g) && (
          <RoutineDecision
            key={request.id}
            card={request}
            pending={requests.length}
          />
        )}
        <button title={tr("News archive")} onClick={() => show("News archive")}>
          <History size={17} />
        </button>
      </footer>
      {sections.includes(dialog) ? (
        <CampaignCenter initial={dialog} close={() => show("")} />
      ) : (
        dialog && (
          <Dialog
            key={yearEnd ? "year-end" : dialog}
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
      {yearEnd ? null : g.audit.pending && !g.ending ? (
        <AuditNotice close={() => show("")} />
      ) : !g.ending && editionDue(g) ? (
        <DailyPaper />
      ) : (
        !dialog && !g.ending && workforceAlertDue() && <WorkforceAlert />
      )}
    </>
  );
}
