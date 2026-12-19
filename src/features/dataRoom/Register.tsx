import { CarrierText } from "../../components/Carrier";
import { ModuleTerms } from "../../components/ModuleTerms";
import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  matches,
  unpackKey,
  groupKey,
  type Filters,
} from "../../engine/cohorts";
import { city, money, pct, date, grouped } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import { PORTFOLIOS, cellsOf } from "../../engine/analytics";
import { measureById, segments } from "../../engine/risk";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function Register({
  g,
  scope,
  filters,
}: {
  g: Game;
  scope: number;
  filters: Filters;
}) {
  const [query, search] = useState(""),
    [policy, inspect] = useState(-1),
    [pg, jump] = useState(0);
  const ids = g.book.filter(
    (i) =>
      g.agents[i].count > 0 &&
      matches(
        filters,
        unpackKey(
          groupKey(
            g.agents[i].line,
            cellsOf(g.agents[i], g.contracts[i]?.partner),
          ),
        ),
      ) &&
      String(i + 1).includes(query.replace(/^#/, "").trim()),
  );
  const size = 10,
    page = Math.min(pg, Math.max(0, Math.ceil(ids.length / size) - 1)),
    start = page * size;
  return (
    <section className="box register">
      <div className="regHeading">
        <h3>
          {tr("Customer register")}
          {scope >= 0 && scope < PORTFOLIOS
            ? " · " + tr(world.lines[scope])
            : ""}
        </h3>
        <span>
          {grouped(ids.length)} {tr("groups ·")}{" "}
          {grouped(ids.reduce((s, id) => s + g.agents[id].count, 0))}{" "}
          {tr("policies")}
        </span>
      </div>
      <div className="regTools">
        <label>
          <Search size={16} />
          <input
            aria-label={tr("Policy number")}
            placeholder={tr("Search policy number")}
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
          <span>{tr("Policy")}</span>
          <span>{tr("Object")}</span>
          <span>{tr("City")}</span>
          <span>{tr("Premium / yr")}</span>
        </div>
        {ids.slice(start, start + size).map((i) => {
          const x = g.agents[i],
            expanded = i === policy,
            terms = g.contracts[i];
          return (
            <div key={i} className={expanded ? "group expanded" : "group"}>
              <button
                className="regColumns"
                aria-expanded={expanded}
                onClick={() => inspect(expanded ? -1 : i)}
              >
                <span>#{i + 1}</span>
                <span>
                  {tr(segments[x.line][x.segment])}{" "}
                  <em>· {tr(world.lines[x.line])}</em>
                  {terms?.partner !== undefined && (
                    <em className="via">
                      {" "}
                      ·{" "}
                      <CarrierText>
                        {world.partners[terms.partner].name}
                      </CarrierText>
                    </em>
                  )}
                </span>
                <span>{city(x.area)}</span>
                <span>{money(x.premium)}</span>
                <ChevronDown size={15} />
              </button>
              {expanded && (
                <div className="regDetail">
                  <p>
                    {x.count === 1
                      ? tr("1 policy at")
                      : x.count + " " + tr("policies at")}{" "}
                    {money(x.premium)} {tr("each · Joined")}{" "}
                    {date(x.joined - 1)} · {x.claims} {tr("claims ·")}{" "}
                    {money(x.paid)} {tr("paid · Cover")}{" "}
                    {pct(terms.cover * 100)} {tr("· Deductible")}{" "}
                    {money(terms.excess)}
                  </p>
                  <p>
                    {tr("Age")} {x.age} {tr("· Household of")} {x.household}{" "}
                    {tr("· Income")} {money(x.income)} ·{" "}
                    {terms.partner !== undefined ? (
                      <>
                        <CarrierText>
                          {world.partners[terms.partner].name}
                        </CarrierText>{" "}
                        {tr("book ·")}{" "}
                        {tr(
                          pct(100 * (terms.commission ?? 0)) +
                            " commission" +
                            (terms.bind ? " · bound by partner" : "") +
                            (terms.settles
                              ? " · claims settled by partner"
                              : ""),
                        )}
                      </>
                    ) : (
                      tr(world.channels[x.channel]) +
                      " · " +
                      (x.broker === 0
                        ? tr(world.brokers[x.broker])
                        : world.brokers[x.broker])
                    )}
                  </p>
                  <ModuleTerms x={terms} line={x.line} />
                  <p>
                    {tr("Terms:")}{" "}
                    {terms.measures?.length
                      ? terms.measures
                          .map((id) => tr(measureById.get(id)?.name ?? id))
                          .join(" · ")
                      : tr("No risk measures")}
                  </p>
                </div>
              )}
            </div>
          );
        })}
        {!ids.length && (
          <p className="emptyRegister">
            {tr(
              g.book.length
                ? "No policies match these filters."
                : "No policies in force yet.",
            )}
          </p>
        )}
      </div>
      {ids.length > 0 && (
        <div className="regFooter">
          <span>
            {start + 1}–{Math.min(start + size, ids.length)} {tr("of")}{" "}
            {grouped(ids.length)} {tr("groups")}
          </span>
          <button
            title={tr("Previous groups")}
            disabled={!page}
            onClick={() => {
              jump(page - 1);
              inspect(-1);
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            title={tr("Next groups")}
            disabled={start + size >= ids.length}
            onClick={() => {
              jump(page + 1);
              inspect(-1);
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
