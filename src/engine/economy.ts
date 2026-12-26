import { historySeed } from "./eras";
import { HISTORY, published, republic, type Republic } from "./republic";

// Points of annual inflation, relative demand for new policies, sensitivity
// to price differences, and annual return shifts in world.sectors order.
const climates = {
  "Steady growth": {
    target: 2,
    demand: 1,
    sensitivity: 1,
    returns: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  "Strong demand": {
    target: 3.8,
    demand: 1.09,
    sensitivity: 0.79,
    returns: [-0.004, 0.02, 0.012, 0, 0.035, 0.01, 0, 0.028],
  },
  "Weak demand": {
    target: 0.7,
    demand: 0.88,
    sensitivity: 1.27,
    returns: [0.012, -0.02, -0.025, 0, -0.032, -0.012, 0.01, -0.036],
  },
  "Supply shortage": {
    target: 5.9,
    demand: 0.95,
    sensitivity: 1.14,
    returns: [-0.018, 0.012, 0.04, 0, -0.02, 0.032, -0.01, -0.025],
  },
} as const;
type Climate = keyof typeof climates;
// Policy rates and decisions are in percentage points. Market returns and
// the annual short fee are fractions, like the stock ledger.
const neutral = 2;
function bankDecision(previous: number, inflation: number, jobs: number) {
  const target = neutral + 0.8 * (inflation - 2) + 0.5 * jobs;
  const step = Math.max(-1.25, Math.min(1.25, 0.6 * (target - previous)));
  const rate = Math.max(
    0.5,
    Math.min(6, Math.round(4 * (previous + step)) / 4),
  );
  const change = rate - previous;
  const gap = rate - neutral;
  // Higher yields support reinvestment, while a hike weighs on existing
  // bonds and credit-sensitive firms. Spread repricing over the year.
  const returns = [
    0.005 * gap - 0.014 * change,
    -0.005 * gap - 0.006 * change,
    -0.001 * gap,
    -0.001 * gap,
    -0.004 * gap - 0.007 * change,
    -0.002 * gap,
    -0.001 * gap,
    -0.007 * gap - 0.01 * change,
  ];
  return { rate, change, returns };
}

// Public national developments affect specific industries, independently
// of the broad business cycle. Indices follow world.sectors.
const sectorEffects: Record<string, [number, number]> = {
  slump: [0, 0.005],
  cycling: [1, 0.012],
  renewal: [1, 0.015],
  cars: [2, 0.012],
  travel: [2, 0.009],
  digital: [4, 0.018],
  freeze: [5, 0.02],
  dry: [5, -0.012],
  age: [6, 0.012],
  health: [6, 0.018],
  migration: [7, 0.014],
  defects: [7, -0.022],
  decay: [7, -0.012],
};
type Pressure = Readonly<{
  lines: readonly number[];
  points: number;
  source?: string;
  related: readonly number[];
}>;
type Year = {
  climate: Climate;
  since: number;
  driver?: string;
  risingPressure?: boolean;
  unemployment: number;
  inflation: number;
  index: number;
  wages: number;
  demand: number;
  sensitivity: number;
  bank: ReturnType<typeof bankDecision>;
  developments: readonly { name: string; sector: number; shift: number }[];
  climateReturns: readonly number[];
  returns: readonly number[];
  pressure: Pressure;
};

const opening: Year = {
  climate: "Steady growth",
  since: 0,
  unemployment: 0,
  inflation: 0,
  index: 1,
  wages: 1,
  demand: 1,
  sensitivity: 1,
  bank: bankDecision(neutral, 2, 0),
  developments: [],
  climateReturns: climates["Steady growth"].returns,
  returns: climates["Steady growth"].returns,
  pressure: { lines: [], points: 0, related: [] },
};

// Only public episodes from the last completed year can explain a change.
// Several periods can run together, e.g. a credit squeeze and hard winters.
const influences: Record<string, [Climate, number]> = {
  boom: ["Strong demand", 0.85],
  recovery: ["Strong demand", 0.4],
  slump: ["Weak demand", -1.05],
  health: ["Weak demand", -0.45],
  freeze: ["Supply shortage", 0.55],
  dry: ["Supply shortage", 0.5],
  renewal: ["Strong demand", 0.35],
};
const exposed: Record<string, number[]> = {
  cars: [0, 1],
  cycling: [2, 1],
  freeze: [0, 5],
  wet: [5, 6],
  dry: [4, 5],
  decay: [5, 6],
  defects: [5, 7],
  renewal: [5, 6],
  tourism: [3, 4],
  travel: [3, 4],
  health: [3, 7],
  litigation: [7, 0],
  rings: [2, 6],
  migration: [0, 6],
  age: [7, 4],
};

const draw = (seed: number, channel: string, period: number) =>
  historySeed(seed, "prices/" + channel, period) / 4294967296;

// Construction is lazy, in chronological order. Durations are private:
// forecasts cannot read the end of a period or next year's inflation.
type Path = { years: Year[]; turn: number; rotation: number };
const paths = new WeakMap<Republic, Path>();

function advance(rep: Republic, path: Path, period = path.years.length) {
  const { seed } = rep;
  const previous = path.years[path.years.length - 1];
  const initial = path.years.length === 1;
  const t = published(period) - 1;
  const active =
    t < 0 ? [] : rep.eras.filter((e) => e.publicAt <= t && e.end > t);
  const regions = rep.economy[t];
  // There is no labour report before the first year of the archive.
  const unemployment =
    t < 0
      ? 6
      : regions.reduce((s, r) => s + r.unemployment, 0) / regions.length;
  const jobs = Math.max(-1, Math.min(1, (6 - unemployment) / 4));
  const driver = active
    .filter((e) => influences[e.key])
    .sort(
      (a, b) => Math.abs(influences[b.key][1]) - Math.abs(influences[a.key][1]),
    )[0];
  const signal = driver && influences[driver.key];
  const sample = (name: string) => draw(seed, name, period);
  let { climate, since, pressure } = previous;
  if (period === path.turn) {
    const weights: Record<Climate, number> = {
      "Steady growth": 1.3,
      "Strong demand": 1 + 0.6 * jobs,
      "Weak demand": 1 - 0.6 * jobs,
      "Supply shortage": 0.8,
    };
    if (signal) weights[signal[0]] += 1.6;
    if (!initial) weights[climate] = 0;
    let roll =
      sample("climate") * Object.values(weights).reduce((a, b) => a + b);
    climate = (Object.keys(weights) as Climate[]).find(
      (key) => (roll -= weights[key]) < 0,
    )!;
    since = period;
    path.turn += 2 + Math.floor(3 * sample("duration"));
  }
  const conditions = climates[climate];
  // Last year's credit conditions act with a lag. This year's decision
  // uses the new price report, never a forecast of the next cycle.
  const target =
    conditions.target +
    0.45 * jobs +
    (signal?.[1] ?? 0) -
    0.22 * (previous.bank.rate - neutral);
  const carry = initial ? target : previous.inflation;
  const rate = 0.32 * carry + 0.68 * target + (sample("inflation") - 0.5) * 1.7;
  // Keep cool years distinct near zero, even during a prolonged downturn.
  const bounded = rate < 0.7 ? 0.7 / (1.7 - rate) : Math.min(8, rate);
  const inflation = Math.round(100 * bounded) / 100;
  const bank = bankDecision(previous.bank.rate, inflation, jobs);
  const credit = (bank.rate - neutral) / 100;
  const returns = conditions.returns.map((base, i) => base + bank.returns[i]);
  const developments = [];
  for (const era of active) {
    const effect = sectorEffects[era.key];
    if (!effect) continue;
    const [sector, shift] = effect;
    returns[sector] += shift;
    developments.push({ name: era.name, sector, shift });
  }
  const index = previous.index * (1 + inflation / 100);
  // Salaries catch up more slowly than repair bills. Changes affect actual
  // staffing costs, onboarding fees and the same company's budget previews.
  const wages = 1 + 0.55 * (previous.index - 1) + 0.15 * (index - 1);

  if (period === path.rotation) {
    const available = (l: number) => !pressure.lines.includes(l);
    const candidates = active.filter((e) => exposed[e.key]?.some(available));
    const source = candidates[Math.floor(sample("source") * candidates.length)];
    const pool = rep.national[t].map((_, l) => l).filter(available);
    const relevant = source ? exposed[source.key].filter(available) : pool;
    const first = relevant[Math.floor(sample("first") * relevant.length)];
    const rest = relevant.length > 1 ? relevant : pool;
    const others = rest.filter((l) => l !== first);
    const second = others[Math.floor(sample("second") * others.length)];
    pressure = {
      lines: [first, second],
      points: Math.round(14 + 14 * sample("cost") + 1.5 * inflation),
      source: source?.name,
      // A second product drawn from the wider pool has an independent shock.
      related: source ? relevant : [],
    };
    path.rotation += 2 + Math.floor(2 * sample("rotation"));
  }
  path.years.push({
    climate,
    since,
    driver: driver?.name,
    risingPressure: signal && signal[1] > 0,
    unemployment,
    inflation,
    index,
    wages,
    demand: conditions.demand * (1 - credit),
    sensitivity: conditions.sensitivity * (1 + 1.5 * credit),
    bank,
    developments,
    climateReturns: conditions.returns,
    returns,
    pressure,
  });
}

export function economicYear(seed: number, period: number): Readonly<Year> {
  if (period <= 0) return opening;
  const rep = republic(seed);
  if (rep.steady) return opening;
  let path = paths.get(rep);
  if (!path) {
    path = { years: [opening], turn: 1, rotation: 5 };
    paths.set(rep, path);
  }
  while (path.years.length <= period) advance(rep, path);
  return path.years[period];
}

export function shortBorrowRate(g: { seed: number; period: number }) {
  return (economicYear(g.seed, g.period).bank.rate + 1) / 100;
}

// Archive slots run from 1995 through the last closed year. The pre-launch
// path uses negative periods and its own clock, so opening the archive can
// never advance or reprice a company. Rebase both series to launch = 1.
export function economicHistory(
  rep: Republic,
  period: number,
): readonly Readonly<Year>[] {
  const pub = published(period);
  if (rep.steady) return Array(pub).fill(opening);
  const past: Path = {
    years: [opening],
    turn: -HISTORY,
    rotation: 1 - HISTORY,
  };
  for (let i = -HISTORY; i < 0; i++) advance(rep, past, i);
  const base = past.years[HISTORY];
  const archive = past.years.slice(1).map((y) => ({
    ...y,
    index: y.index / base.index,
    wages: y.wages / base.wages,
  }));
  for (let t = HISTORY; t < pub; t++)
    archive.push(economicYear(rep.seed, t - HISTORY));
  return archive;
}

export function yearCostPressure(
  { index, pressure }: Readonly<Year>,
  line: number,
) {
  return (
    (index - 1) * 100 + (pressure.lines.includes(line) ? pressure.points : 0)
  );
}

export function costPressure(
  g: { seed: number; period: number },
  line: number,
  period = g.period,
) {
  return yearCostPressure(economicYear(g.seed, period), line);
}
