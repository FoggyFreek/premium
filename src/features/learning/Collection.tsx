import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  CloudLightning,
  Lightbulb,
  LockKeyhole,
} from "lucide-react";
import {
  achievements,
  badgeIds,
  groups,
  milestones,
  type Badge,
} from "../../lib/achievements";
import { date } from "../../lib/format";
import { useCareer } from "../../stores/career";
import { useGame } from "../../stores/game";
import { Medal, Skyline } from "./Art";
import { label, destination } from "./lessons";
import type { OpenTopic } from "./Guide";
import { translator } from "../../lib/i18n";

const tr = translator("learning");

export function Collection({
  open,
  initial,
}: {
  open: OpenTopic;
  initial?: Badge;
}) {
  const { earned, warning } = useCareer(),
    g = useGame();
  const [group, pick] = useState("All"),
    [status, filter] = useState("All"),
    [selected, select] = useState<Badge | undefined>(initial);
  const count = milestones.filter((id) => earned[id]).length,
    hard = Object.keys(earned).length - count;
  const visible = badgeIds.filter(
    (id) =>
      (group === "All" || group === achievements[id].group) &&
      (status === "All" || !!earned[id] === (status === "Earned")),
  );
  if (selected) {
    const b = achievements[selected],
      record = earned[selected],
      dest = destination(b.topic);
    const locked = g.office < 0 && typeof dest === "number" && dest !== 0;
    return (
      <div className="kitDetail">
        <button className="kitLink" onClick={() => select(undefined)}>
          <ArrowLeft size={16} />
          {tr("Collection")}
        </button>
        <Medal id={selected} size={124} />
        <small>
          {tr(b.group)} · {tr(record ? "Earned" : "Locked")}
        </small>
        <h2>{tr(b.name)}</h2>
        <p>{tr(b.rule)}</p>
        {record && (
          <p className="good">
            {record.company} · {date(Math.max(0, record.day - 1))}
          </p>
        )}
        <p className="kitHint">
          <Lightbulb size={19} />
          {tr(b.hint)}
        </p>
        <button
          className="primary"
          onClick={() => open(locked ? "office" : b.topic)}
        >
          {locked
            ? tr("Choose a capital")
            : tr("Explore {0}", tr(label(b.topic)))}
          <ArrowRight size={16} />
        </button>
      </div>
    );
  }
  return (
    <div className="kitCollection">
      <div className="kitBanner">
        <Skyline />
        <div>
          <small>{tr("Career collection · All companies")}</small>
          <h3>
            {count} {tr("of")} {milestones.length} {tr("milestones")}
          </h3>
          <progress
            max={milestones.length}
            value={count}
            aria-label={tr("Career milestones")}
          />
          <p>
            <CloudLightning size={15} />
            {hard} {tr(hard === 1 ? "hard lesson" : "hard lessons")}{" "}
            {tr("· Tracked separately")}
          </p>
        </div>
      </div>
      {warning && (
        <p className="bad">
          {tr("Couldn’t save career progress. Check browser storage.")}
        </p>
      )}
      <div className="kitFilters">
        {["All", ...groups].map((name) => (
          <button
            aria-pressed={group === name}
            key={name}
            onClick={() => pick(name)}
          >
            {tr(name)}
          </button>
        ))}
        <select
          aria-label={tr("Achievement status")}
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="All">{tr("All statuses")}</option>
          <option value="Earned">{tr("Earned")}</option>
          <option value="Locked">{tr("Locked")}</option>
        </select>
      </div>
      <div className="kitTiles" key={group + status}>
        {visible.map((id) => {
          const b = achievements[id],
            got = !!earned[id];
          return (
            <button
              key={id}
              aria-label={tr(b.name + " · " + (got ? "Earned" : "Locked"))}
              className={got ? "kitEarned" : ""}
              onClick={() => select(id)}
            >
              {got ? (
                <CircleCheck className="good" size={16} />
              ) : (
                <LockKeyhole size={15} />
              )}
              <Medal id={id} size={76} />
              <small>{tr(b.group)}</small>
              <h3>{tr(b.name)}</h3>
              <p>
                {tr(
                  !got && b.group === "Hard lessons"
                    ? "Open to reveal this hard lesson."
                    : b.rule,
                )}
              </p>
            </button>
          );
        })}
        {!visible.length && <p>{tr("No achievements match these filters.")}</p>}
      </div>
    </div>
  );
}
