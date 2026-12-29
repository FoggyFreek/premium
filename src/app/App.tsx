import { CarrierText } from "../components/Carrier";
import { ActionSlot } from "../components/Toolbar";
import { getLanguage, subscribeLanguage, translator } from "../lib/i18n";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Radio, History } from "lucide-react";
import { Artwork } from "../features/learning/Art";
import { Coach, KitHint } from "../features/learning/Coach";
import { AwardNotice, useGuide } from "../features/learning/Guide";
import { useCareer } from "../stores/career";
import { leaveTutorial, useTutorial } from "../stores/tutorial";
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
  interviewFocus,
  releaseNotice,
  checkRelease,
  continueUnranked,
} from "../stores/game";
import { Screen } from "../lib/screens";
import { DailyPaper } from "../features/news/DailyPaper";
import { InterviewNotice, InterviewModal } from "../features/claims/Interview";
import { RoutineDecision } from "../features/news/Decisions";
import type { Section } from "../features/finance/Statement";
import { CampaignCenter } from "../features/company/CampaignCenter";
import { sections } from "../features/company/sections";
import { closePage, Workspace } from "./Workspace";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Resignations } from "../features/workforce/Resignations";
import { WorkforceAlert } from "../features/workforce/WorkforceAlert";
import { Dialog } from "./Dialog";

const tr = translator("app");

function ReleaseNotice({
  notice,
}: {
  notice: NonNullable<ReturnType<typeof releaseNotice>>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <dialog
      className="dialog"
      aria-labelledby="release-title"
      ref={(element) => {
        if (element && !element.open) element.showModal();
      }}
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="release-title">
        {tr(notice === "old" ? "Previous balance" : "Ranked game paused")}
      </h2>
      {notice === "old" ? (
        <>
          <p>
            {tr(
              "This company started on an older balance. You can finish it outside the leaderboard.",
            )}
          </p>
          <button className="primary" onClick={continueUnranked}>
            {tr("Continue unranked")}
          </button>
        </>
      ) : notice === "stale" ? (
        <>
          <p>
            {tr(
              "The balance has changed. Reload to continue this company unranked or start a new ranked game.",
            )}
          </p>
          <button className="primary" onClick={() => location.reload()}>
            {tr("Reload game")}
          </button>
        </>
      ) : (
        <>
          <p>{tr("Connect to check the ranked balance and try again.")}</p>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await checkRelease();
              setBusy(false);
            }}
          >
            {tr("Retry")}
          </button>
        </>
      )}
    </dialog>
  );
}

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
  const balanceNotice = releaseNotice();
  useSyncExternalStore(subscribeLanguage, getLanguage);
  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);
  const g = useGame(),
    { session } = useTutorial(),
    [requestedDialog, setDialog] = useState(g.campaign ? "" : "New company"),
    yearEnd = annualReportPause !== undefined,
    edition = editionDue(g),
    dialog = yearEnd
      ? "Annual reports"
      : g.ending && edition
        ? ""
        : requestedDialog,
    [focus, setFocus] = useState<Section>(),
    [badge, setBadge] = useState<Badge>();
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
    // A new company always replaces the player's own, never a lesson's.
    if (name === "New company") leaveTutorial();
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
      if (e.key === "Escape" && !e.defaultPrevented && !e.repeat) {
        if (document.querySelector("dialog[open], [popover]:popover-open"))
          return;
        if (dialog) show("");
        else if (screen !== Screen.Country) closePage();
        return;
      }
      if (
        g.campaign?.mode === "sandbox" &&
        !g.ending &&
        import.meta.env?.DEV &&
        e.ctrlKey &&
        e.shiftKey &&
        e.code === "KeyB"
      ) {
        e.preventDefault();
        show("Balance controls");
      }
      if (
        e.code === "Space" &&
        (e.target === document.body ||
          e.target === document.getElementById("pageTitle"))
      ) {
        e.preventDefault();
        changeSpeed(speed ? 0 : 1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [dialog, g, yearEnd, requestedDialog]);
  useEffect(() => {
    if (g.ending && !session) show(g.ending);
  }, [g.ending]);
  // Without a company to return to, leaving a lesson leads to the setup form.
  useEffect(() => {
    if (!session && !g.campaign) setDialog("New company");
  }, [session]);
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
      <Sidebar actionSlot={setActionSlot} />
      <div className="gameWorkspace">
        {screen === Screen.Country ? (
          <InterviewModal
            hint={
              session?.lesson.id === "interview" && (
                <KitHint session={session} />
              )
            }
          />
        ) : (
          <InterviewNotice />
        )}
        <Resignations g={g} />
        <ActionSlot value={actionSlot}>
          <Workspace guide={guide} show={show} session={session} />
        </ActionSlot>
      </div>
      {session && (
        <Coach
          key={session.attempt}
          session={session}
          suspended={!!dialog || edition || interviewFocus !== undefined}
          lessonList={() => show("Tutorial")}
          found={() => show("New company")}
        />
      )}
      {!session && notice && !dialog && !edition && !showingWin && (
        <AwardNotice key={notice} id={notice} show={show} />
      )}
      <footer>
        <button onClick={() => show("News archive")}>
          <Radio size={18} />
          {tr("Live news")}
        </button>
        <NewsFeed news={g.news} />
        {!g.ending && request && !edition && (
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
        <CampaignCenter
          initial={dialog}
          close={() => show("")}
          onLaunch={() => show("Welcome to Valdoria")}
        />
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
      {/* Dispatch is blocked until the release notice is resolved. */}
      {balanceNotice ? (
        <ReleaseNotice notice={balanceNotice} />
      ) : yearEnd ? null : edition ? (
        <DailyPaper
          onNavigate={() => show("")}
          onSolvency={() => show("Solvency breakdown")}
          hint={
            session?.lesson.id === "events" && <KitHint session={session} />
          }
        />
      ) : (
        !dialog && !g.ending && workforceAlertDue() && <WorkforceAlert />
      )}
    </>
  );
}
