import { Metrics } from "../../components/Metrics";
import { useState } from "react";
import {
  MapPin,
  Minus,
  X,
  ArrowRight,
  UsersRound,
  ShieldCheck,
  CodeXml,
  ChartNoAxesCombined,
  TriangleAlert,
} from "lucide-react";
import { RegionalPricing } from "./RegionalPricing";
import { officeBenefits } from "../../engine/growth";
import { announceHeadquarters, dispatch } from "../../stores/game";
import {
  abbreviatedMoney,
  money,
  rounded,
  decimal,
  grouped,
} from "../../lib/format";
import { world, type Game } from "../../engine/model";
import {
  familyInfo,
  familyIndex,
  yearLabel,
  HISTORY,
  nationalRate,
  type Family,
  type Republic,
  type Site,
} from "../../engine/republic";
import { type Stat, type Look, known, stats, value } from "./statistics";
import { Reading } from "./Reading";
import type { DemographicData } from "./demographics";
import { DemographicReading } from "./DemographicControls";
import { translator } from "../../lib/i18n";

const tr = translator("map");
const benefitIcons = [UsersRound, ShieldCheck, CodeXml, ChartNoAxesCombined];

// Compare a settlement or province's historical risk with its published records.
export function SitePanel({
  demographic,
  rep,
  g,
  site,
  whole,
  t,
  pub,
  stat,
  mode,
  onClose,
  minimize,
  chooseCapital,
}: {
  demographic?: DemographicData;
  rep: Republic;
  g: Game;
  site: Site;
  whole: boolean;
  t: number;
  pub: number;
  stat: Stat;
  mode: Look["mode"];
  onClose: () => void;
  minimize?: () => void;
  chooseCapital?: (id: number) => void;
}) {
  const ids = whole
    ? rep.sites.filter((s) => s.area === site.area).map((s) => s.id)
    : [site.id];
  const info = world.cities[site.area];
  const BenefitIcon = benefitIcons[site.area];
  const capital = site.kind === "city";
  const photo = `/valdoria/${info.name.toLowerCase()}`;
  const canChooseHQ = g.office === -1 && capital && !whole;
  const price = g.p["office" + site.area];
  const scope = whole ? { province: site.area } : site.id;
  const chronicle = [
    ...rep.regionalEvents
      .filter(
        (e) =>
          e.area === site.area &&
          (e.t < pub || (e.t === pub && g.day > g.period * 365)),
      )
      .map((e) => ({
        t: e.t,
        kind: "regional",
        text: e.title + " · " + e.detail,
      })),
    ...rep.stories.flatMap((st) =>
      ids.includes(st.site)
        ? [
            ...(st.t < pub ? [{ t: st.t, text: st.text, kind: st.kind }] : []),
            ...(st.endText && !st.permanent && st.end < pub
              ? [{ t: st.end, text: st.endText, kind: st.kind }]
              : []),
          ]
        : [],
    ),
    ...rep.hazards
      .filter(
        (h) => known(h, pub, g.day) && h.sites.some((id) => ids.includes(id)),
      )
      .map((h) => {
        const homes = h.sites.reduce(
          (n, id, i) => (ids.includes(id) ? n + h.homes[i] : n),
          0,
        );
        return {
          t: h.t,
          kind: h.kind,
          text:
            (h.kind === "theft"
              ? "Theft wave across " + world.cities[h.area].label
              : h.name) +
            " · " +
            rounded(homes) +
            (h.kind === "theft"
              ? " extra thefts"
              : h.kind === "storm"
                ? " homes damaged"
                : h.kind === "fire"
                  ? " homes burnt"
                  : " homes flooded"),
        };
      }),
  ].sort((a, b) => b.t - a.t);
  return (
    <aside className="sitePanel">
      <div className="siteTools">
        {minimize && (
          <button
            className="close minimizeStats"
            onClick={minimize}
            aria-label={tr("Collapse statistics")}
          >
            <Minus />
          </button>
        )}
        <button className="close" onClick={onClose} aria-label={tr("Close")}>
          <X />
        </button>
      </div>
      <div className="siteHero">
        <img
          alt=""
          src={photo + ".webp"}
          srcSet={`${photo}-480.webp 480w, ${photo}.webp 960w, ${photo}-1536.webp 1536w`}
          sizes="(max-width: 960px) 100vw, 408px"
        />
        <div className="siteKind">
          <MapPin size={14} aria-hidden="true" />
          {whole
            ? tr("Province with {0} settlements", ids.length)
            : capital
              ? tr("Provincial capital")
              : tr(
                  site.kind === "town" ? "Town in {0}" : "Village in {0}",
                  tr(info.label),
                )}
        </div>
        <div className="siteIdentity">
          <div>
            <h2>{whole ? tr(info.label) : site.name}</h2>
            <div className="sitePopulation">
              <UsersRound size={16} aria-hidden="true" />
              <span>
                {tr(
                  "{0} residents",
                  rounded(value(rep, "population", scope, t)),
                )}
              </span>
              <time>{yearLabel(t)}</time>
            </div>
          </div>
          {canChooseHQ && (
            <button
              className="primary"
              disabled={g.cash < price}
              onClick={() => {
                if (!dispatch({ kind: "office", city: site.area })) return;
                onClose();
                announceHeadquarters();
              }}
            >
              <span>{tr("Open office")}</span>
              <b title={money(price)}>{abbreviatedMoney(price)}</b>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {chooseCapital && (
        <div className="capitalChoices">
          {rep.sites
            .filter((s) => s.kind === "city")
            .map((s) => (
              <button
                key={s.id}
                aria-pressed={site.id === s.id}
                onClick={() => chooseCapital(s.id)}
              >
                {s.name}
              </button>
            ))}
        </div>
      )}
      {(demographic || stat !== "population" || mode === "trend") && (
        <div className="siteReading">
          {demographic ? (
            <>
              {demographic.filter.metric !== "population" && (
                <b>{tr("Current sample")}</b>
              )}
              <DemographicReading
                data={demographic}
                scope={scope}
                includePopulation={false}
              />
            </>
          ) : (
            <Reading
              rep={rep}
              scope={scope}
              stat={stat}
              t={t}
              mode={mode}
              includePopulation={false}
            />
          )}
        </div>
      )}
      {(whole || capital) && (
        <p className="localRisks">
          <TriangleAlert size={15} aria-hidden="true" />
          <span>
            <b>{tr(whole ? "Regional risks" : "Local risks")}</b>{" "}
            {tr(info.info)}
          </span>
        </p>
      )}
      {canChooseHQ && (
        <section className="office">
          <header className="officeBenefit">
            <BenefitIcon size={20} aria-hidden="true" />
            <div>
              <h3>{tr("HQ benefit in {0}", info.name)}</h3>
              <p>{tr(officeBenefits[site.area])}</p>
            </div>
          </header>
          <Metrics
            items={[
              [tr("Talent"), grouped(info.talent) + " / 5", info.talent / 5],
              [tr("Annual rent"), money(price * g.p.rent)],
            ]}
          />
        </section>
      )}
      <RegionalPricing g={g} rep={rep} ids={ids} area={site.area} pub={pub} />
      <h3>
        {tr("Records")} {yearLabel(0)}–{yearLabel(pub - 1)}
      </h3>
      <div className="records">
        {stats.map(({ id: f, unlock }) => {
          if (f === "population" || g.teams[3].count < unlock) return null;
          const i = familyIndex[f],
            data = Array.from({ length: pub }, (_, k) =>
              value(rep, f, scope, k),
            ),
            national = Array.from({ length: pub }, (_, k) =>
              nationalRate(rep, i, k),
            ),
            avg =
              data.slice(Math.max(0, pub - 30)).reduce((a, b) => a + b, 0) /
              Math.min(30, pub);
          return (
            <Spark
              key={f}
              f={f}
              data={data}
              national={national}
              avg={avg}
              t={t}
              active={stat === f}
            />
          );
        })}
      </div>
      <h3>{tr("Chronicle")}</h3>
      {chronicle.length ? (
        <ul className="chronicle">
          {chronicle.slice(0, 14).map((c, i) => (
            <li key={i} className={c.kind}>
              <b>{yearLabel(c.t)}</b> {tr(c.text)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">
          {tr("No floods, storms or local events on record.")}
        </p>
      )}
    </aside>
  );
}

// One statistic's history: the settlement's rate, its 30-year average and the year on the map.
function Spark({
  f,
  data,
  national,
  avg,
  t,
  active,
}: {
  f: Family;
  data: number[];
  national: number[];
  avg: number;
  t: number;
  active: boolean;
}) {
  const [over, setOver] = useState(-1);
  const H = 30,
    n = data.length;
  const max = Math.max(...data, ...national, avg) * 1.1 || 1;
  const x = (k: number) => (n > 1 ? (k / (n - 1)) * 100 : 0),
    y = (v: number) => H - (v / max) * H;
  const k = over >= 0 ? over : t;
  const cursor = x(k) + "%";
  const line = data
    .map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1))
    .join(" ");
  const nat = national
    .map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1))
    .join(" ");
  return (
    <div className={"spark" + (active ? " active" : "")}>
      <span>{tr(familyInfo[f].short)}</span>
      <svg
        width="100%"
        height={H}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setOver(
            Math.max(
              0,
              Math.min(
                n - 1,
                Math.round(((e.clientX - r.left) / r.width) * (n - 1)),
              ),
            ),
          );
        }}
        onPointerLeave={() => setOver(-1)}
        role="img"
        aria-label={tr(familyInfo[f].label) + " " + tr(familyInfo[f].unit)}
      >
        {/* Stretch the series while keeping the cursor dot round. */}
        <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
          <path d={nat} className="nat" />
          <line x1={0} x2={100} y1={y(avg)} y2={y(avg)} className="avg" />
          <path d={line} className="own" />
        </svg>
        {n > HISTORY && (
          <line
            x1={x(HISTORY - 0.5) + "%"}
            x2={x(HISTORY - 0.5) + "%"}
            y1={0}
            y2={H}
            className="play"
          />
        )}
        <line x1={cursor} x2={cursor} y1={0} y2={H} className="cursor" />
        <circle cx={cursor} cy={y(data[k] ?? 0)} r={2.6} />
      </svg>
      <b>
        {decimal(data[k] ?? 0, 1)}
        <small>{yearLabel(k)}</small>
      </b>
    </div>
  );
}
