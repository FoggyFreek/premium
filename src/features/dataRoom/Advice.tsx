import { Metrics } from "../../components/Metrics";
import { PartnerLogo, rivals } from "../../components/Carrier";
import { Help } from "../../components/Help";
import { rivalReport, rivalStrategy, withdrawal } from "../../engine/rivals";
import { foundations } from "../../engine/rivalHistory";
import { entryThresholds, rivalBooks } from "../../engine/rivalMarket";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  ChevronRight,
  ChevronDown,
  MonitorCog,
  TriangleAlert,
  LockKeyhole,
} from "lucide-react";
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
import { city, date, decimal, rounded, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { reviewProduct, reviewProject } from "../../stores/game";
import type { DeskProps } from "./Analysts";

const tr = translator("dataRoom");

function RivalProfiles({ g }: Pick<DeskProps, "g">) {
  const profiles = rivals.map(({ rival }) => rivalReport(g, rival));
  const origins = foundations(g.seed);
  const { veritasShare } = rivalBooks(g.agents);
  const limits = profiles.map((profile, j) =>
    profile.prevention === null
      ? null
      : entryThresholds(rivalStrategy(g.seed, j + 1)),
  );
  const traits = [
    ["ambition", "Market share ambition"],
    ["margin", "Margin protection"],
    ["appetite", "Risk appetite"],
    ["prevention", "Prevention"],
  ] as const;
  return (
    <section className="rivalProfiles">
      <div className="paneLabel">
        {tr("Competitors")}
        <span>{g.rivalReview?.observations ?? 0}/4</span>
        <Help label={tr("Competitors")}>
          {tr(
            "Analysts uncover one preference at each price review while the data room is running. Ambitious rivals chase discounts. Protective rivals raise rates sooner. Cautious rivals turn away repeat claimants. Prevention favours checks and lower rates after public campaigns.",
          )}
        </Help>
      </div>
      <table>
        <thead>
          <tr>
            <th />
            {rivals.map(({ name }) => (
              <th key={name} scope="col">
                <PartnerLogo name={name} size={22} />
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{tr("Founded")}</th>
            {origins.map(({ home, year }) => (
              <td key={home}>
                {city(home)} <br />
                {year}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">{tr("Share of rival policies")}</th>
            <td>{pct(100 * veritasShare)}</td>
            <td>{pct(100 * (1 - veritasShare))}</td>
          </tr>
          {traits.map(([key, label]) => (
            <tr key={key}>
              <th scope="row">{tr(label)}</th>
              {profiles.map((profile, i) => {
                const value = profile[key];
                return (
                  <td key={i}>
                    {value === null ? (
                      <span aria-label={tr("Unknown")}>?</span>
                    ) : (
                      tr(
                        value < 1 / 3
                          ? "Low"
                          : value < 2 / 3
                            ? "Medium"
                            : "High",
                      )
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          {limits[0] && (
            <>
              <tr>
                <th scope="row">
                  {tr("Entry at rival share")}{" "}
                  <Help label={tr("Entry thresholds")}>
                    {tr(
                      "Two consecutive reviews above either threshold can trigger a launch. High prices attract firms with up to 55% of rival policies. If the leader has no exclusive product left, the challenger can cut prices instead.",
                    )}
                  </Help>
                </th>
                {limits.map((limit, j) => (
                  <td key={j}>{limit && pct(limit.share * 100)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{tr("Entry above costs")}</th>
                {limits.map((limit, j) => (
                  <td key={j}>{limit && "+" + pct(limit.premium * 100)}</td>
                ))}
              </tr>
            </>
          )}
        </tbody>
      </table>
      {g.rivalMarket.sole.some(Boolean) && (
        <div className="paneLabel">{tr("Single insurer")}</div>
      )}
      {g.rivalMarket.sole.map((owner, line) =>
        owner ? (
          <button
            key={line}
            className="regionLink"
            onClick={() => reviewProduct(line)}
          >
            <PartnerLogo name={rivals[owner - 1].name} size={18} />
            <strong>{tr(world.lines[line])}</strong>
            <ArrowUpRight size={14} />
          </button>
        ) : null,
      )}
      {rivals.map(({ rival, name, partner }) => {
        const { line, sale } = g.offers[partner];
        const area = sale?.area ?? -1;
        const until = withdrawal(g, rival);
        return (
          until && (
            <button
              key={rival}
              className="regionLink"
              onClick={() => reviewProduct(line, area < 0 ? undefined : area)}
            >
              <PartnerLogo name={name} size={18} />
              <strong>
                {tr(world.lines[line])} {area >= 0 && city(area)}
              </strong>
              {tr("No quotes through {0}", date(until))}
              <ArrowUpRight size={14} />
            </button>
          )
        );
      })}
    </section>
  );
}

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
      <>
        <p>
          {tr("Hire an analyst to review prices, claims and ICT projects.")}
        </p>
        <RivalProfiles g={g} />
      </>
    );
  const leads = studyLeads(g, months, focus?.line ?? -1);
  const work = projectAdvice(g);
  const next = projects.find((x) => discoveriesNeeded(g, x) > 0);
  return (
    <>
      <RivalProfiles g={g} />
      <section>
        <div className="paneLabel">{tr("Regional price checks")}</div>
        <details>
          <summary>{tr("Own book")}</summary>
          <Metrics
            items={[
              [tr("Closed months"), "6–12"],
              [tr("Claims"), "≥ 20"],
              [tr("Loss ratio"), "≥ 95%"],
              [tr("Each half"), "≥ 85%"],
            ]}
          />
        </details>{" "}
        {!regions.length && <p>{tr("No persistent pricing gaps.")}</p>}
        {(expanded ? regions : regions.slice(0, 3)).map((a) => (
          <div className="deskItem" key={a.line + "-" + a.area}>
            <button
              className="regionLink"
              title={tr("Inspect province")}
              aria-label={
                tr("Inspect province") +
                " · " +
                tr(world.lines[a.line]) +
                " · " +
                city(a.area)
              }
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
              <MapPin size={15} />
              <strong>
                {tr(world.lines[a.line])} · {city(a.area)}
              </strong>
              <ArrowUpRight size={15} />
            </button>
            <div className="itemMeta">
              {tr("Claims")}
              <b>{rounded(a.claims)}</b>
            </div>
            <div className="itemMeta">
              {tr("Loss ratio")}
              <b className="amber">{pct(a.ratio * 100)}</b>
            </div>
            <details>
              <summary>{tr("Own book")}</summary>
              <p>
                {tr("Claims cost")} · {money(a.loss)}
              </p>
              <p>
                {tr("Earned premium")} · {money(a.earned)}
              </p>
            </details>
            <button
              className="deskAction"
              onClick={() => reviewProduct(a.line, a.area)}
            >
              {tr("Review +{0}%", Math.round(100 * (a.target - 1)))}
              <ArrowUpRight size={14} />
            </button>
          </div>
        ))}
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
          <p className="vizNote">{tr("All provinces · Selected period")}</p>
          {leads.slice(0, 4).map(({ focus: f, metric, ratio }) => (
            <button
              className="signalRow"
              title={tr(studyMetrics.find((m) => m.id === metric)!.label)}
              key={f.line + "-" + f.peril}
              onClick={() => open(f, "peril", metric)}
            >
              <TriangleAlert size={13} />
              <span>
                {tr(world.lines[f.line])} · {tr(perils[f.line][f.peril])}
              </span>
              <b>{decimal(ratio, 2) + "×"}</b>
              <ChevronRight size={13} />
            </button>
          ))}
        </section>
      )}
      <details className="deskProjects">
        <summary>
          <MonitorCog size={15} />
          {tr("ICT recommendations")}
          <b>{work.length + Number(!!next)}</b>
          <ChevronDown size={13} />
        </summary>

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
              <details>
                <summary>
                  {money(project.cost, true)} ·{" "}
                  {tr("{0} wk", decimal(weeksOf(g, project), 1))}
                </summary>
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
              </details>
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
      </details>
    </>
  );
}
