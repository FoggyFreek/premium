import { Help } from "../../components/Help";
import { useGame } from "../../stores/game";
import { money, date } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import {
  forecast,
  gains,
  ictTeam,
  missing,
  projects,
  successChance,
  systems,
  weeksOf,
  type Project,
} from "../../engine/systems";
import { name, weeks, percent } from "./labels";

function Links({ ids, pick }: { ids: string[]; pick: (id: string) => void }) {
  const g = useGame();
  return ids.map((id, i) => (
    <span key={id}>
      {i > 0 && ", "}
      <button type="button" className="link" onClick={() => pick(id)}>
        {name(id)}
      </button>
      {g.rd.done[id] !== undefined && " ✓"}
    </span>
  ));
}

export function Detail({
  g,
  x,
  ids,
  chosen,
  pick,
  toggle,
}: {
  g: Game;
  x: Project;
  ids: string[];
  chosen: string[];
  pick: (id: string) => void;
  toggle?: (id: string) => void;
}) {
  const done = g.rd.done[x.id],
    needs = missing(g, x),
    active = chosen.includes(x.id),
    team = g.teams[ictTeam],
    expert = world.teams[systems[x.system].expert].toLowerCase(),
    after = projects.filter((p) => p.requires.includes(x.id)).map((p) => p.id);
  // Judge the project as part of the draft, or of the roadmap that is running.
  const f = forecast(g, active ? ids : [...ids, x.id]),
    booking = g.rd.plan
      ? active
        ? g.rd.plan.effort / Math.max(0.01, f.weeks)
        : weeksOf(g, x) / Math.max(0.01, f.weeks)
      : f.booking;
  return (
    <aside className="box rdDetail" aria-label="Project details">
      <small>{systems[x.system].name}</small>
      <h3>{x.name}<Help label={x.name}>{x.info}</Help></h3>
      <ul>
        {gains(g, x).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {x.requires.length > 0 && (
        <p>
          Builds on <Links ids={x.requires} pick={pick} />
        </p>
      )}
      {after.length > 0 && (
        <p>
          Unlocks <Links ids={after} pick={pick} />
        </p>
      )}
      {done !== undefined ? (
        <p className="good">Delivered on {date(Math.max(0, done - 1))}</p>
      ) : (
        <>
          <dl>
            <dt>Work</dt>
            <dd>{weeks(weeksOf(g, x))} weeks</dd>
            <dt>Cost</dt>
            <dd>{money(x.cost)}</dd>
            <dt>Success<Help label="project success">Skilled developers, expert staff ({expert}), low system debt and spare time improve your odds. Retrying a failed project takes less work.</Help></dt>
            <dd>
              {team.count
                ? percent(successChance(g, x, booking))
                : "No developers"}
            </dd>
          </dl>
          <p>Failure costs the budget and adds debt.</p>
          {toggle && !needs.length && (
            <button
              className={active ? "secondary" : "primary"}
              disabled={!active && !f.valid}
              onClick={() => toggle(x.id)}
            >
              {active ? "Remove from roadmap" : "Add to roadmap"}
            </button>
          )}
          {toggle && !needs.length && !active && !f.valid && (
            <p className="amber">
              {!team.count
                ? "Hire a developer first."
                : f.price > g.cash
                  ? "Not enough cash."
                  : "The roadmap would need " +
                    weeks(f.effort) +
                    " weeks and the team has " +
                    weeks(f.weeks) +
                    ". Hire developers to make room."}
            </p>
          )}
        </>
      )}
    </aside>
  );
}
