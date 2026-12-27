import { usePhone } from "../../components/usePhone";
import { ImpactReview } from "../../components/ImpactReview";
import { Help } from "../../components/Help";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LaunchResearch } from "./LaunchResearch";
import { ProductPerformance } from "./ProductPerformance";
import { lineResults } from "../../engine/performance";
import { dispatch, productFocus, useGame } from "../../stores/game";
import { date, money, pct, grouped } from "../../lib/format";
import { ratio, world } from "../../engine/model";
import {
  availableProducts,
  initialProducts,
  licenceReleaseDays,
  licenceSolvency,
  licenceVolumes,
  licensingEnabled,
  matureDirectPolicies,
  productLimit,
} from "../../engine/productLicences";
import { lineIcons } from "../../components/lineIcons";
import { Editor } from "./Editor";
import { translator } from "../../lib/i18n";

const tr = translator("products");
const views = [
  ["Pricing", "Pricing"],
  ["Launch research", "Research"],
  ["Performance & loyalty", "Results"],
];

function ProductLicence() {
  const g = useGame();
  if (!licensingEnabled(g)) return null;
  const limit = productLimit(g);
  const next = licenceVolumes[limit - initialProducts];
  const release = g.productLicence?.releases[0];
  const mature = next ? matureDirectPolicies(g) : 0;
  const solvency = ratio(g);
  return (
    <div className="licenceStatus" id="product-licence">
      <strong>
        <ShieldCheck size={17} />
        {tr("Product licence")} {g.products.filter(Boolean).length}/{limit}
      </strong>
      {next && (
        <>
          <span>
            {tr("Next")} <b>{limit + 1}</b>
          </span>
          <span>
            {tr("Policies ≥ 1 year")}{" "}
            <b className={mature >= next ? "good" : ""}>
              {grouped(mature)} / {grouped(next)}
            </b>
          </span>
          <span>
            {tr("Solvency")}{" "}
            <b className={solvency >= licenceSolvency ? "good" : "amber"}>
              {pct(solvency)} / {licenceSolvency}%
            </b>
          </span>
        </>
      )}
      {release !== undefined && (
        <span className="amber">{tr("Slot available {0}", date(release))}</span>
      )}
      <Help label={tr("Product licence")}>
        {tr(
          "The regulator checks solvency and active direct policies every day. Each policy must have stayed with you directly for 365 days. Partner cover does not count. You keep every licence you earn.",
        )}
        <br />
        {licenceVolumes.map((n, i) => (
          <span key={n} className="licenceLevel">
            {tr("{0} products", initialProducts + i + 1)} <b>{grouped(n)}</b>
          </span>
        ))}
      </Help>
    </div>
  );
}

function RetireProduct({ line }: { line: number }) {
  const g = useGame();
  const dialog = useRef<HTMLDialogElement>(null);
  const loss = Math.min(g.p.retire, g.rep - g.p.reputationMin);
  return (
    <>
      <button
        className="danger small"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {tr("Retire")}
      </button>
      <dialog
        ref={dialog}
        className="dialog retireProduct"
        aria-labelledby="retire-title"
        aria-describedby="retire-loss retire-terms"
      >
        <h2 id="retire-title">{tr("Retire {0}?", tr(world.lines[line]))}</h2>
        <p id="retire-loss" className="bad">
          {tr("Reputation loss · {0}", grouped(loss))}
        </p>
        <p id="retire-terms">
          {tr(
            "Direct policies and pending direct applications end immediately. Partner policies stay in force.",
          )}
          {licensingEnabled(g) && (
            <> {tr("Slot available {0}", date(g.day + licenceReleaseDays))}</>
          )}
        </p>
        <div className="actions">
          <button className="secondary" onClick={() => dialog.current?.close()}>
            {tr("Cancel")}
          </button>
          <button
            className="danger"
            onClick={() => {
              dialog.current?.close();
              dispatch({ kind: "product", line, value: null });
            }}
          >
            {tr("Retire")}
          </button>
        </div>
      </dialog>
    </>
  );
}

export function Products() {
  const phone = usePhone();
  const bar = useRef<HTMLDivElement>(null);
  const g = useGame(),
    [editing, edit] = useState(productFocus.line),
    [preview, compare] = useState<number>(),
    [viewName, view] = useState("Pricing");
  const line = preview ?? editing;
  // Browsing another line in a report must not discard the open price draft.
  function pick(next: number) {
    if (viewName !== "Pricing") compare(next);
    else {
      edit(next);
      compare(undefined);
    }
  }
  // A reminder can target another product while this screen is already open.
  useEffect(() => {
    edit(productFocus.line);
    compare(undefined);
    view("Pricing");
  }, [productFocus]);
  const performance = viewName === "Performance & loyalty";
  const rows = lineResults(g);
  const full = availableProducts(g) <= 0;
  const SelectedIcon = lineIcons[line];
  function resetPage() {
    const page = bar.current?.closest(".page");
    if (phone && page) page.scrollTop = 0;
  }
  function switchView(label: string) {
    resetPage();
    if (label === "Pricing") {
      edit(line);
      compare(undefined);
    }
    view(label);
  }
  const retire = viewName === "Pricing" && g.products[line] && (
    <RetireProduct key={line} line={line} />
  );
  const picker = (
    <details className="pickLine">
      <summary>
        <SelectedIcon size={16} />
        {tr(world.lines[line])}
        <span aria-hidden="true">▾</span>
      </summary>
      <div className="box list">
        {world.lines.map((l, i) => {
          const Icon = lineIcons[i],
            x = g.products[i];
          return (
            <button
              key={l}
              data-line={i}
              aria-label={tr(l)}
              aria-pressed={i === line}
              onClick={(e) => {
                pick(i);
                resetPage();
                e.currentTarget.closest("details")!.open = false;
              }}
            >
              <Icon size={16} />
              <span>
                {tr(l)}
                {x && (
                  <p className="lineStats">
                    {grouped(rows[i].active)} {tr("active ·")}{" "}
                    {rows[i].combined === null ? "—" : pct(rows[i].combined!)}{" "}
                    {tr("combined")}
                  </p>
                )}
              </span>
              <b>
                {x ? (
                  money(x.base)
                ) : full ? (
                  <LockKeyhole size={15} aria-hidden="true" />
                ) : (
                  "+"
                )}
              </b>
            </button>
          );
        })}
      </div>
    </details>
  );
  return (
    <>
      <div
        className="productBar"
        data-line={line}
        ref={bar}
        data-report={(phone && viewName !== "Pricing") || undefined}
      >
        {phone ? (
          <div className="productSelection">
            {picker}
            {retire}
          </div>
        ) : (
          picker
        )}
        <div
          className="viewSwitch"
          role="group"
          aria-label={tr("Product view")}
        >
          {views.map(([label, short]) => (
            <button
              key={label}
              aria-pressed={viewName === label}
              aria-description={
                phone && label !== short ? tr(label) : undefined
              }
              onClick={() => switchView(label)}
            >
              {tr(phone ? short : label)}
            </button>
          ))}
        </div>
        {!phone && retire}
      </div>
      <ProductLicence />
      {performance && <ProductPerformance line={line} pick={pick} />}
      {viewName === "Launch research" && (
        <LaunchResearch
          line={line}
          pick={pick}
          edit={() => switchView("Pricing")}
        />
      )}
      <div hidden={viewName !== "Pricing"}>
        <Editor line={editing} key={editing} visible={viewName === "Pricing"} />
        <ImpactReview mode="measures" />
      </div>
    </>
  );
}
