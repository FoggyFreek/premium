import { ArrowRight } from "lucide-react";
import { translator } from "../../lib/i18n";

const tr = translator("company");

export function Welcome({ close }: { close: () => void }) {
  return (
    <dialog
      className="welcome"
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
        sizes="100vw"
        fetchPriority="high"
      />
      <div className="welcomeCopy">
        <div className="welcomeBrand">
          <img src="/shield.svg" alt="" width="26" height="30" />
          {tr("PREMIUM")}
        </div>
        <h1 id="welcome-title">{tr("Welcome to Valdoria")}</h1>
        <p id="welcome-intro">
          {tr(
            "With generous funding, a new challenge lies ahead of you. Can you build a profitable insurance company?",
          )}
        </p>
        <p id="welcome-goal">
          {tr(
            "Premium is a simulation of everyday life in Valdoria. Investigate its rich history and decide your future to help the people in Valdoria achieve more.",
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
