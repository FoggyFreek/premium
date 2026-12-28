import { ShareBar } from "../../components/Metrics";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MuteMessage } from "../../components/EventMessages";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  CloudLightning,
  Compass,
  Lightbulb,
  Sparkles,
  X,
} from "lucide-react";
import {
  achievements,
  earlySolvencyLoss,
  type Badge,
  type Topic,
} from "../../lib/achievements";
import { Screen, type ScreenId } from "../../lib/screens";
import { dismiss, setGuide, useCareer, visit } from "../../stores/career";
import { go, openUnderwriting, useGame } from "../../stores/game";
import {
  byScreen,
  chapters,
  destination,
  label,
  type Lesson,
  lessonFor,
  lessons,
  suggestion,
} from "./lessons";
import { Medal, Skyline } from "./Art";
import { translator } from "../../lib/i18n";

const tr = translator("learning");

export type OpenTopic = (t: Topic) => void;
export type Show = (name: string, badge?: Badge) => void;

// Navigation stays in the app. A manual replay works even with automatic tips off.
export function useGuide(screen: ScreenId, show: Show) {
  const g = useGame(),
    { enabled, notices } = useCareer();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [replay, setReplay] = useState(0);
  const requested = useRef<Topic | null>(null);
  const [financeReplay, setFinanceReplay] = useState<Topic | null>(null);
  useLayoutEffect(() => {
    const id = byScreen[screen];
    const manual = requested.current;
    requested.current = null;
    const first = g.campaign && !g.ending && visit(manual ?? id);
    setTopic(manual ?? (first ? id : null));
  }, [screen, g, g.ending, enabled]);
  function hide() {
    if (topic && notices.includes(topic)) dismiss(topic);
    setTopic(null);
  }
  function open(id: Topic) {
    const target = destination(id);
    if (topic && notices.includes(topic)) dismiss(topic);
    if (typeof target === "string") {
      setFinanceReplay(id);
      show(target);
      return;
    }
    if (g.office < 0 && target !== Screen.Country) {
      show("Field guide");
      return;
    }
    show("");
    if (screen === target) {
      if (target === Screen.Underwriting) openUnderwriting("Underwriter");
      visit(id);
      setTopic(id);
      setReplay((n) => n + 1);
    } else {
      requested.current = id;
      go(target);
    }
  }
  function riskIntroduction() {
    if (screen === Screen.Products && !g.ending && visit("measure"))
      setTopic("measure");
  }
  return {
    topic,
    replay,
    hide,
    open,
    riskIntroduction,
    financeReplay,
    clearFinance: () => setFinanceReplay(null),
  };
}

export function Preferences({ compact = false }: { compact?: boolean }) {
  const { enabled, warning } = useCareer();
  return (
    <div className={compact ? "kitSwitch" : "kitPreferences"}>
      <label>
        {compact && (
          <svg width="30" height="27" aria-hidden="true">
            <use href="#kit-fox" />
          </svg>
        )}
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setGuide(e.target.checked)}
        />
        {tr("Show Kit on first visits")}
      </label>
      <p>
        {tr(
          compact
            ? "Replay introductions in the Field guide."
            : "Replay any introduction from the Field guide. Achievements stay on across companies in this browser.",
        )}
      </p>
      {warning && (
        <p className="bad" role="alert">
          {tr(
            "Couldn’t save guide settings and achievements. Check browser storage.",
          )}
        </p>
      )}
    </div>
  );
}

export function GuideIndex({ open }: { open: OpenTopic }) {
  const g = useGame(),
    { seen } = useCareer();
  const [preview, pick] = useState<Topic>();
  if (preview)
    return (
      <div className="kitPreview">
        <Reading topic={preview} />
        <p>{tr("Open your headquarters to try this in the game.")}</p>
        <button className="primary" onClick={() => open("office")}>
          {tr("Choose a capital")}
        </button>
        <button className="kitLink" onClick={() => pick(undefined)}>
          {tr("All introductions")}
        </button>
      </div>
    );
  return (
    <>
      <Preferences />
      <div className="kitChapters">
        {chapters.map(([name, ids]) => (
          <section key={name}>
            <h3>{tr(name)}</h3>
            {ids.map((id) => (
              <button
                key={id}
                aria-label={tr("Replay {0}", tr(label(id)))}
                onClick={() => {
                  const target = destination(id);
                  if (
                    g.office < 0 &&
                    typeof target === "number" &&
                    target !== Screen.Country
                  )
                    pick(id);
                  else open(id);
                }}
              >
                <span>
                  <b>{tr(label(id))}</b>
                  <p>{tr(lessonFor(g, id).title)}</p>
                </span>
                {seen.includes(id) ? (
                  <Check className="good" size={16} />
                ) : (
                  <ChevronRight size={16} />
                )}
              </button>
            ))}
          </section>
        ))}
      </div>
      <h3>{tr("Reference notes")}</h3>
    </>
  );
}

function Reading({ topic }: { topic: Topic }) {
  const lesson = lessons[topic];
  return (
    <>
      <h3>{tr(lesson.title)}</h3>
      <p>{tr(lesson.intro)}</p>
      {lesson.steps.map(([name, copy]) => (
        <p key={name}>
          <strong>{tr(name)}</strong> · {tr(copy)}
        </p>
      ))}
    </>
  );
}
export function FinanceGuide({
  topic,
  replay,
  open,
}: {
  topic: Topic;
  replay: boolean;
  open: OpenTopic;
}) {
  const [visible, toggle] = useState(replay);
  const g = useGame(),
    next = suggestion(g, topic);
  useLayoutEffect(() => {
    if (visit(topic)) toggle(true);
  }, [topic]);
  return (
    <>
      <div className="kitFinanceHeader">
        <h2>{tr(label(topic))}</h2>
        <button
          className="kitToggle"
          aria-expanded={visible}
          aria-label={tr(visible ? "Hide guide" : "Show guide")}
          onClick={() => toggle(!visible)}
        >
          <BookOpen size={15} />
          <span>{tr(visible ? "Hide guide" : "Show guide")}</span>
        </button>
      </div>
      {visible && (
        <div className="kitReading">
          <Reading topic={topic} />
          {!g.ending && (
            <button className="kitLink" onClick={() => open(next)}>
              {tr("Go to")} {tr(label(next))} <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
    </>
  );
}

// Pointers observe real controls. They never perform an insurance decision.
function usePointer(topic: Topic, steps: Lesson["steps"], active: boolean) {
  const [step, select] = useState(0);
  const selector = steps[step][2];
  // The planner can open from the catalogue, a shortcut or another screen.
  useEffect(() => {
    if (!active || topic !== "campaign") return;
    const panel = document.querySelector("main .pv");
    const forecast = steps[1][2];
    if (!panel || !forecast) return;
    const followPlanner = () => select(panel.querySelector(forecast) ? 1 : 0);
    followPlanner();
    const observer = new window.MutationObserver(followPlanner);
    observer.observe(panel, { childList: true });
    return () => observer.disconnect();
  }, [topic, steps, active]);
  useEffect(() => {
    if (!active || topic === "campaign") return;
    const root = document.querySelector("main");
    if (!root) return;
    function follow(e: Event) {
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (topic === "product") {
        if (el.closest(".pickLine button")) select(1);
        if (e.type === "input" && el.closest(".tariffTerms")) select(2);
      } else if (step === 0 && selector && el.closest(selector)) select(1);
    }
    root.addEventListener("click", follow);
    root.addEventListener("input", follow);
    return () => {
      root.removeEventListener("click", follow);
      root.removeEventListener("input", follow);
    };
  }, [topic, step, selector, active]);
  function point(index: number) {
    select(index);
    const target = steps[index][2];
    if (target && topic !== "office")
      document
        .querySelector("main " + target)
        ?.scrollIntoView?.({ block: "center", inline: "nearest" });
  }
  return { step, point, selector };
}

type GuideProps = {
  topic: Topic;
  hide: () => void;
  open: OpenTopic;
  show: Show;
};
export function Guide({ topic, hide, open, show }: GuideProps) {
  const g = useGame(),
    { notices, earned } = useCareer(),
    lesson = lessonFor(g, topic);
  const win = notices.includes(topic);
  const { step, point, selector } = usePointer(topic, lesson.steps, !win);
  const next = suggestion(g, topic);
  const [expanded, expand] = useState(false);
  const badge = achievements[topic];
  const nextButton = (
    <button className="primary" onClick={() => open(next)}>
      {tr("Go to")} {tr(label(next))} <ArrowRight size={15} />
    </button>
  );
  return (
    <section
      aria-label={tr("Kit’s guide")}
      className={"kitRail" + (expanded ? " kitExpanded" : "")}
    >
      {!win && selector && (
        <style>{`:is(main, nav) ${selector}${selector.startsWith(".site.city") ? " i" : ""} {outline:1.5px solid var(--gold);outline-offset:3px;box-shadow:0 0 0 6px #ffbd3b0d;scroll-margin-block:28px}`}</style>
      )}
      <div className="kitCard">
        <button
          className="kitClose"
          title={tr("Hide guide")}
          aria-label={tr("Hide guide")}
          onClick={hide}
        >
          <X size={17} />
        </button>
        {win ? (
          <div className="kitWin" role="status">
            <div className="kitRays">
              <small>
                <Sparkles size={16} />
                {tr("Achievement unlocked")}
              </small>
              <Medal id={topic} size={126} />
            </div>
            <div className="kitBody">
              <h2>{tr(badge.name)}</h2>
              <p>{tr(badge.hint)}</p>
              <button
                className="kitLink"
                onClick={() => {
                  hide();
                  show("Achievements");
                }}
              >
                {tr("View achievements")} <ArrowUpRight size={15} />
              </button>
              <div className="kitNext">
                <small>
                  <Compass size={15} /> {tr("Try next")}
                </small>
                <h3>{tr(lessonFor(g, next).title)}</h3>
                {nextButton}
              </div>
              <button className="kitStay" onClick={hide}>
                {tr("Stay here")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <Skyline />
            <div className="kitBody">
              <small>
                <Compass size={15} />
                {tr(
                  "Kit’s guide · {0} · v{1}",
                  tr(earned[topic] ? "Refresher" : "Introduction"),
                  g.balanceVersion,
                )}
              </small>
              <h2>{tr(lesson.title)}</h2>
              <ShareBar share={(step + 1) / lesson.steps.length} />
              {step === 0 && <p className="kitIntro">{tr(lesson.intro)}</p>}
              <div className="kitSteps">
                {lesson.steps.map(([title, text], i) => (
                  <button
                    key={title}
                    aria-current={i === step ? "step" : undefined}
                    className={i < step ? "kitPast" : ""}
                    onClick={() => point(i)}
                  >
                    <span>{i < step ? <Check size={14} /> : i + 1}</span>
                    <span>
                      {tr(title)}
                      {i === step && <p>{tr(text)}</p>}
                    </span>
                    {i === step && <ChevronRight size={16} />}
                  </button>
                ))}
              </div>
              <button
                className="kitReward"
                onClick={() => show("Achievements", topic)}
              >
                <Medal id={topic} size={48} />
                <span>
                  <small>{tr(earned[topic] ? "Earned" : "Achievement")}</small>
                  <strong>{tr(badge.name)}</strong>
                </span>
                <ChevronRight size={16} />
              </button>
              <div className="kitContinue">
                {step < lesson.steps.length - 1 ? (
                  <button className="kitLink" onClick={() => point(step + 1)}>
                    {tr("Next step")} <ArrowRight size={14} />
                  </button>
                ) : (
                  nextButton
                )}
              </div>
              <button
                className="kitMore"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                {tr(expanded ? "Less" : "All steps")}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function AwardNotice({ id, show }: { id: Badge; show: Show }) {
  const badge = achievements[id],
    hard = badge.group === "Hard lessons";
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(id), 8500);
    return () => window.clearTimeout(timer);
  }, [id]);
  return (
    <div className="kitToast" role="status">
      <button
        onClick={() => {
          dismiss(id);
          show("Achievements", id);
        }}
      >
        <Medal id={id} size={55} />
        <span>
          <small className={hard ? "bad" : "amber"}>
            {tr(hard ? "Hard lesson" : "Achievement unlocked")}
          </small>
          <strong>{tr(badge.name)}</strong>
          <p>{tr(badge.rule)}</p>
        </span>
      </button>
      <button
        aria-label={tr("Dismiss achievement")}
        onClick={() => dismiss(id)}
      >
        <X size={16} />
      </button>
      <MuteMessage kind="achievement" />
    </div>
  );
}

export function BankruptcyLesson({ show }: { show: Show }) {
  const g = useGame();
  if (!earlySolvencyLoss(g)) return null;
  return (
    <div className="kitLoss">
      <Medal id="bankrupt" size={82} />
      <div>
        <small className="bad">
          <CloudLightning size={16} />
          {tr("Hard lesson")}
        </small>
        <h3>{tr("Short shelf life")}</h3>
        <p>{tr("Low solvency ended your company in its first year.")}</p>
        <p>
          <Lightbulb size={14} />{" "}
          {tr(
            "Next time, check what’s tying up capital when solvency approaches",
          )}{" "}
          {g.p.warning}%.
        </p>
        <button className="kitLink" onClick={() => show("Solvency breakdown")}>
          {tr("Review solvency")} <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
