import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  matches,
  unpackKey,
  groupKey,
  type Filters,
} from "../../engine/cohorts";
import { city, money, pct, date } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import { PORTFOLIOS, cellsOf } from "../../engine/analytics";
import { measureById, segments } from "../../engine/risk";

export function Register({ g, scope, filters }: { g: Game; scope: number; filters: Filters }) {
  const [query, search] = useState(""),
    [policy, inspect] = useState(-1),
    [pg, jump] = useState(0);
  const ids = g.book.filter(
    (i) =>
      g.agents[i].count > 0 &&
      matches(filters, unpackKey(groupKey(g.agents[i].line, cellsOf(g.agents[i], g.contracts[i]?.partner)))) &&
      String(i + 1).includes(query.replace(/^#/, "").trim()),
  );
  const size = 10,
    page = Math.min(pg, Math.max(0, Math.ceil(ids.length / size) - 1)),
    start = page * size;
  return (
    <section className="box register">
      <div className="regHeading">
        <h3>Customer register{scope >= 0 && scope < PORTFOLIOS ? " · " + world.lines[scope] : ""}</h3>
        <span>
          {ids.length.toLocaleString()} groups · {ids.reduce((s, id) => s + g.agents[id].count, 0).toLocaleString()} policies
        </span>
      </div>
      <div className="regTools">
        <label>
          <Search size={16} />
          <input
            aria-label="Policy number"
            placeholder="Search policy number"
            type="search"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              inspect(-1);
              jump(0);
            }}
          />
        </label>
      </div>
      <div className="registerRows">
        <div className="regColumns regLabels">
          <span>Policy</span>
          <span>Object</span>
          <span>City</span>
          <span>Premium / yr</span>
        </div>
        {ids.slice(start, start + size).map((i) => {
          const x = g.agents[i],
            expanded = i === policy,
            terms = g.contracts[i];
          return (
            <div key={i} className={expanded ? "group expanded" : "group"}>
              <button className="regColumns" aria-expanded={expanded} onClick={() => inspect(expanded ? -1 : i)}>
                <span>#{i + 1}</span>
                <span>
                  {segments[x.line][x.segment]} <em>· {world.lines[x.line]}</em>
                  {terms?.partner !== undefined && <em className="via"> · {world.partners[terms.partner].name}</em>}
                </span>
                <span>{city(x.area)}</span>
                <span>{money(x.premium)}</span>
                <ChevronDown size={15} />
              </button>
              {expanded && (
                <div className="regDetail">
                  <p>
                    {x.count} policies at {money(x.premium)} each · Joined {date(x.joined - 1)} · {x.claims} claims · {money(x.paid)} paid · Cover {pct(terms.cover * 100)} · Deductible {money(terms.excess)}
                  </p>
                  <p>
                    Age {x.age} · Household of {x.household} · Income {money(x.income)} ·{" "}
                    {terms.partner !== undefined
                      ? world.partners[terms.partner].name + " book · " + pct(100 * (terms.commission ?? 0)) + " commission" + (terms.bind ? " · bound by partner" : "") + (terms.settles ? " · claims settled by partner" : "")
                      : world.channels[x.channel] + " · " + world.brokers[x.broker]}
                  </p>
                  <p>Terms: {terms.measures?.length ? terms.measures.map((id) => measureById.get(id)?.name ?? id).join(" · ") : "No risk measures"}</p>
                </div>
              )}
            </div>
          );
        })}
        {!ids.length && <p className="emptyRegister">{g.book.length ? "No policies match these filters." : "No policies in force yet."}</p>}
      </div>
      {ids.length > 0 && (
        <div className="regFooter">
          <span>
            {start + 1}–{Math.min(start + size, ids.length)} of {ids.length.toLocaleString()} groups
          </span>
          <button title="Previous groups" disabled={!page} onClick={() => { jump(page - 1); inspect(-1); }}>
            <ChevronLeft size={16} />
          </button>
          <button title="Next groups" disabled={start + size >= ids.length} onClick={() => { jump(page + 1); inspect(-1); }}>
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
