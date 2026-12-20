import { useState } from "react";
import {
  ChartNoAxesCombined,
  History,
  Wallet,
  TrendingUp,
  Timer,
  Radio,
  PiggyBank,
  ArrowRight,
  Megaphone,
  Plus,
  Search,
  Clock3,
} from "lucide-react";
import { Screen } from "../../lib/screens";
import { useGame, preventionDraft, go } from "../../stores/game";
import { money } from "../../lib/format";
import { campaignBenefit } from "../../lib/campaignBenefit";
import { world } from "../../engine/model";
import { familyInfo, HISTORY, republic } from "../../engine/republic";
import { dataDown } from "../../engine/systems";
import {
  initiative,
  initiatives,
  types,
  items,
} from "../../engine/initiatives";
import {
  capacity,
  defaultPlan,
  currentRuns,
  type Plan,
  type Run,
} from "../../engine/prevention";
import { recommendations } from "../../engine/recommendations";
import { RunCard } from "./RunCard";
import { target, tone, audience } from "./labels";
import { lineIcons } from "../../components/lineIcons";
import { Planner } from "./Planner";
import { Stat } from "./Stat";
import { CampaignOption } from "./CampaignOption";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

export function Prevention() {
  const g = useGame(),
    [tab, setTab] = useState("Overview"),
    [draft, setDraft] = useState(preventionDraft);
  const [line, setLine] = useState(-1),
    [type, setType] = useState(-1),
    [search, setSearch] = useState("");
  const all = [...g.prevention].reverse(),
    active = all.filter((r) => !r.finished && r.launched);
  const scheduled = all
    .filter((r) => !r.finished && !r.launched)
    .sort((a, b) => a.start - b.start);
  const fading = currentRuns(g).filter((r) => r.finished);
  const spent = items.reduce((s, k) => s + (g.y.items[k] ?? 0), 0),
    saved = all.reduce((s, r) => s + (r.annual[g.period] ?? 0), 0);
  const select = (name: string) => {
    setDraft(undefined);
    setTab(name);
    document.querySelector(".page")?.scrollTo?.(0, 0);
  };
  const [returnTop, setReturnTop] = useState(0);
  const edit = (plan: Plan) => {
    setReturnTop(document.querySelector(".page")?.scrollTop ?? 0);
    setDraft(plan);
    document.querySelector(".page")?.scrollTo?.(0, 0);
  };
  const section = (title: string, runs: Run[], history = false) =>
    runs.length > 0 && (
      <section>
        <h3>
          {tr(title)} · {runs.length}
        </h3>
        <div className="pvGrid">
          {runs.map((r) => (
            <RunCard r={r} key={r.id} edit={edit} history={history} />
          ))}
        </div>
      </section>
    );
  const suggestions = tab === "Recommendations" ? recommendations(g) : [];
  const event =
    g.day > g.period * 365 &&
    republic(g.seed).regionalEvents.find((e) => e.t === HISTORY + g.period);
  const regional = new Set(
    event
      ? initiatives
          .filter(
            (x) =>
              x.type === 0 &&
              x.statistic &&
              (event.factors[x.statistic] ?? 1) > 1,
          )
          .map((x) => x.id)
      : [],
  );
  const starters = new Set([...regional, "road", "lose", "prepared"]);
  const filtered = initiatives.filter(
    (x) =>
      (line === -1 ||
        (line === -2
          ? Object.keys(x.targets).length > 1
          : !!x.targets[line])) &&
      (type < 0 || x.type === type) &&
      [
        tr(x.name),
        tr(x.info),
        x.statistic && tr(familyInfo[x.statistic].label),
        ...Object.keys(x.targets).map((l) => target(x, +l)),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <div className="pv">
      <div className="pvRow">
        <div
          className="viewSwitch pvTabs"
          role="group"
          aria-label={tr("Campaign view")}
        >
          {["Overview", "Catalogue", "Recommendations", "History"].map((t) => (
            <button
              key={t}
              aria-pressed={!draft && t === tab}
              onClick={() => select(t)}
            >
              {tr(t)}
            </button>
          ))}
        </div>
        {!draft && tab !== "Catalogue" && (
          <button className="primary" onClick={() => select("Catalogue")}>
            <Plus size={16} />
            {tr("New campaign")}
          </button>
        )}
      </div>
      {draft ? (
        <Planner
          initial={draft}
          close={() => {
            setDraft(undefined);
            window.requestAnimationFrame?.(() =>
              document.querySelector(".page")?.scrollTo?.(0, returnTop),
            );
          }}
          launched={() => select("Overview")}
        />
      ) : tab === "Overview" ? (
        <>
          <div className="box pvStats pvOverview">
            <Stat
              icon={Radio}
              name="Active / slots"
              value={active.length + " / " + capacity(g)}
            >
              <span className="pvSlots" aria-hidden="true">
                {Array.from({ length: capacity(g) }, (_, i) => (
                  <i key={i} className={i < active.length ? "used" : ""} />
                ))}
              </span>
            </Stat>
            <Stat icon={Timer} name="Fading" value={String(fading.length)} />
            <Stat icon={Wallet} name="Spent YTD" value={money(spent)} />
            <Stat
              icon={PiggyBank}
              name="Est. savings YTD"
              value={money(saved)}
            />
            <Stat
              icon={TrendingUp}
              name="Est. net YTD"
              value={money(saved - spent)}
              color={tone(saved - spent)}
            />
          </div>
          {(event || (!active.length && !scheduled.length)) && (
            <section className="box pvStart">
              <div className="pvIntro">
                <Megaphone size={30} />
                <div>
                  <h2>{tr("Plan a prevention campaign")}</h2>
                  {event ? (
                    <p>
                      <strong>
                        {tr(world.cities[event.area].label)} · {tr(event.title)}
                        .
                      </strong>{" "}
                      {tr(event.detail)}
                    </p>
                  ) : (
                    <p>
                      {tr(
                        "Start with public awareness ads, even before selling your first policy. Explore the catalogue for targeted campaigns for your customers and partner portfolios.",
                      )}
                    </p>
                  )}
                </div>
                <button
                  className="secondary"
                  onClick={() => select("Catalogue")}
                >
                  {tr("Browse")} {initiatives.length} {tr("initiatives")}{" "}
                  <ArrowRight size={15} />
                </button>
              </div>
              <div className="pvStarters">
                {[...starters].map((key) => {
                  const x = initiative[key],
                    plan = defaultPlan(g, key);
                  if (event && regional.has(key)) plan.area = event.area;
                  const Product = lineIcons[plan.line] ?? Megaphone;
                  return (
                    <button key={key} onClick={() => edit(plan)}>
                      <Product size={20} />
                      <span>
                        {target(x, plan.line)}
                        <strong>{tr(x.name)}</strong>
                        {tr(plan.area >= 0 && world.cities[plan.area].label)}
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {section("Active", active)}
          {section("Scheduled", scheduled)}
          {section("Residual benefits", fading)}
          <p>
            <Clock3 size={15} />{" "}
            {tr(
              "Residual benefits halve over time and use no slots. Two analysts and 25,000 policies add a slot. Marketing automation adds another.",
            )}
          </p>
        </>
      ) : tab === "Catalogue" ? (
        <>
          <div className="actions pvFilters">
            <label>
              <Search size={16} />
              <input
                aria-label={tr("Search campaigns")}
                value={search}
                placeholder={tr("Campaign, peril or statistic")}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label={tr("Filter product")}
              value={line}
              onChange={(e) => setLine(+e.target.value)}
            >
              <option value={-1}>{tr("All products")}</option>
              <option value={-2}>{tr("Cross-product")}</option>
              {world.lines.map((l, i) => (
                <option key={i} value={i}>
                  {tr(l)}
                </option>
              ))}
            </select>
            <select
              aria-label={tr("Filter type")}
              value={type}
              onChange={(e) => setType(+e.target.value)}
            >
              <option value={-1}>{tr("All types")}</option>
              {types.map((t, i) => (
                <option key={i} value={i}>
                  {tr(t)}
                </option>
              ))}
            </select>
            <small>
              {filtered.length} {tr("initiatives · Standard budget at 8 weeks")}
            </small>
          </div>
          <div className="pvGrid">
            {filtered.map((x) => (
              <CampaignOption key={x.id} x={x} line={line} edit={edit} />
            ))}
            {!filtered.length && (
              <div className="box pvEmpty">
                <Search size={26} />
                <h2>{tr("No matching initiatives")}</h2>
                <p>
                  {tr("Try a different product, campaign type or search term.")}
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    setLine(-1);
                    setType(-1);
                    setSearch("");
                  }}
                >
                  {tr("Clear filters")}
                </button>
              </div>
            )}
          </div>
        </>
      ) : tab === "Recommendations" ? (
        <>
          {!!suggestions.length && <h3>{tr("Analyst recommendations")}</h3>}
          {!suggestions.length && (
            <div className="box pvEmpty">
              <ChartNoAxesCombined size={30} />
              <h2>{tr("Analyst recommendations")}</h2>
              <p>
                {tr(
                  dataDown(g)
                    ? "Reports are paused during the data outage."
                    : !g.teams[3].count
                      ? "Hire an analyst to identify opportunities across products and partner books."
                      : "No significant signals yet. Analysts monitor claim frequency, average amounts and market trends.",
                )}
              </p>
              <button
                className="secondary"
                onClick={() =>
                  go(
                    dataDown(g) || g.teams[3].count
                      ? Screen.DataRoom
                      : Screen.Workforce,
                  )
                }
              >
                {tr(
                  dataDown(g) || g.teams[3].count ? "Data room" : "Workforce",
                )}
              </button>
            </div>
          )}
          <div className="pvGrid">
            {suggestions.map(({ reason, plan, net }, i) => (
              <article className="box" key={i}>
                <small className="amber">{tr(reason)}</small>
                <h2>{tr(initiative[plan.key].name)}</h2>
                <p>{target(initiative[plan.key], plan.line)}</p>
                <p>{audience(plan)}</p>
                <p className={net >= 0 ? "pvImpact" : "amber"}>
                  {tr(
                    "Estimated net claims benefit · {0}",
                    campaignBenefit(net).label,
                  )}
                  {tr(
                    net < 0 &&
                      " · Consider a narrower audience or lower budget",
                  )}
                </p>
                <button className="secondary" onClick={() => edit(plan)}>
                  {tr("Create campaign")} <ArrowRight size={14} />
                </button>
              </article>
            ))}
          </div>
        </>
      ) : (
        section(
          "History",
          all.filter((r) => r.finished),
          true,
        ) || (
          <div className="box pvEmpty">
            <History size={30} />
            <h2>{tr("No past campaigns")}</h2>
            <p>
              {tr(
                "Completed and cancelled campaigns will appear here. Review spending and estimated savings before planning a follow-up.",
              )}
            </p>
            <button className="secondary" onClick={() => select("Catalogue")}>
              {tr("Browse initiatives")} <ArrowRight size={15} />
            </button>
          </div>
        )
      )}
    </div>
  );
}
