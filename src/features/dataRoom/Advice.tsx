import { useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import {
  regionalAdvice,
  projectAdvice,
  studyLeads,
} from "../../engine/analystAdvice";
import { blank, studyMetrics } from "../../engine/analytics";
import { world } from "../../engine/model";
import { perils } from "../../engine/risk";
import {
  discoveriesNeeded,
  hasFeature,
  projects,
  weeksOf,
} from "../../engine/systems";
import { city, decimal, grouped, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { reviewProduct, reviewProject } from "../../stores/game";
import type { DeskProps } from "./Analysts";

const tr = translator("dataRoom");

export function Advice({
  g,
  months,
  focus,
  open,
  regions,
}: DeskProps & { regions: ReturnType<typeof regionalAdvice> }) {
  const [expanded, setExpanded] = useState(false);
  if (!g.teams[3].count)
    return (
      <p>{tr("Hire an analyst to review prices, claims and ICT projects.")}</p>
    );
  const leads = studyLeads(g, months, focus?.line ?? -1);
  const work = projectAdvice(g);
  const next = projects.find((x) => discoveriesNeeded(g, x) > 0);
  return (
    <>
      <section>
        <h4>{tr("Regional price checks")}</h4>
        <p className="vizNote">
          {tr(
            "We check up to 12 complete months of your own book for at least 20 claims and a loss ratio of 95% or more, with at least 85% in each half.",
          )}
        </p>
        {!regions.length && (
          <p>
            {tr(
              "No persistent pricing gaps yet. At least six complete months are needed.",
            )}
          </p>
        )}
        <ul className="adviceList">
          {(expanded ? regions : regions.slice(0, 3)).map((a) => (
            <li key={a.line + "-" + a.area}>
              <strong>
                {tr(world.lines[a.line])} · {city(a.area)}{" "}
                <b>{pct(a.ratio * 100)}</b>
              </strong>
              <small>
                {tr(
                  "{0} claims · {1} reported against {2} earned",
                  grouped(a.claims),
                  money(a.loss, true),
                  money(a.earned, true),
                )}
              </small>
              <div>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    open(
                      {
                        ...blank(a.line),
                        area: a.area,
                        partner: hasFeature(g, "segments") ? 0 : -1,
                      },
                      "province",
                      "loss",
                    )
                  }
                >
                  {tr("Inspect province")}
                </button>
                <button
                  type="button"
                  className="secondary small"
                  onClick={() => reviewProduct(a.line, a.area)}
                >
                  {tr("Review +{0}%", Math.round(100 * (a.target - 1)))}{" "}
                  <ArrowRight size={13} />
                </button>
              </div>
            </li>
          ))}
        </ul>
        {regions.length > 3 && (
          <button
            className="link"
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? tr("Show top three")
              : tr("Show all {0} price checks", regions.length)}
          </button>
        )}
        {!!regions.length && (
          <p className="vizNote">
            {tr(
              "Suggested prices are relative to the base tariff. Raising them can cost renewals.",
            )}
          </p>
        )}
      </section>
      {!!leads.length && (
        <section>
          <h4>{tr("Perils worth investigating")}</h4>
          <p className="vizNote">
            {tr(
              "Across all provinces for the selected period. Follow a lead to review the evidence before paying for a study.",
            )}
          </p>
          <ul className="alertList">
            {leads.slice(0, 4).map(({ focus: f, metric, ratio }) => (
              <li key={f.line + "-" + f.peril}>
                <button type="button" onClick={() => open(f, "peril", metric)}>
                  <b>
                    {tr(world.lines[f.line])} · {tr(perils[f.line][f.peril])}
                  </b>
                  <span>
                    {tr(studyMetrics.find((m) => m.id === metric)!.label)} ·{" "}
                    {tr("{0}× expected", decimal(ratio, 2))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h4>{tr("ICT recommendations")}</h4>
        <ul className="adviceList">
          {work.map(({ project, reason, line }) => (
            <li key={project.id}>
              <button
                type="button"
                className="link"
                onClick={() => reviewProject(project.id)}
              >
                {tr(project.name)} <ArrowRight size={13} />
              </button>
              <small>
                {reason === "costs"
                  ? tr(
                      "{0} covers claims but falls short after expenses. Look for ways to reduce administration.",
                      tr(world.lines[line!]),
                    )
                  : reason === "queue"
                    ? tr(
                        "Claims are waiting or handlers are overloaded. Improve processing capacity.",
                      )
                    : reason === "fraud"
                      ? tr(
                          "Screen for suspicious claims and repeated invoices.",
                        )
                      : reason === "services"
                        ? tr(
                            "Use negotiated rates to reduce repair and medical bills.",
                          )
                        : tr(
                            "Give analysts more ways to isolate the cause of rising claims.",
                          )}
              </small>
              <small>
                {money(project.cost)} ·{" "}
                {tr("{0} developer-weeks", decimal(weeksOf(g, project), 1))}
              </small>
            </li>
          ))}
          {next && (
            <li>
              <strong>
                <LockKeyhole size={13} /> {tr(next.name)}
              </strong>
              <small>
                {tr(
                  "Next specialist project · {0}/{1} discoveries. Each study that unlocks new measures counts once.",
                  g.insights,
                  next.insights!,
                )}
              </small>
              <button
                type="button"
                className="link"
                onClick={() => reviewProject(next.id)}
              >
                {tr("See requirements")} <ArrowRight size={13} />
              </button>
            </li>
          )}
        </ul>
        {!work.length && !next && (
          <p>{tr("No further projects to recommend right now.")}</p>
        )}
      </section>
    </>
  );
}
