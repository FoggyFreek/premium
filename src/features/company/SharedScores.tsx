import { useEffect, useState } from "react";
import { Clock3, RefreshCw, Trophy } from "lucide-react";
import { rankedScore } from "../../config/challenges";
import type { Result } from "../../engine/campaign";
import { Help } from "../../components/Help";
import { scoreMoney } from "../../lib/format";
import { submission, type Board } from "../../lib/scores";
import { translator } from "../../lib/i18n";
import { archivedRun } from "../../stores/game";
import { ScoreRatings } from "./ScoreRatings";

const tr = translator("company");

const nicknameKey = "premium:nickname";
const sharedKey = (id: string) => "premium:shared:" + id;

function preference(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function ShareScore({
  row,
  onShared,
}: {
  row: Result;
  onShared?: () => void;
}) {
  const [name, setName] = useState(() => preference(nicknameKey));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shared, setShared] = useState(() => !!preference(sharedKey(row.id)));

  async function share() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const run = await archivedRun(row.id);
      if (!run) {
        setError(
          "This result was saved without its decisions, so its score can’t be shared.",
        );
        return;
      }
      const response = await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission(row, name.trim(), run)),
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 400) {
        setError(
          "Check your nickname and make sure this is a current ranked result.",
        );
        return;
      }
      if (response.status !== 201 && response.status !== 409) throw Error();
      try {
        localStorage.setItem(sharedKey(row.id), "1");
        if (response.status === 201) {
          localStorage.setItem(nicknameKey, name.trim());
        }
      } catch {
        // A blocked preference must not hide a successful submission.
      }
      setShared(true);
      onShared?.();
    } catch {
      setError("Couldn’t share this score. Try again when online.");
    } finally {
      setBusy(false);
    }
  }

  if (shared)
    return (
      <p role="status" className="good">
        {tr("Score shared on the global leaderboard.")}
      </p>
    );
  return (
    <form
      className="shareScore"
      onSubmit={(event) => {
        event.preventDefault();
        void share();
      }}
    >
      <p>
        {tr(
          "Anyone with the game link can see your nickname, company, profit, ethics and reputation. Each run can be shared once.",
        )}{" "}
        {tr(
          "Your decisions are sent along so the run can be replayed to check the score.",
        )}
      </p>
      <input
        aria-label={tr("Nickname")}
        placeholder={tr("Nickname")}
        value={name}
        maxLength={24}
        disabled={busy}
        onChange={(event) => setName(event.target.value)}
      />
      <button className="primary" disabled={!name.trim() || busy}>
        {tr(busy ? "Sharing…" : "Share score")}
      </button>
      {error && (
        <p role="alert" className="bad">
          {tr(error)}
        </p>
      )}
    </form>
  );
}

export function GlobalBoard({
  years,
  version,
  local,
  current,
  onVersions,
}: {
  years: number;
  version: string;
  local: Result[];
  current: boolean;
  onVersions: (versions: string[]) => void;
}) {
  const [board, setBoard] = useState<Board>();
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selection, select] = useState("");
  const [message, setMessage] = useState("");
  const reload = () => setRefresh((n) => n + 1);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    async function read() {
      try {
        const query = new URLSearchParams({ years: String(years), version });
        const response = await fetch("/api/scores?" + query, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(10000),
          ]),
        });
        if (!response.ok) throw Error();
        const data: Board = await response.json();
        if (controller.signal.aborted) return;
        setBoard(data);
        onVersions(data.versions);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void read();
    return () => controller.abort();
  }, [years, version, refresh, onVersions]);

  const posted = new Set(board?.scores.map((s) => s.id));
  const available = current
    ? local.filter((r) => !posted.has(r.id) && !preference(sharedKey(r.id)))
    : [];
  const selected = available.find((r) => r.id === selection) ?? available[0];
  const mine = new Set(local.map((r) => r.id));

  return (
    <>
      <div className="globalCaption">
        <strong>
          {tr("Top 100")}
          <Help label={tr("checked scores")}>
            {tr(
              "A replay verifies ethics, reputation and profit before a score gets a rank. The highest total wins. Net profit breaks ties. Older scores without ratings show a dash and keep their profit order.",
            )}
          </Help>
        </strong>
        <button className="secondary" disabled={loading} onClick={reload}>
          <RefreshCw size={14} />
          {tr(loading ? "Loading…" : "Refresh")}
        </button>
      </div>
      {error && (
        <p role="alert" className="bad">
          {tr(
            "Global scores are unavailable. You can still view local results.",
          )}
        </p>
      )}
      {message && (
        <p role="status" className="good">
          {tr("Score shared")} ({message})
        </p>
      )}
      {board && selected && (
        <div className="scorePanel">
          <label>
            {tr("Share a local result")}
            <select
              value={selected.id}
              onChange={(event) => select(event.target.value)}
            >
              {available.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.name} ({rankedScore(r.ethics, r.rep)}/200){" "}
                  {scoreMoney(r.profit)}
                </option>
              ))}
            </select>
          </label>
          <ShareScore
            row={selected}
            key={selected.id}
            onShared={() => {
              setMessage(selected.name);
              reload();
            }}
          />
        </div>
      )}
      {board?.scores.length === 0 && (
        <div className="boardBlank">
          <Trophy />
          <h3>{tr("No scores shared yet")}</h3>
          {current && !selected && (
            <p>
              {tr(
                "Finish a qualifying {0}-year ranked campaign to share your score.",
                years,
              )}
            </p>
          )}
        </div>
      )}
      {board?.scores.map((s, index) => (
        <div
          key={s.id}
          className={
            "companyRow globalRow" + (mine.has(s.id) ? " myScore" : "")
          }
        >
          <b>
            {s.checked ? (
              `#${index + 1}`
            ) : (
              <Clock3 size={16} aria-hidden="true" />
            )}
          </b>
          <span>
            <strong>
              <bdi>{s.nickname}</bdi>
            </strong>
            {mine.has(s.id) && <em>{tr("You")}</em>}
          </span>
          <span>
            <bdi>{s.company}</bdi>
            <em>{tr(s.checked ? "Replayed" : "Not checked yet")}</em>
          </span>
          <ScoreRatings ethics={s.ethics} reputation={s.reputation} />
          <strong className={s.cents < 0 ? "bad" : "good"}>
            {scoreMoney(s.cents / 100)}
          </strong>
        </div>
      ))}
    </>
  );
}
