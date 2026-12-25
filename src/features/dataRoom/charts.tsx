import { decimal, grouped } from "../../lib/format";
import { CarrierText } from "../../components/Carrier";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Metric } from "../../engine/analytics";
import { format } from "./format";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

// Categorical slots validated against the panel surface (#1c2436), dark mode.
export const slots = [
  "#338ced",
  "#e76624",
  "#00a888",
  "#d28e05",
  "#e24d8b",
  "#0aac23",
  "#9887ef",
  "#eb6263",
];
export const neutral = "#7d8799";
export const colour = (slot: number) =>
  slot < 0 ? neutral : slots[slot % slots.length];

function tick(unit: Metric["unit"], n: number) {
  const a = Math.abs(n);
  const short =
    a >= 1e6
      ? decimal(n / 1e6, 1) + "M"
      : a >= 1e4
        ? Math.round(n / 1e3) + "k"
        : a >= 1e3
          ? decimal(n / 1e3, 1) + "k"
          : grouped(Math.round(n * 10) / 10);
  return unit === "money"
    ? "€" + short
    : unit === "pct" || unit === "freq"
      ? short + "%"
      : short;
}
const axis = { stroke: "#4a566c", tick: { fill: "#a8b4c8", fontSize: 11 } };

type TipProps = {
  active?: boolean;
  label?: unknown;
  payload?: ReadonlyArray<{ name?: unknown; value?: unknown; color?: string }>;
};
function Tip({
  active,
  payload,
  label,
  unit,
  sum,
}: TipProps & { unit: Metric["unit"]; sum: boolean }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value !== null && p.value !== undefined);
  const totalValue = rows.reduce((s, p) => s + Number(p.value), 0);
  return (
    <div className="vizTip">
      <b>{String(label)}</b>
      {[...rows].reverse().map((p) => (
        <div key={String(p.name)}>
          <i style={{ background: p.color }} />
          <span>{String(p.name)}</span>
          <strong>{format(unit, Number(p.value))}</strong>
        </div>
      ))}
      {sum && rows.length > 1 && (
        <div className="tipTotal">
          <span>{tr("Total")}</span>
          <strong>{format(unit, totalValue)}</strong>
        </div>
      )}
    </div>
  );
}
export function Legend({
  items,
  hidden,
  toggle,
  picked,
}: {
  items: { key: string; label: string; slot: number }[];
  hidden: string[];
  toggle?: (key: string) => void;
  picked?: number;
}) {
  if (items.length < 2) return null;
  return (
    <div className="vizLegend">
      {items.map((b) => (
        <button
          key={b.key}
          type="button"
          aria-pressed={
            picked === undefined ? !hidden.includes(b.key) : picked === b.slot
          }
          disabled={!toggle}
          className={hidden.includes(b.key) ? "off" : ""}
          onClick={() => toggle?.(b.key)}
        >
          <i style={{ background: colour(b.slot) }} />
          <CarrierText>{tr(b.label)}</CarrierText>
        </button>
      ))}
    </div>
  );
}

function Markers({ list }: { list: { x: string; names: string[] }[] }) {
  return (
    <>
      {list.map((r) => (
        <ReferenceLine
          key={r.x}
          x={r.x}
          stroke="#f2b33d"
          strokeWidth={1.5}
          label={{
            value:
              r.names.length > 1
                ? tr("{0} changes", r.names.length)
                : r.names[0].length > 34
                  ? r.names[0].slice(0, 33) + "…"
                  : r.names[0],
            position: "insideTopLeft",
            fill: "#f2b33d",
            fontSize: 10,
          }}
        />
      ))}
    </>
  );
}

export function TrendChart({
  data,
  series,
  metric,
  hidden,
  marks,
  height = 300,
  picked,
  onPick,
}: {
  data: Record<string, number | string | null>[];
  series: { key: string; label: string; slot: number }[];
  metric: Metric;
  hidden: string[];
  marks: { x: string; names: string[] }[];
  height?: number;
  picked?: string;
  onPick?: (key: string) => void;
}) {
  const dim = (key: string) => (picked && picked !== key ? 0.35 : 1);
  const visible = series.filter((s) => !hidden.includes(s.key));
  const common = (
    <>
      <CartesianGrid vertical={false} stroke="#2b3549" />
      <XAxis
        tickFormatter={(value) => String(value)}
        dataKey="label"
        {...axis}
        interval="preserveStartEnd"
        minTickGap={18}
      />
      <YAxis {...axis} width={58} tickFormatter={(n) => tick(metric.unit, n)} />
      <Tooltip
        cursor={
          metric.stack
            ? { fill: "#ffffff10" }
            : { stroke: "#a8b4c8", strokeWidth: 1 }
        }
        content={(p) => (
          <Tip {...(p as TipProps)} unit={metric.unit} sum={metric.stack} />
        )}
      />
      <Markers list={marks} />
    </>
  );
  return (
    <div className="vizChart" style={{ height }}>
      <ResponsiveContainer>
        {metric.stack ? (
          <BarChart
            data={data}
            margin={{ top: 14, right: 8, left: 0, bottom: 0 }}
            barCategoryGap="18%"
          >
            {common}
            {visible.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="a"
                fill={colour(s.slot)}
                fillOpacity={dim(s.key)}
                stroke="#1c2436"
                strokeWidth={1}
                radius={i === visible.length - 1 ? [3, 3, 0, 0] : 0}
                isAnimationActive={false}
                cursor={onPick ? "pointer" : undefined}
                onClick={onPick ? () => onPick(s.key) : undefined}
              />
            ))}
          </BarChart>
        ) : (
          <LineChart
            data={data}
            margin={{ top: 14, right: 12, left: 0, bottom: 0 }}
          >
            {common}
            {visible.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stroke={colour(s.slot)}
                strokeOpacity={dim(s.key)}
                strokeWidth={picked === s.key ? 3 : 2}
                dot={metric.valuation ? { r: 2 } : false}
                activeDot={{ r: 4, stroke: "#1c2436", strokeWidth: 2 }}
                cursor={onPick ? "pointer" : undefined}
                onClick={onPick ? () => onPick(s.key) : undefined}
                connectNulls={!metric.valuation}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
