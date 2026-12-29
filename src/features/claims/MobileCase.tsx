import {
  ChevronDown,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  Clock,
  FileSearch,
  House,
  MessageCircleQuestion,
  MessagesSquare,
  PhoneCall,
  ReceiptText,
  Scale,
  Search,
  UserRound,
} from "lucide-react";
import { useLayoutEffect, useRef, useState, type TouchEvent } from "react";
import { usePhone } from "../../components/usePhone";
import { Help } from "../../components/Help";
import {
  canExtend,
  turnLimit,
  turnsLeft,
  type Interview,
  type Question,
} from "../../engine/interviews";
import { world } from "../../engine/model";
import { date, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { dispatch } from "../../stores/game";
import { ReputationStakes } from "./CaseReview";
import type { DossierTab } from "./Dossier";
import { ExtraTurn } from "./ExtraTurn";

const tr = translator("claims");

export function useCaseView(file: Interview, active: boolean) {
  const pending = !!file.refusal && !file.result;
  const mobile = usePhone() && (active || pending);
  const [selected, show] = useState<DossierTab>(
    file.asked.length ? "evidence" : "form",
  );
  const tab =
    !mobile && file.assessment && selected === "cover" ? "form" : selected;
  const [view, setView] = useState<"questions" | "file" | "decision">(
    "questions",
  );
  const body = useRef<HTMLDivElement>(null);
  const deciding = mobile && active && view === "decision";
  const settlement = deciding && !!file.assessment;

  // New evidence is filed newest first, even when the previous record was scrolled.
  useLayoutEffect(() => {
    if (mobile && body.current) body.current.scrollTop = 0;
  }, [mobile, tab, file.asked.length, settlement]);

  function selectTab(next: DossierTab) {
    show(next);
    if (mobile && !deciding) setView("file");
  }

  function ask(item: Question) {
    if (dispatch({ kind: "askClaim", id: file.claim.id, question: item.id }))
      show("evidence");
  }

  return {
    mobile,
    deciding,
    view: pending ? "review" : view,
    setView,
    body,
    tab,
    selectTab,
    ask,
  };
}

export function MobileCaseHead({ file }: { file: Interview }) {
  const q = file.claim;
  const left = turnsLeft(file),
    limit = turnLimit(file);
  return (
    <div className="mobileCaseHead">
      <small className="caseMeta">
        {file.illustration === "bear" && <span>{tr("Rare event")}</span>}
        <span>
          {tr(world.lines[q.line])} #{q.id}
        </span>
        <span>{tr(file.town)}</span>
        <span>{date(q.day - 1)}</span>
      </small>
      <h2>{tr(file.title)}</h2>
      <div className="caseStats">
        <div>
          <small>{tr("Filed")}</small>
          <strong>{money(file.assessment ? file.loss : q.amount)}</strong>
        </div>
        {file.refusal ? (
          <>
            <div className="casePaid">
              <small>{tr("Paid")}</small>
              <strong>{money(file.assessment?.initial ?? q.paid ?? 0)}</strong>
            </div>
            <div className="casePending">
              <small>{tr("Status")}</small>
              <b>
                <Clock size={15} aria-hidden="true" />
                {tr("Under review")}
              </b>
            </div>
          </>
        ) : (
          <>
            <ReputationStakes file={file} />
            <div className="caseTurns">
              <small>{tr("Turns")}</small>
              <b
                aria-live="polite"
                aria-label={tr("{0} of {1} turns left", left, limit)}
              >
                {Array.from({ length: limit }, (_, i) => (
                  <i key={i} className={i < left ? "available" : undefined} />
                ))}
                {left}/{limit}
              </b>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Keep unlocked checks next to the latest reply. In interviews, lead with
// the two incident questions, then small talk and proof of value.
function priority(item: Question) {
  if (item.after) return 0;
  if (item.id === "proof") return 3;
  if (item.id === "detail" || item.id === "context") return 2;
  return 1;
}

function questionIcon(item: Question, file: Interview) {
  if (item.after) return Search;
  switch (item.id) {
    case "proof":
    case "billing":
      return ReceiptText;
    case "value":
      return file.assessment?.sheet === "roofs" ? House : FileSearch;
    case "timeline":
      return Clock;
    case "witness":
      return file.assessment ? PhoneCall : UserRound;
    case "detail":
    case "context":
      return MessagesSquare;
    default:
      return FileSearch;
  }
}

function useSheetSwipe(open: boolean, toggle: () => void) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  function reset(event: TouchEvent<HTMLElement>) {
    start.current = null;
    event.currentTarget.style.removeProperty("--pull");
  }

  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      reset(event);
      if (event.touches.length !== 1) return;
      // A gesture that starts inside a scrolled list belongs to that list,
      // even if it reaches the top before the finger lifts.
      const list = (event.target as Element).closest(".sheetQuestions");
      if (list && list.scrollTop > 0) return;
      const { clientX: x, clientY: y, identifier: id } = event.touches[0];
      start.current = { x, y, id };
    },
    onTouchMove(event: TouchEvent<HTMLElement>) {
      const from = start.current;
      if (!from) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.identifier !== from.id)
        return reset(event);
      const dy = touch.clientY - from.y;
      const dx = Math.abs(touch.clientX - from.x);
      if (Math.max(dx, Math.abs(dy)) < 8) return;
      if ((open ? dy : -dy) < dx) return reset(event);
      if (open) event.currentTarget.style.setProperty("--pull", dy + "px");
    },
    onTouchCancel: reset,
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const from = start.current;
      reset(event);
      if (!from || event.touches.length) return;
      const end = event.changedTouches[0];
      const distance = (end.clientY - from.y) * (open ? 1 : -1);
      if (
        end.identifier !== from.id ||
        distance < 40 ||
        distance < Math.abs(end.clientX - from.x) * 1.25
      )
        return;
      // Releasing over a question or Decide must never spend a turn or act.
      if (event.cancelable) event.preventDefault();
      toggle();
    },
  };
}

export function CaseSheet({
  file,
  questions,
  controls,
  help,
}: {
  file: Interview;
  questions: Question[];
  controls: ReturnType<typeof useCaseView>;
  help: string;
}) {
  const { view, setView, ask } = controls;
  const open = view === "questions" && questions.length > 0;
  const toggle = () => setView(open ? "file" : "questions");
  const swipe = useSheetSwipe(open, toggle);
  const heading = tr(
    file.assessment ? "What will you check?" : "What will you ask?",
  );
  const Toggle = open ? ChevronsDown : ChevronsUp;
  const extra = <ExtraTurn file={file} onBuy={() => setView("questions")} />;
  return (
    <>
      {open && (
        <section className="caseSheet" aria-label={heading} {...swipe}>
          <div className="sheetHeading">
            <button onClick={() => setView("file")} aria-expanded>
              <MessageCircleQuestion size={18} />
              {heading}
              <ChevronDown size={18} />
            </button>
            <Help label={heading}>{help}</Help>
          </div>
          <div className="sheetQuestions" key={file.asked.length}>
            {file.lead && <p className="good">{tr(file.lead)}</p>}
            {file.terms.proof && !file.asked.includes("proof") && (
              <p className="amber">
                {tr("Save one turn for proof of value if you plan to pay.")}
              </p>
            )}
            {questions
              .toSorted((a, b) => priority(a) - priority(b))
              .map((item) => {
                const Icon = questionIcon(item, file);
                return (
                  <button
                    key={item.id}
                    className={"caseQuestion" + (item.after ? " follow" : "")}
                    onClick={() => ask(item)}
                  >
                    <Icon size={18} />
                    <span>
                      <small>
                        {tr(
                          item.id === "proof"
                            ? file.terms.proof
                              ? "Required proof of value"
                              : "Proof of value"
                            : item.source,
                        )}
                      </small>
                      {tr(item.prompt)}
                    </span>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            {extra}
          </div>
        </section>
      )}
      <div
        className="caseBar"
        {...(!open && questions.length > 0 ? swipe : {})}
      >
        {questions.length ? (
          <button className="secondary" aria-expanded={open} onClick={toggle}>
            <Toggle size={17} />
            {tr(open ? "View file" : "Questions")}
          </button>
        ) : canExtend(file) ? (
          extra
        ) : (
          <span>{tr("No turns left")}</span>
        )}
        <button className="primary" onClick={() => setView("decision")}>
          <Scale size={17} />
          {tr("Decide")}
          <ChevronRight size={16} />
        </button>
      </div>
    </>
  );
}
