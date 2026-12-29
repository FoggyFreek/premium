import { ArrowRight, X } from "lucide-react";
import { HISTORY } from "../../engine/republic";
import { abbreviatedMoney } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("company");

export function Welcome({
  capital,
  close,
}: {
  capital: number;
  close: () => void;
}) {
  return (
    <dialog
      className="dialog welcome"
      closedby="any"
      aria-labelledby="welcome-title"
      aria-describedby="welcome-intro welcome-goal"
      ref={(element) => {
        if (element && !element.open) element.showModal();
      }}
      onCancel={close}
    >
      <img
        className="welcomePhoto"
        alt=""
        src="/valdoria/valdoria.webp"
        srcSet="/valdoria/valdoria-900.webp 900w, /valdoria/valdoria.webp 1536w"
        sizes="min(1500px, 94vw)"
        fetchPriority="high"
      />
      <button className="close" aria-label={tr("Close")} onClick={close}>
        <X aria-hidden="true" />
      </button>
      <div className="welcomeCopy">
        <div className="welcomeBrand">
          <img src="/shield.svg" alt="" width="26" height="30" />
          {tr("PREMIUM")}
        </div>
        <h1 id="welcome-title">{tr("Welcome to Valdoria")}</h1>
        <p id="welcome-intro">
          {tr(
            "You start with {0}. Build a profitable insurance company that helps people recover after a loss.",
            abbreviatedMoney(capital),
          )}
        </p>
        <p id="welcome-goal">
          {tr(
            "Explore {0} years of local history and compare risks across the four provinces. Where will you open your headquarters?",
            HISTORY,
          )}
        </p>
        <button className="primary" onClick={close}>
          {tr("Choose headquarters")}
          <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
    </dialog>
  );
}
