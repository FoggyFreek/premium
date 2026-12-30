import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  ChartSpline,
  Check,
  ChevronDown,
  CircleHelp,
  FastForward,
  Lightbulb,
  ListChecks,
  LogOut,
  Minus,
  MousePointerClick,
  Pause,
  RotateCcw,
  Skull,
  Target,
  TriangleAlert,
} from "lucide-react";
import { ShareBar } from "../../components/Metrics";
import type { Game } from "../../engine/model";
import { lessons } from "../../lib/tutorial/lessons";
import { metric } from "../../lib/tutorial/metrics";
import { grouped } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { screenNames } from "../../lib/screens";
import { screen, speed, useGame, changeSpeed } from "../../stores/game";
import {
  completeStep,
  currentStep,
  leaveTutorial,
  nextLesson,
  playOn,
  restartLesson,
  showStep,
  startLesson,
  type Session,
} from "../../stores/tutorial";
import { LessonChart } from "./LessonChart";
import { metricText } from "./metricText";
import { useSpotlight } from "./useSpotlight";

const tr = translator("tutorial");

function revocationReason(g: Game) {
  const review = g.solvencyReview;
  if (review?.day === g.day) {
    if (review.outcome === "failedA")
      return tr(
        "Check A failed. After three months, solvency was no higher than on your warning day.",
      );
    if (review.outcome === "failedB")
      return tr(
        "Check B failed. Six months after the warning, solvency was still at or below 100%.",
      );
    if (review.outcome === "relapse")
      return tr(
        "Solvency fell back to 100% or less after check B. You only get one warning.",
      );
  }
  return tr("The regulator revoked your licence after repeated violations.");
}

function Kit() {
  return (
    <svg className="coachFox" aria-hidden="true">
      <use href="#kit-fox" />
    </svg>
  );
}

// A native modal makes everything outside it inert. Keep the current
// instruction with the decision while the floating coach is suspended.
export function KitHint({ session }: { session: Session }) {
  const step = currentStep(session);
  if (!step || session.state !== "playing") return null;
  return (
    <aside className="coachHint" aria-label={tr("Kit")}>
      <Kit />
      <span>{tr(step.text)}</span>
    </aside>
  );
}

function Stats({ session }: { session: Session }) {
  const g = useGame();
  return (
    <dl className="coachStats">
      {session.lesson.stats.map((id, i) => {
        const m = metric(id),
          now = m.value(g),
          from = session.opening[i],
          shift = now - from;
        const before = metricText(m, from),
          after = metricText(m, m.total ? shift : now);
        const changed = m.total ? !!shift : before !== after;
        const better = shift > 0 === (m.better === "high");
        return (
          <div key={id}>
            <dt>{tr(m.label)}</dt>
            <dd
              className={changed && m.better ? (better ? "good" : "bad") : ""}
            >
              {!m.total && changed && (
                <span>
                  {before} <ArrowRight size={12} />
                </span>
              )}
              {after}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

// Only the opening question and debrief are modal. The player uses the
// actual game between them, including its own dialogs and keyboard controls.
function Briefing({
  children,
  minimize,
}: {
  children: ReactNode;
  minimize: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>(".coachActions .primary")?.focus({
      preventScroll: true,
    });
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="coach coachBrief"
      aria-labelledby="coachTitle"
      onCancel={(e) => {
        e.preventDefault();
        minimize();
      }}
    >
      {children}
    </dialog>
  );
}

export function Coach({
  session,
  lessonList,
  found,
  suspended = false,
}: {
  session: Session;
  lessonList: () => void;
  found: () => void;
  suspended?: boolean;
}) {
  const g = useGame();
  const { lesson, state } = session;
  const [intro, setIntro] = useState(true);
  const [review, setReview] = useState(false);
  const [collapsed, collapse] = useState(false);
  const [chart, setChart] = useState(false);
  const [missingSelection, setMissingSelection] = useState(false);
  const finished = state !== "playing";
  const step = !finished ? currentStep(session) : undefined;
  const brief = finished || intro;
  const away = step?.screen !== undefined && screen !== step.screen;
  const next = nextLesson(lesson.id);
  const days = g.day - session.first;
  const waiting = step?.days !== undefined;
  const { card, point, ready } = useSpotlight(
    !suspended && !brief && !collapsed ? step : undefined,
    session.retry || missingSelection,
    missingSelection ? setMissingSelection : undefined,
  );

  useEffect(() => {
    if (!step?.click || away || suspended || brief) return;
    const selector = step.click;
    function follow(e: MouseEvent) {
      if (e.target instanceof Element && e.target.closest(selector))
        completeStep();
    }
    // A control may open a dialog and suspend Kit during this same click.
    document.addEventListener("click", follow, true);
    return () => document.removeEventListener("click", follow, true);
  }, [step, away, suspended, brief]);

  useLayoutEffect(() => {
    collapse(false);
    setMissingSelection(false);
    setChart(state !== "playing");
    setReview(false);
  }, [step, state]);

  if (suspended) return null;
  const minimize = () => {
    setIntro(false);
    collapse(true);
  };
  const controls = (
    <div className="coachBar">
      <Kit />
      <div>
        <strong>{tr("Kit")}</strong>
        <span>
          {brief
            ? tr(
                "Lesson {0} of {1}",
                lessons.indexOf(lesson) + 1,
                lessons.length,
              )
            : tr("Step {0} of {1}", session.step + 1, lesson.steps.length)}
        </span>
      </div>
      {!brief && (
        <button
          title={tr("Back to the goal")}
          aria-label={tr("Back to the goal")}
          onClick={() => {
            if (speed) changeSpeed(0);
            setReview(!review);
          }}
          aria-expanded={review}
        >
          <CircleHelp size={17} />
        </button>
      )}
      <button
        title={tr("Restart lesson")}
        aria-label={tr("Restart lesson")}
        onClick={restartLesson}
      >
        <RotateCcw size={16} />
      </button>
      <button
        title={tr("All lessons")}
        aria-label={tr("All lessons")}
        onClick={() => {
          if (speed) changeSpeed(0);
          lessonList();
        }}
      >
        <ListChecks size={18} />
      </button>
      <button
        title={tr("Minimize Kit")}
        aria-label={tr("Minimize Kit")}
        onClick={minimize}
      >
        <Minus size={17} />
      </button>
      <button
        title={tr("Leave tutorial")}
        aria-label={tr("Leave tutorial")}
        onClick={leaveTutorial}
      >
        <LogOut size={16} />
      </button>
    </div>
  );
  const purpose = (
    <div className="coachPurpose">
      <div>
        <Target size={19} />
        <div>
          <small>{tr("Goal")}</small>
          <p>{tr(lesson.goal)}</p>
        </div>
      </div>
      {lesson.problem && (
        <div className="coachProblem">
          <TriangleAlert size={18} />
          <div>
            <small>{tr("The problem")}</small>
            <p>{tr(lesson.problem)}</p>
          </div>
        </div>
      )}
      {lesson.consideration && (
        <div className="coachConsider">
          <Lightbulb size={19} />
          <div>
            <small>{tr("What to consider")}</small>
            <p>{tr(lesson.consideration)}</p>
          </div>
        </div>
      )}
    </div>
  );
  const comparison = lesson.compare && (
    <details
      className="coachCompare"
      open={chart}
      onToggle={(e) => setChart(e.currentTarget.open)}
    >
      <summary>
        <ChartSpline size={17} />
        {tr("Compare outcomes")}
        <ChevronDown size={16} />
      </summary>
      {chart && <LessonChart lesson={lesson} trace={session.trace} />}
    </details>
  );
  const run = step && (waiting || lesson.compare) && (
    <button className={waiting ? "primary" : "secondary"} onClick={playOn}>
      {speed ? <Pause size={16} /> : <FastForward size={16} />}
      {speed
        ? tr("Pause")
        : !waiting
          ? tr("Run anyway")
          : step.days === undefined || step.done
            ? tr("Play on")
            : tr(
                "Play {0} days",
                grouped(Math.max(0, session.since + step.days - g.day)),
              )}
    </button>
  );

  if (collapsed)
    return createPortal(
      <button
        className="coachRestore"
        onClick={() => collapse(false)}
        aria-label={tr("Show Kit")}
        title={tr("Show Kit")}
      >
        <Kit />
        {tr("Kit")}
      </button>,
      document.body,
    );
  if (brief)
    return createPortal(
      <Briefing minimize={minimize}>
        {controls}
        <h2 id="coachTitle">{tr(lesson.title)}</h2>
        {!finished ? (
          <>
            {purpose}
            <div className="coachActions">
              <button className="primary" onClick={() => setIntro(false)}>
                {tr("Let’s begin")}
                <ArrowRight size={17} />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="coachOutcome" role="status">
              {state === "failed" ? (
                <strong className="bad">
                  <Skull size={20} />
                  {tr(g.ending)}
                </strong>
              ) : (
                <strong className="good">
                  <Check size={19} />
                  {days
                    ? tr("Your result after {0} days", grouped(days))
                    : tr("Your result")}
                </strong>
              )}
              <Stats session={session} />
              <div className="coachTakeaway">
                <Lightbulb size={19} />
                <div>
                  <small>
                    {tr(state === "failed" ? "Why it matters" : "What changed")}
                  </small>
                  {state === "failed" && g.ending === "Bankrupt" && (
                    <p>
                      {tr(
                        "Your solvency fell below 100%. You ran out of capital to cover your risks.",
                      )}
                    </p>
                  )}
                  {state === "failed" && g.ending === "Licence revoked" && (
                    <p>{revocationReason(g)}</p>
                  )}
                  <p>
                    {tr(
                      lesson.consequence,
                      ...(lesson.consequenceArgs?.(g) ?? []),
                    )}
                  </p>
                </div>
              </div>
            </div>
            {comparison}
            <div className="coachActions">
              {state === "failed" ? (
                <button className="primary" onClick={restartLesson}>
                  <RotateCcw size={16} />
                  {tr("Try again")}
                </button>
              ) : next ? (
                <button
                  className="primary"
                  onClick={() => startLesson(next.id)}
                >
                  {tr(next.title)}
                  <ArrowRight size={16} />
                </button>
              ) : (
                <button className="primary" onClick={found}>
                  {tr("Start a company")}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </>
        )}
      </Briefing>,
      document.body,
    );

  return createPortal(
    <section
      ref={card}
      className="coach coachBubble"
      data-portfolio={step?.activity && !away ? true : undefined}
      aria-label={tr("Tutorial")}
    >
      <div className="coachScroll">
        {controls}
        <ShareBar share={(session.step + 1) / lesson.steps.length} />
        {review && purpose}
        {step && (
          <>
            <div className="coachPrompt" aria-live="polite" aria-atomic="true">
              <small>
                {tr(waiting && !step.solve ? "Watch the result" : "Your move")}
              </small>
              <h2>{tr(step.title)}</h2>
              <p>{tr(step.text)}</p>
              {(session.retry || missingSelection) && !away && (
                <p className="coachRetry" role="alert">
                  {tr(
                    step.hint ?? "Check the highlighted choice and try again.",
                  )}
                </p>
              )}
            </div>
            {waiting && <Stats session={session} />}
            <div className="coachActions">
              {away ? (
                <button className="primary" onClick={showStep}>
                  {tr("Open {0}", tr(screenNames[step.screen!]))}
                  <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  {step.target && !step.activity && (
                    <button
                      className={
                        waiting || step.visit || step.confirm
                          ? "secondary"
                          : "primary"
                      }
                      onClick={point}
                    >
                      <MousePointerClick size={16} /> {tr("Show me")}
                    </button>
                  )}
                  {step.visit || step.confirm ? (
                    <button
                      className="primary"
                      onClick={() => {
                        if (!ready()) {
                          setMissingSelection(true);
                          point();
                          return;
                        }
                        completeStep();
                      }}
                    >
                      <Check size={16} />
                      {tr(step.confirm ? "Check setting" : "I’ve checked")}
                    </button>
                  ) : (
                    run
                  )}
                </>
              )}
            </div>
            {waiting && !step.activity && comparison}
          </>
        )}
      </div>
    </section>,
    document.body,
  );
}
