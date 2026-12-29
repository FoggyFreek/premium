import { useRef } from "react";
import {
  Ambulance,
  Bike,
  Camera,
  Car,
  Clock,
  CreditCard,
  Droplets,
  FileText,
  Flame,
  House,
  KeyRound,
  Luggage,
  Package,
  Paperclip,
  ZoomIn,
  X,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Ticket,
  Trees,
  Truck,
  Wrench,
  Zap,
} from "lucide-react";
import type { RecordSymbol, RecordEntry } from "../../config/interviewScenes";
import type { Interview, Question } from "../../engine/interviews";
import { world } from "../../engine/model";
import { perils } from "../../engine/risk";
import { date, money, scoreMoney } from "../../lib/format";
import { getLanguage, translator } from "../../lib/i18n";
import { InterviewCover } from "./InterviewCover";

const tr = translator("claims");

// Saved assessments include the original quote in euros. Keep it intact
// in the simulation and format it here, including multi-roof surveys.
export function assessmentReport(text: string) {
  if (getLanguage() === "en") return text.replace(/ (?=#\d+ · )/g, "\n");
  return text
    .split(/ (?=#\d+ · )/)
    .map((part) => {
      const formatted = part.replace(
        /€(\d+(?:,\d{3})*)/g,
        (_, digits: string) => money(Number(digits.replaceAll(",", ""))),
      );
      const roof = formatted.match(/^(#\d+ · )(.*)$/);
      return roof ? roof[1] + tr(roof[2]) : tr(formatted);
    })
    .join("\n");
}

const symbols = {
  car: Car,
  impact: Zap,
  tools: Wrench,
  key: KeyRound,
  camera: Camera,
  van: Truck,
  bike: Bike,
  refund: RotateCcw,
  card: CreditCard,
  ticket: Ticket,
  bag: Luggage,
  tree: Trees,
  clock: Clock,
  water: Droplets,
  home: House,
  flame: Flame,
  box: Package,
  aid: Ambulance,
} satisfies Record<RecordSymbol, typeof Camera>;

// Images are illustrations of the records. The simulation supplies the
// identifiers, times and amounts, which change from one filing to the next.
function Picture({
  image,
  label,
  caption,
  compact = false,
}: {
  image: string;
  label: string;
  caption: string;
  compact?: boolean;
}) {
  const viewer = useRef<HTMLDialogElement>(null);
  const src = "/claims/" + image + ".jpg";
  return (
    <>
      <button
        className={"exhibitImage" + (compact ? " compact" : "")}
        aria-label={tr("Inspect {0}", label)}
        onClick={() => viewer.current?.showModal()}
      >
        <img src={src} alt="" />
        <span>
          <ZoomIn size={15} />
          {tr(!compact && "Inspect")}
        </span>
      </button>
      <dialog
        className="exhibitViewer"
        aria-label={tr(label)}
        ref={viewer}
        onClick={(e) => {
          if (e.target === viewer.current) viewer.current.close();
        }}
      >
        <div>
          <div className="documentHeading">
            {tr(label)}
            <button
              aria-label={tr("Close image")}
              onClick={() => viewer.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <img src={src} alt="" />
          <p>{tr(caption)}</p>
        </div>
      </dialog>
    </>
  );
}

function RecordSheet({ entries }: { entries: RecordEntry[] }) {
  return (
    <dl className="dossierEntries">
      {entries.map(([value, detail, symbol]) => {
        const Icon = symbols[symbol];
        return (
          <div key={value}>
            <dt>
              <Icon size={18} aria-hidden="true" />
              {tr(value)}
            </dt>
            <dd>{tr(detail)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function Exhibit({ item, file: c }: { item: Question; file: Interview }) {
  const doc = item.attachment;
  if (!doc)
    return (
      <section className="recordSheet">
        <div className="documentHeading">{tr(item.source)}</div>
        <b>{tr(item.prompt)}</b>
        <p className={c.assessment?.sheet && "sheetReport"}>
          {c.assessment
            ? assessmentReport(item.answer)
            : item.source === "Customer"
              ? "“" + tr(item.answer) + "”"
              : tr(item.answer)}
        </p>
        {item.tone && <p className="caseTone">{tr(item.tone)}</p>}
      </section>
    );
  if (doc.kind === "receipt" || doc.kind === "valuation") {
    const title = doc.kind === "receipt" ? "Receipt" : "Valuation report";
    return (
      <section className="valueSlip" aria-label={tr("Proof of value")}>
        <Picture
          compact
          caption={scoreMoney(c.loss) + " · " + tr(item.answer)}
          image={doc.kind}
          label={tr(title + " · " + item.source)}
        />
        <div>
          <div className="documentHeading">{tr(title)}</div>
          <span>
            {tr(item.source)} {tr("· Loss before cover")}
          </span>
          <b>{scoreMoney(c.loss)}</b>
          <p>{tr(item.answer)}</p>
        </div>
      </section>
    );
  }
  const image =
    c.illustration ??
    (doc.kind === "identity"
      ? "registry"
      : c.trail === undefined
        ? "scene-" + c.claim.line + "-" + c.claim.peril
        : "paper-" + c.trail);
  return (
    <section
      className={
        c.illustration && doc.kind === "register"
          ? "recordSheet illustratedRecord"
          : "recordSheet"
      }
      aria-label={tr(item.source)}
    >
      <div className="documentHeading">
        <ScanLine size={17} aria-hidden="true" />
        {tr(item.source)}
        <span>#{c.claim.id}</span>
      </div>
      {doc.kind === "register" ? (
        <>
          <Picture
            caption={item.answer}
            image={image}
            label={tr(item.source + " · " + c.title)}
          />
          <RecordSheet entries={doc.entries} />
        </>
      ) : (
        doc.kind === "identity" && (
          <div className="identitySlip">
            <Picture
              compact
              caption={item.answer}
              image={image}
              label={tr(item.source)}
            />
            <div>
              <span>{tr(doc.label)}</span>
              <b>{tr(doc.value)}</b>
            </div>
          </div>
        )
      )}
    </section>
  );
}

export function FileNote({
  file: c,
  showProof = false,
}: {
  file: Interview;
  showProof?: boolean;
}) {
  const { discrepancy, proofNote } = c;
  return (
    <aside className="caseClue" aria-label={tr("File context")}>
      <b>
        {tr(
          c.trail !== undefined
            ? "Has this loss already been paid?"
            : c.conclusion
              ? "File note"
              : "Discrepancy",
        )}
      </b>
      <p>{tr(discrepancy)}</p>
      {showProof && proofNote && (
        <p>
          <b>{tr("Proof of value")}</b> · {tr(proofNote)}
        </p>
      )}
    </aside>
  );
}

export type DossierTab = "form" | "evidence" | "cover";

export function Dossier({
  file: c,
  transcript,
  tab,
  show,
  mobile,
}: {
  file: Interview;
  transcript: Question[];
  tab: DossierTab;
  show: (tab: DossierTab) => void;
  mobile?: boolean;
}) {
  const q = c.claim;
  return (
    <section className="claimDossier" aria-label={tr("Claim dossier")}>
      <div className="dossierTabs">
        <button aria-pressed={tab === "form"} onClick={() => show("form")}>
          <FileText size={15} />
          {tr(mobile ? "Form" : "Claim form")}
        </button>
        <button
          aria-pressed={tab === "evidence"}
          onClick={() => show("evidence")}
        >
          <Paperclip size={15} />
          {mobile ? (
            <>
              {tr("Evidence")} <span>{transcript.length}</span>
            </>
          ) : (
            <>
              {tr("Evidence ·")} {transcript.length}
            </>
          )}
        </button>
        {(mobile || !c.assessment) && (
          <button aria-pressed={tab === "cover"} onClick={() => show("cover")}>
            <ShieldCheck size={15} />
            {tr(mobile ? "Policy" : "Cover")}
          </button>
        )}
      </div>
      {tab === "cover" && !c.assessment && <InterviewCover file={c} />}
      {tab === "form" && (
        <section className="claimPaper" aria-label={tr("Submitted claim")}>
          <div className="documentHeading">
            <span>
              {tr("Claim #")}
              {q.id}
            </span>
            <span>{date(q.day - 1)}</span>
          </div>
          <h3>
            {tr(world.lines[q.line])}
            {mobile ? " / " : " · "}
            {tr(perils[q.line][q.peril!])}
          </h3>
          <blockquote>“{tr(c.statement)}”</blockquote>
        </section>
      )}
      {tab === "evidence" && (
        <section
          className="claimEvidence"
          aria-label={tr("Collected evidence")}
        >
          {!transcript.length && (
            <p>
              {tr(
                c.assessment
                  ? "No evidence yet. Choose a check to add the record here."
                  : "No evidence yet. Customer replies, independent checks and proof of value appear here as you ask questions.",
              )}
            </p>
          )}
          {transcript.toReversed().map((item) => (
            <Exhibit key={item.id} item={item} file={c} />
          ))}
        </section>
      )}
      {tab === "form" && c.serviceCard && (
        <div className="serviceSlip">
          <Bike size={30} aria-hidden="true" />
          <div>
            {tr("Frame on claim form")}
            <span>{tr("Copied from old service card")}</span>
          </div>
          <b>{tr(c.serviceCard)}</b>
        </div>
      )}
      {tab === "form" && !c.assessment && <FileNote file={c} showProof />}
    </section>
  );
}
