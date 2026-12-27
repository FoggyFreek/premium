import { usePhone } from "../../components/usePhone";
import {
  TrendingUp,
  FileSearch,
  TriangleRight,
  ShieldCheck,
  Columns3,
  LayoutDashboard,
  Radar,
  ChartSpline,
  ChartColumn,
  Grid3x3,
  Layers,
  ShieldPlus,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { metricById, type Vec } from "../../engine/analytics";
import { translator } from "../../lib/i18n";
import { format } from "./format";

const tr = translator("dataRoom");
const groups = [
  {
    question: "Are we growing?",
    icon: TrendingUp,
    ids: ["earned", "active", "added", "lapsed"],
  },
  {
    question: "What drives losses?",
    icon: FileSearch,
    ids: ["claims", "claimed", "frequency", "severity", "loss"],
  },
  {
    question: "How do claims develop?",
    icon: TriangleRight,
    ids: ["triangle", "perils", "matrix", "sizes"],
  },
  {
    question: "What do we insure?",
    icon: ShieldCheck,
    ids: ["premium", "insured", "averageInsured", "modules", "measures"],
  },
  {
    question: "Where do we stand out?",
    icon: Columns3,
    ids: ["portfolio", "score", "heat", "radar"],
  },
];
const comparisons: Record<string, string> = {
  portfolio: "Portfolio scorecard",
  score: "Compare groups",
  heat: "Loss ratio heatmap",
  radar: "Trend radar",
  triangle: "Claim triangle",
  sizes: "Claim size distribution",
  perils: "Claims by peril",
  matrix: "Object type × peril",
  modules: "Coverage modules",
  measures: "Risk measures",
};
export const productPanels = [
  "triangle",
  "sizes",
  "perils",
  "matrix",
  "modules",
  "measures",
];
const extraIcons: Record<string, LucideIcon> = {
  score: Table2,
  heat: Grid3x3,
  portfolio: LayoutDashboard,
  radar: Radar,
  triangle: TriangleRight,
  sizes: ChartColumn,
  perils: ChartSpline,
  matrix: Grid3x3,
  modules: Layers,
  measures: ShieldPlus,
};
export const descriptions: Record<string, string> = {
  earned:
    "Premium earned for cover provided during the month, regardless of when customers paid.",
  active: "Policies that were still active at the end of each month.",
  added: "Policies that started during the month.",
  lapsed: "Policies that left the portfolio during the month.",
  claims: "Claims counted in the month they were reported.",
  claimed: "The reported value of new claims, including amounts still unpaid.",
  frequency:
    "Claims per 100 policy-years. The trend uses a rolling three-month window.",
  severity:
    "Reported claim cost divided by the number of claims. The trend uses a rolling three-month window.",
  loss: "Reported claim costs as a share of earned premium. The trend uses a rolling three-month window.",
  premium:
    "Annual premium per policy. The trend uses a rolling three-month window.",
  insured:
    "Total value of insured objects at month-end. Liability has no insured object.",
  averageInsured:
    "Average value per insured object at month-end. Liability is excluded.",
  score:
    "Compare the same groups across metrics. Select a column heading to open its monthly trend.",
  heat: "Monthly reported claims cost as a share of earned premium. Above 100%, claims alone exceed premium.",
  triangle:
    "Each row follows claims from their report date. Select cells to see payments by peril.",
  sizes:
    "Direct claims closed in this period, grouped by covered amount before the deductible.",
  perils:
    "Compare how often each peril occurs with the average size of its claims.",
  matrix:
    "Select a cell to compare its claim frequency and average claim with the pricing assumptions in the analyst desk.",
  modules:
    "Compare premiums, payments and margins by object and coverage module on your own book.",
  measures:
    "Review adoption and projected savings for the selected product. Adoption reflects the current book.",
  portfolio:
    "Review the selected portfolio and its costs. Partner rows are included in the product totals.",
  radar:
    "Find combinations of objects and perils with more claims than expected over the last six months.",
};
export const reportName = (id: string) =>
  tr(comparisons[id] ?? metricById(id).label);

export function Questions({
  id,
  open,
  summary,
  monthly,
  rolling,
}: {
  id: string;
  open: (id: string) => void;
  summary: Vec;
  monthly: Vec[];
  rolling: Vec[];
}) {
  const group = groups.find((g) => g.ids.includes(id))!;
  const phone = usePhone();
  return (
    <nav className="questions" aria-label={tr("Reports")}>
      {phone ? (
        <select
          className="reportQuestion"
          aria-label={tr("Reports")}
          value={group.ids[0]}
          onChange={(e) => open(e.target.value)}
        >
          {groups.map(({ question, ids }) => (
            <option key={question} value={ids[0]}>
              {tr(question)}
            </option>
          ))}
        </select>
      ) : (
        <div className="questionTabs">
          {groups.map(({ question, icon: Icon, ids }) => (
            <button
              key={question}
              data-group={ids[0]}
              aria-pressed={ids.includes(id)}
              onClick={() => open(ids[0])}
            >
              <Icon size={17} />
              {tr(question)}
            </button>
          ))}
        </div>
      )}
      <div className="previews">
        {group.ids.map((key) => {
          const Icon = extraIcons[key];
          const metric = metricById(key);
          return (
            <button
              key={key}
              data-preview={key}
              aria-pressed={key === id}
              onClick={() => open(key)}
            >
              <span>{reportName(key)}</span>
              {Icon ? (
                <Icon size={26} />
              ) : (
                <>
                  <strong>
                    {format(
                      metric.unit,
                      monthly.length ? metric.value(summary) : null,
                    )}
                  </strong>
                  <Spark
                    bars={metric.stack}
                    values={(metric.stack || metric.valuation
                      ? monthly
                      : rolling
                    ).map(metric.value)}
                  />
                </>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Spark({ bars, values }: { bars: boolean; values: (number | null)[] }) {
  const numbers = values.filter((n): n is number => n !== null);
  if (!numbers.length) return null;
  const max = Math.max(...numbers),
    min = bars ? 0 : Math.min(...numbers);
  const step = 120 / values.length;
  const top = (n: number) =>
    max === min ? (bars ? 32 : 17) : 32 - (29 * (n - min)) / (max - min);
  // Break the line across months with no denominator.
  const path = values
    .map((n, i) =>
      n === null
        ? ""
        : (values[i - 1] == null ? "M" : "L") + (i + 0.5) * step + " " + top(n),
    )
    .join(" ");
  return (
    <svg viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
      {bars ? (
        values.map(
          (n, i) =>
            n !== null && (
              <rect
                key={i}
                x={i * step}
                y={top(n)}
                width={step * 0.72}
                height={32 - top(n)}
                rx={Math.min(step / 5, 1.3)}
                fill="currentColor"
              />
            ),
        )
      ) : (
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          d={path}
        />
      )}
    </svg>
  );
}
