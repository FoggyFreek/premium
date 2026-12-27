import { translator } from "../lib/i18n";
import { BellOff, ChevronDown } from "lucide-react";
import { usePhone } from "./usePhone";
import {
  messageNames,
  messageWarning,
  setMuted,
  useMutePreferences,
} from "../stores/messages";

const tr = translator("news");

export function MuteMessage({ kind }: { kind: string }) {
  const muted = useMutePreferences();
  const phone = usePhone();
  const label = tr(
    "Mute “{0}” messages from now on",
    tr(messageNames.get(kind)!),
  );
  return (
    <label className="muteMessage" title={phone ? label : undefined}>
      <input
        type="checkbox"
        checked={muted.has(kind)}
        onChange={(e) => setMuted(kind, e.target.checked)}
      />
      {phone && kind === "achievement" && <BellOff size={17} aria-hidden />}
      {label}
    </label>
  );
}

export function MessageSettings() {
  const muted = useMutePreferences();
  return (
    <>
      <details>
        <summary>
          <BellOff size={19} />
          {tr("Muted messages")}
          <em>{muted.size || tr("None")}</em>
          <ChevronDown size={17} />
        </summary>
        <div className="mutedMessages">
          {!muted.size && (
            <p>
              {tr("To mute a type of message, select Mute when it appears.")}
            </p>
          )}
          {[...muted].map((kind) => {
            const name = tr(messageNames.get(kind)!);
            return (
              <div key={kind}>
                {name}
                <button
                  className="secondary"
                  aria-label={tr("Unmute {0}", name)}
                  onClick={() => setMuted(kind, false)}
                >
                  {tr("Unmute")}
                </button>
              </div>
            );
          })}
        </div>
      </details>
      {messageWarning && (
        <p role="alert" className="bad">
          {tr("Couldn’t save message settings. Check browser storage.")}
        </p>
      )}
    </>
  );
}
