import { LockKeyhole } from "lucide-react";
import { Screen } from "../../lib/screens";
import { Help } from "../../components/Help";
import { money, pct, rounded, decimal } from "../../lib/format";
import { go } from "../../stores/game";
import { world, type Game } from "../../engine/model";
import {
  M,
  matrix,
  metricById,
  monthLabel,
  period,
  blank,
  sameFocus,
  type Focus,
  vectors,
  lineTotal,
  type Month,
  type Vec,
} from "../../engine/analytics";
import { featureProject, hasFeature } from "../../engine/systems";
import { perils } from "../../engine/risk";
import { markers } from "./changes";
import { Box } from "./Box";
import { Measures } from "./Measures";
import {
  ClaimTriangle,
  useTriangleView,
  type Investigate,
} from "./ClaimTriangle";
import { Legend, TrendChart } from "./charts";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function ProductLab({
  g,
  line,
  all,
  months,
  focus,
  pick,
  investigate,
  panel,
}: {
  g: Game;
  line: number;
  all: Month[];
  months: Month[];
  focus: Focus | null;
  pick: (f: Focus) => void;
  investigate: Investigate;
  panel: string;
}) {
  const triangleView = useTriangleView();
  if (panel === "measures") return <Measures g={g} line={line} all={all} />;
  if (panel === "triangle")
    return (
      <ClaimTriangle
        state={triangleView}
        g={g}
        line={line}
        all={all}
        count={months.length}
        investigate={investigate}
      />
    );
  const at = (segment: number, peril: number) => ({
    ...blank(line),
    segment,
    peril,
  });
  const isPicked = (f: Focus) => !!focus && sameFocus(f, focus);

  if (!hasFeature(g, "mart"))
    return (
      <Box title={tr(world.lines[line] + " · Claim frequency by peril")}>
        <div className="chips">
          {perils[line].map((p, k) => {
            const v = period(months, (m) => vectors(m, line, "peril")[k]);
            return (
              <button
                key={p}
                type="button"
                className="secondary small"
                aria-pressed={isPicked(at(-1, k))}
                onClick={() => pick(at(-1, k))}
              >
                {tr(p)} ·{" "}
                {v[M.exposure] ? pct((100 * v[M.claims]) / v[M.exposure]) : "—"}
              </button>
            );
          })}
        </div>
        <p className="vizNote">
          {tr("Select a peril to investigate it across this product.")}
        </p>
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            {tr(
              "Unlock {0} to compare object types and discover targeted measures.",
              tr(featureProject("mart").name),
            )}
          </p>
          <button
            type="button"
            className="secondary small"
            onClick={() => go(Screen.Research)}
          >
            {tr("Open research & development")}
          </button>
        </div>
      </Box>
    );
  if (panel === "perils") {
    const freq = metricById("frequency"),
      sev = metricById("severity");
    const perilSeries = perils[line].map((label, i) => ({
      key: "k" + i,
      label: tr(label),
      slot: i,
    }));
    const pickPeril = (key: string) => pick(at(-1, Number(key.slice(1))));
    const marks = markers(g, line, months).map((mark) => ({
      ...mark,
      x: tr(mark.x),
    }));
    const data = months.map((m, i) => {
      const row: Record<string, number | string | null> = {
        label: tr(monthLabel(m.m)) + (m.live ? " ·" : ""),
      };
      const window = months.slice(Math.max(0, i - 2), i + 1);
      vectors(m, line, "peril").forEach(
        (v, k) => (row["k" + k] = freq.value(v)),
      );
      perils[line].forEach((_, k) => {
        const v = period(window, (x) => vectors(x, line, "peril")[k]);
        row["s" + k] = v[M.claims] >= 1 ? sev.value(v) : null;
      });
      return row;
    });
    const sevSeries = perilSeries.map((s, k) => ({ ...s, key: "s" + k }));

    return (
      <div className="vizPair">
        <Box title={tr(world.lines[line] + " · Claim frequency by peril")}>
          <Legend
            items={perilSeries}
            hidden={[]}
            toggle={pickPeril}
            picked={focus?.peril}
          />
          <TrendChart
            data={data}
            series={perilSeries}
            picked={perilSeries.find((b) => isPicked(at(-1, b.slot)))?.key}
            onPick={pickPeril}
            metric={{ ...freq, stack: true }}
            hidden={[]}
            marks={marks}
            height={240}
          />
          <p className="vizNote">
            {tr(
              "Stacked: the bar height is the total claim frequency for the month.",
            )}
          </p>
        </Box>
        <Box title={tr(world.lines[line] + " · Average claim by peril")}>
          <Legend
            items={sevSeries}
            hidden={[]}
            toggle={pickPeril}
            picked={focus?.peril}
          />
          <TrendChart
            data={data}
            series={sevSeries}
            picked={sevSeries.find((b) => isPicked(at(-1, b.slot)))?.key}
            onPick={pickPeril}
            metric={sev}
            hidden={[]}
            marks={marks}
            height={240}
          />
          <p className="vizNote">
            {tr(
              "Rolling three months, so single large claims do not dominate.",
            )}
          </p>
        </Box>
      </div>
    );
  }
  const grid = matrix(months, line);
  const lineTotalV = period(months, (m) => lineTotal(m, line));
  return (
    <Box
      title={tr(world.lines[line] + " · Object type × peril")}
      className="matrixBox"
    >
      <div className="table matrix">
        <table>
          <thead>
            <tr>
              <th>{tr("Object type")}</th>
              <th>{tr("Policy-years")}</th>
              {perils[line].map((p, k) => (
                <th key={p} className={isPicked(at(-1, k)) ? "picked" : ""}>
                  <button
                    type="button"
                    className="rowPick"
                    onClick={() => pick(at(-1, k))}
                  >
                    {tr(p)}
                  </button>
                </th>
              ))}
              <th>{tr("All perils")}</th>
              <th>{tr("Loss ratio")}</th>
            </tr>
          </thead>
          <tbody>
            {grid.map((r, sg) => {
              const exposure = r.all[M.exposure];
              const cell = (v: Vec, f: Focus, key: string) => {
                // Shade by claims against the pricing basis, once there is enough to see.
                const rel =
                  v[M.expClaims] > 0 ? v[M.claims] / v[M.expClaims] : 1;
                const shade =
                  v[M.claims] < 3
                    ? undefined
                    : rel > 1.15
                      ? `rgba(235, 98, 99, ${Math.min(0.55, (rel - 1) * 0.35)})`
                      : rel < 0.85
                        ? `rgba(51, 140, 237, ${Math.min(0.45, (1 - rel) * 0.6)})`
                        : undefined;
                return (
                  <td
                    key={key}
                    style={{ background: shade }}
                    className={isPicked(f) ? "picked" : ""}
                  >
                    <button
                      type="button"
                      onClick={() => pick(f)}
                      title={tr(
                        decimal(rel, 2) +
                          "× the claims priced in · select to point the analysts here",
                      )}
                    >
                      <b>
                        {exposure
                          ? decimal((100 * v[M.claims]) / exposure, 1) + "%"
                          : "—"}
                      </b>
                      <span>
                        {rounded(v[M.claims])} ·{" "}
                        {v[M.claims] ? money(v[M.claimed] / v[M.claims]) : "—"}
                      </span>
                    </button>
                  </td>
                );
              };
              return (
                <tr key={r.label}>
                  <td className={isPicked(at(sg, -1)) ? "picked" : ""}>
                    <button
                      type="button"
                      className="rowPick"
                      onClick={() => pick(at(sg, -1))}
                    >
                      {tr(r.label)}
                    </button>
                  </td>
                  <td>{exposure.toFixed(0)}</td>
                  {r.cells.map((c, k) => cell(c, at(sg, k), "k" + k))}
                  {cell(r.all, at(sg, -1), "all")}
                  <td
                    className={
                      r.all[M.earned] &&
                      (100 * r.all[M.claimed]) / r.all[M.earned] > 85
                        ? "bad"
                        : ""
                    }
                  >
                    {r.all[M.earned]
                      ? pct((100 * r.all[M.claimed]) / r.all[M.earned])
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="vizNote">
        {tr("Red above pricing · Blue below · Select a cell to investigate.")}
        <Help label={tr("matrix cells")}>
          {tr(
            "Each cell shows frequency, claim count and average claim. Select an object type or peril to investigate the whole group.",
          )}
        </Help>{" "}
        {tr("Line total")} {rounded(lineTotalV[M.claims])} {tr("claims over")}{" "}
        {lineTotalV[M.exposure].toFixed(0)} {tr("policy-years.")}
      </p>
    </Box>
  );
}
