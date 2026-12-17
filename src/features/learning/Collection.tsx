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
          Collection
        </button>
        <Medal id={selected} size={124} />
        <small>
          {b.group} · {record ? "Earned" : "Locked"}
        </small>
        <h2>{b.name}</h2>
        <p>{b.rule}</p>
        {record && (
          <p className="good">
            {record.company} · {date(Math.max(0, record.day - 1))}
          </p>
        )}
        <p className="kitHint">
          <Lightbulb size={19} />
          {b.hint}
        </p>
        <button
          className="primary"
          onClick={() => open(locked ? "office" : b.topic)}
        >
          {locked ? "Choose a capital" : "Explore " + label(b.topic)}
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
          <small>Career collection · All companies</small>
          <h3>
            {count} of {milestones.length} milestones
          </h3>
          <progress
            max={milestones.length}
            value={count}
            aria-label="Career milestones"
          />
          <p>
            <CloudLightning size={15} />
            {hard} hard lesson{hard !== 1 ? "s" : ""} · Tracked separately
          </p>
        </div>
      </div>
      {warning && (
        <p className="bad">
          Couldn’t save career progress. Check browser storage.
        </p>
      )}
      <div className="kitFilters">
        {["All", ...groups].map((name) => (
          <button
            aria-pressed={group === name}
            key={name}
            onClick={() => pick(name)}
          >
            {name}
          </button>
        ))}
        <select
          aria-label="Achievement status"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="All">All statuses</option>
          <option>Earned</option>
          <option>Locked</option>
        </select>
      </div>
      <div className="kitTiles" key={group + status}>
        {visible.map((id) => {
          const b = achievements[id],
            got = !!earned[id];
          return (
            <button
              key={id}
              aria-label={b.name + " · " + (got ? "Earned" : "Locked")}
              className={got ? "kitEarned" : ""}
              onClick={() => select(id)}
            >
              {got ? (
                <CircleCheck className="good" size={16} />
              ) : (
                <LockKeyhole size={15} />
              )}
              <Medal id={id} size={76} />
              <small>{b.group}</small>
              <h3>{b.name}</h3>
              <p>
                {!got && b.group === "Hard lessons"
                  ? "Open to reveal this hard lesson."
                  : b.rule}
              </p>
            </button>
          );
        })}
        {!visible.length && <p>No achievements match these filters.</p>}
      </div>
    </div>
  );
}
