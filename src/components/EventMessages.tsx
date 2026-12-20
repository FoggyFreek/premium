import { translator } from "../lib/i18n";
import {
  messageNames,
  messageWarning,
  setMuted,
  useMutedMessages,
} from "../stores/messages";

const tr = translator("news");

export function MuteMessage({ kind }: { kind: string }) {
  const muted = useMutedMessages();
  return (
    <label className="muteMessage">
      <input
        type="checkbox"
        checked={muted.has(kind)}
        onChange={(e) => setMuted(kind, e.target.checked)}
      />
      {tr("Mute “{0}” messages from now on", tr(messageNames.get(kind)!))}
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
