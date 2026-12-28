import { useEffect, useRef, useState } from "react";
import { Building2, Trophy, Archive, X } from "lucide-react";
import { archiveStatus, retryArchive, useGame } from "../../stores/game";
import { sections } from "./sections";
import { LanguageSelect } from "../../components/LanguageSelect";
import { usePhone } from "../../components/usePhone";
import { SetupForm } from "./SetupForm";
import { Results } from "./Results";
import { translator } from "../../lib/i18n";

const tr = translator("company");

const icons = [Building2, Trophy, Archive];

export function CampaignCenter({
  initial,
  close,
  onLaunch,
}: {
  initial: string;
  close: () => void;
  onLaunch: () => void;
}) {
  const g = useGame(),
    [tab, setTab] = useState(initial);
  const ref = useRef<HTMLDialogElement>(null);
  const phone = usePhone();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const dismiss = !!g.campaign;
  return (
    <dialog
      ref={ref}
      className="companyHub"
      aria-label={tr("Campaigns")}
      onCancel={(e) => {
        e.preventDefault();
        if (dismiss) close();
      }}
    >
      <div className="companyNav">
        <img src="/shield.svg" alt="PREMIUM" />
        {phone && <strong aria-hidden="true">{tr("PREMIUM")}</strong>}
        {sections.map((key, i) => {
          const Icon = icons[i];
          return (
            <button
              key={key}
              aria-pressed={key === tab}
              onClick={() => setTab(key)}
            >
              <Icon size={16} />
              {tr(phone && i === 2 ? "History" : key)}
            </button>
          );
        })}
        <LanguageSelect />
        {dismiss && (
          <button aria-label={tr("Close")} onClick={close}>
            <X size={18} />
          </button>
        )}
      </div>
      <div className="companyBody">
        {archiveStatus === "failed" && (
          <p className="bad">
            {tr(
              "The final archive could not be saved. Free browser storage and",
            )}{" "}
            <button onClick={retryArchive}>{tr("retry")}</button>.
          </p>
        )}
        <div hidden={tab !== sections[0]}>
          <SetupForm close={close} onLaunch={onLaunch} />
        </div>
        {tab !== sections[0] && (
          <Results key={tab} history={tab === sections[2]} />
        )}
      </div>
    </dialog>
  );
}
