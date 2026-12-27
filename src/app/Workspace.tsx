import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Building2, Maximize2, Minimize2, X } from "lucide-react";
import { usePhone } from "../components/usePhone";
import { Guide, type Show, type useGuide } from "../features/learning/Guide";
import { byScreen } from "../features/learning/lessons";
import { Country } from "../features/map/Country";
import { city, grouped } from "../lib/format";
import { translator } from "../lib/i18n";
import { Screen, screenNames } from "../lib/screens";
import { go, screen, useGame } from "../stores/game";
import { currentStep, type Session } from "../stores/tutorial";
import { panels, type PageId } from "./panels";

const tr = translator("app");

export function closePage() {
  const button = document.querySelector<HTMLElement>(
    '.management [aria-current="page"], .dock > nav .current',
  );
  go(Screen.Country);
  button?.focus({ preventScroll: true });
}

function Page({
  id,
  phone,
  showGuide,
  rail,
}: {
  id: PageId;
  phone: boolean;
  showGuide?: () => void;
  rail: ReactNode;
}) {
  const g = useGame();
  const [maximized, setMaximized] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const { component: Panel, icon: Icon } = panels[id];
  const resizeLabel = tr(maximized ? "Restore page" : "Maximize page");
  const Resize = maximized ? Minimize2 : Maximize2;
  useLayoutEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, []);
  const heading = (
    <div className="pageHeading">
      {!phone && <Icon size={22} />}
      <h1 id="pageTitle" tabIndex={-1} ref={title}>
        {tr(screenNames[id])}
      </h1>
      <span>
        <Building2 size={16} /> {city(g.office)} {tr("HQ")}
        <span>
          {grouped(g.policies)} {tr(g.policies === 1 ? "policy" : "policies")}
        </span>
      </span>
      {!rail && showGuide && (
        <button className="kitToggle" onClick={showGuide}>
          <BookOpen size={15} /> {tr("Show guide")}
        </button>
      )}
      {!phone && (
        <div className="pageTools">
          <button
            title={resizeLabel}
            aria-label={resizeLabel}
            onClick={() => setMaximized(!maximized)}
          >
            <Resize size={17} />
          </button>
          <button
            title={tr("Close page and return to map")}
            aria-label={tr("Close page and return to map")}
            onClick={closePage}
          >
            <X size={21} />
          </button>
        </div>
      )}
    </div>
  );
  return (
    <div
      className="pageLayer"
      data-maximized={phone || maximized || undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget) closePage();
      }}
    >
      <section className="pageWindow" aria-labelledby="pageTitle">
        {!phone && heading}
        <div className="kitWorkspace">
          <div className="page">
            {phone && heading}
            <Panel />
          </div>
          {rail}
        </div>
      </section>
    </div>
  );
}

export function Workspace({
  guide,
  show,
  session,
}: {
  guide: ReturnType<typeof useGuide>;
  show: Show;
  session?: Session;
}) {
  const g = useGame();
  const phone = usePhone();
  const home = screen === Screen.Country;
  const rail = !session && guide.topic && (
    <Guide
      key={guide.topic + guide.replay}
      topic={guide.topic}
      open={guide.open}
      hide={guide.hide}
      show={show}
    />
  );
  return (
    <main
      onClickCapture={(e) => {
        if (
          !session &&
          e.target instanceof Element &&
          e.target.closest('[data-guide="measures"] .ruleRow')
        )
          guide.riskIntroduction();
      }}
    >
      {(home || !phone) && (
        <div
          className="kitWorkspace countryWorkspace"
          inert={!home}
          aria-hidden={!home}
        >
          <div className="mapSurface">
            <Country
              key={
                session
                  ? `lesson-${session.attempt}`
                  : (g.campaign?.id ?? g.seed)
              }
              background={!home}
              portfolio={
                home &&
                session?.state === "playing" &&
                !!currentStep(session)?.activity
              }
            />
          </div>
          {home && rail}
        </div>
      )}
      {screen !== Screen.Country && (
        <Page
          key={screen}
          id={screen}
          phone={phone}
          rail={rail}
          showGuide={session ? undefined : () => guide.open(byScreen[screen])}
        />
      )}
      {g.ending && !session && (
        <button className="end" onClick={() => show("New company")}>
          {tr(g.ending)} <span>{tr("Start new game")}</span>
        </button>
      )}
    </main>
  );
}
