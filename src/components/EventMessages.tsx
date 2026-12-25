import { translator } from "../lib/i18n";
import { BellOff } from "lucide-react";
import { usePhone } from "./usePhone";
import {
  messageNames,
  messageWarning,
  setMuted,
  useMutedMessages,
} from "../stores/messages";

const tr = translator("news");

export function MuteMessage({ kind }: { kind: string }) {
  const muted = useMutedMessages();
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
  const muted = useMutedMessages();
  return (
    <section className="mutedMessages">
      <h3>{tr("Muted messages")}</h3>
      {!muted.size && <p>{tr("No event messages are muted.")}</p>}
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
      {messageWarning && (
        <p role="alert" className="bad">
          {tr("Couldn’t save message settings. Check browser storage.")}
        </p>
      )}
    </section>
  );
}
