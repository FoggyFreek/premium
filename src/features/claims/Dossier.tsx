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
import { date, scoreMoney } from "../../lib/format";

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
        aria-label={"Inspect " + label}
        onClick={() => viewer.current?.showModal()}
      >
        <img src={src} alt="" />
        <span>
          <ZoomIn size={15} />
          {!compact && "Inspect"}
        </span>
      </button>
      <dialog
        className="exhibitViewer"
        aria-label={label}
        ref={viewer}
        onClick={(e) => {
          if (e.target === viewer.current) viewer.current.close();
        }}
      >
        <div>
          <div className="documentHeading">
            {label}
            <button
              aria-label="Close image"
              onClick={() => viewer.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <img src={src} alt="" />
          <p>{caption}</p>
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
              {value}
            </dt>
            <dd>{detail}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function Exhibit({ item, file: c }: { item: Question; file: Interview }) {
  const doc = item.attachment;
  // Older saves retain the exact document text supplied at the time.
  if (!doc)
    return (
      <section className="recordSheet">
        <div className="documentHeading">{item.source}</div>
        <p>{item.answer}</p>
      </section>
    );
  if (doc.kind === "receipt" || doc.kind === "valuation") {
    const title = doc.kind === "receipt" ? "Receipt" : "Valuation report";
    return (
      <section className="valueSlip" aria-label="Proof of value">
        <Picture
          compact
          caption={scoreMoney(c.loss) + " · " + item.answer}
          image={doc.kind}
          label={title + " · " + item.source}
        />
        <div>
          <div className="documentHeading">{title}</div>
          <span>{item.source} · Loss before cover</span>
          <b>{scoreMoney(c.loss)}</b>
        </div>
      </section>
    );
  }
  const image =
    doc.kind === "identity"
      ? "registry"
      : c.trail === undefined
        ? "scene-" + c.claim.line + "-" + c.claim.peril
        : "paper-" + c.trail;
  return (
    <section className="recordSheet" aria-label={item.source}>
      <div className="documentHeading">
        <ScanLine size={17} aria-hidden="true" />
        {item.source}
        <span>#{c.claim.id}</span>
      </div>
      {doc.kind === "register" ? (
        <>
          <Picture
            caption={item.answer}
            image={image}
            label={item.source + " · " + c.title}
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
              label={item.source}
            />
            <div>
              <span>{doc.label}</span>
              <b>{doc.value}</b>
            </div>
          </div>
        )
      )}
    </section>
  );
}

export function Dossier({
  file: c,
  documents,
  evidence,
  show,
}: {
  file: Interview;
  documents: Question[];
  evidence: boolean;
  show: (open: boolean) => void;
}) {
  const q = c.claim;
  return (
    <section className="claimDossier" aria-label="Claim dossier">
      <div className="dossierTabs">
        <button aria-pressed={!evidence} onClick={() => show(false)}>
          <FileText size={15} />
          Claim form
        </button>
        <button aria-pressed={evidence} onClick={() => show(true)}>
          <Paperclip size={15} />
          Evidence · {documents.length}
        </button>
      </div>
      {!evidence ? (
        <section className="claimPaper" aria-label="Submitted claim">
          <div className="documentHeading">
            <span>Claim #{q.id}</span>
            <span>{date(q.day - 1)}</span>
          </div>
          <h3>
            {world.lines[q.line]} · {perils[q.line][q.peril!]}
          </h3>
          <blockquote>“{c.statement}”</blockquote>
          {c.serviceCard && (
            <div className="serviceSlip">
              <Bike size={30} aria-hidden="true" />
              <div>
                Frame on claim form<span>Copied from old service card</span>
              </div>
              <b>{c.serviceCard}</b>
            </div>
          )}
        </section>
      ) : (
        <div className="claimEvidence">
          {!documents.length && (
            <p>
              No documents collected yet. Ask about the incident to unlock a
              follow-up, or request proof of value.
            </p>
          )}
          {documents.map((item) => (
            <Exhibit key={item.id} item={item} file={c} />
          ))}
        </div>
      )}
      <p className="caseClue">
        <b>
          {c.trail !== undefined
            ? "Has this loss already been paid?"
            : c.conclusion
              ? "File note"
              : "Discrepancy"}
        </b>
        <br />
        {c.discrepancy}
      </p>
    </section>
  );
}
