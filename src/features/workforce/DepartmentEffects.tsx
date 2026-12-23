import {
  BadgeEuro,
  ChartNoAxesCombined,
  ClipboardCheck,
  Clock3,
  FileSearch,
  Gavel,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Lightbulb,
  MessageSquareWarning,
  RefreshCw,
  Scale,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Star,
  Stethoscope,
  UserPlus,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Help } from "../../components/Help";
import { investigationCapacity } from "../../engine/claims";
import { brokerCostFactor, hrSupport, partnerOversight } from "../../engine/hr";
import { legalReach } from "../../engine/legal";
import { consultantTrainingDays } from "../../engine/markets";
import { type Game, skill } from "../../engine/model";
import {
  analysisPaused,
  cyberOutage,
  dataDown,
  fraudDown,
  operationsPaused,
} from "../../engine/systems";
import { autoConditions } from "../../engine/underwriting";
import { translator } from "../../lib/i18n";

const tr = translator("workforce");

type Effect = [
  icon: LucideIcon,
  positive: boolean,
  benefit: string,
  drawback: string,
];

function effects(g: Game, team: number): Effect[] {
  const staffed = g.teams[team].count > 0;
  switch (team) {
    case 0:
      return [
        [
          ClipboardCheck,
          autoConditions(g),
          "Checks flagged applications automatically",
          "No automatic checks on flagged applications",
        ],
        [
          ShieldAlert,
          autoConditions(g),
          "Identity checks reduce fraud risk",
          "No automatic identity checks for past fraud",
        ],
        [
          ShieldCheck,
          autoConditions(g),
          "Verified precautions reduce claims",
          "No claim reduction from automatic checks",
        ],
        [
          BadgeEuro,
          autoConditions(g),
          "Lowers the cost of checking precautions",
          "Manual checks cost more",
        ],
      ];
    case 1: {
      const active = staffed && !operationsPaused(g);
      return [
        [Clock3, active, "Processes queued claims", "Claims can wait longer"],
        [
          MessageSquareWarning,
          active,
          "Helps prevent complaints about delays",
          "More risk of complaints about delays",
        ],
        [
          ShieldAlert,
          staffed && !fraudDown(g),
          "Helps detect fraud",
          "More risk of missed fraud",
        ],
        [
          RefreshCw,
          active,
          "Prompt payments encourage renewals",
          "Delays discourage renewals",
        ],
        [
          Star,
          active,
          "Quick settlements build reputation",
          "Long waits hurt reputation",
        ],
        [
          BadgeEuro,
          active,
          "Helps avoid overdue claim costs",
          "More risk of overdue claim costs",
        ],
      ];
    }
    case 2:
      return [
        [
          ShieldAlert,
          staffed && !fraudDown(g),
          "Reduces the risk of undetected fraud",
          "More risk of undetected fraud",
        ],
        [
          SearchCheck,
          investigationCapacity(g) > 0,
          "Investigates suspicious claims automatically",
          "No automatic investigations",
        ],
      ];
    case 3:
      return [
        [
          FileSearch,
          staffed && !dataDown(g),
          "Studies can uncover causes of losses",
          "Loss studies are on hold",
        ],
        [
          Handshake,
          staffed && !analysisPaused(g),
          "Can investigate partner portfolios",
          "Partner analysis is unavailable",
        ],
        [
          Lightbulb,
          staffed,
          "Provides case hints and risk insights",
          "Fewer case hints and risk insights",
        ],
      ];
    case 4:
      return [
        [
          MessageSquareWarning,
          staffed,
          "Reduces complaints",
          "More complaints",
        ],
        [
          RefreshCw,
          staffed,
          "Encourages direct renewals",
          "Fewer direct renewals",
        ],
        [
          BadgeEuro,
          brokerCostFactor(g) < 1,
          "Reduces broker fees",
          "No savings on broker fees",
        ],
        [Star, skill(g, team) > 0, "Gains reputation", "No reputation gain"],
      ];
    case 5: {
      const oversight = partnerOversight(g) > 0;
      return [
        [
          MessageSquareWarning,
          oversight,
          "Reduces complaints about partner sales",
          "More risk of complaints about partner sales",
        ],
        [
          BadgeEuro,
          oversight,
          "Reduces partner commissions",
          "No savings on partner commissions",
        ],
        [Scale, staffed, "Reduces audit risk", "Higher audit risk"],
      ];
    }
    case 6: {
      const support = hrSupport(g) > 0;
      return [
        [
          UserPlus,
          support,
          "Improves hiring and onboarding",
          "No help with hiring or onboarding",
        ],
        [
          UsersRound,
          support,
          "Helps retain employees",
          "More risk of resignations",
        ],
        [
          GraduationCap,
          support,
          "Improves staff training",
          "No training boost",
        ],
        [
          Stethoscope,
          support,
          "Helps limit sick leave during overload",
          "More risk of sick leave during overload",
        ],
      ];
    }
    case 7:
      return [
        [
          ChartNoAxesCombined,
          g.consultantDays.some((days) => days >= consultantTrainingDays),
          "Improves market forecasts and provides advice",
          staffed
            ? "Investment team still in training"
            : "No investment advice",
        ],
      ];
    case 8:
      return [
        [
          Lightbulb,
          staffed && !cyberOutage(g),
          "Can deliver new projects",
          "Project work is on hold",
        ],
        [
          Wrench,
          staffed && !cyberOutage(g),
          "Can maintain systems between projects",
          "No routine system maintenance",
        ],
      ];
    case 9: {
      const internal = staffed && !!g.rules.legal;
      return [
        [
          Gavel,
          internal,
          "Assesses liability in-house",
          "No in-house liability assessments",
        ],
        [
          BadgeEuro,
          internal,
          "Saves on external legal fees",
          "No savings on external legal fees",
        ],
        [
          HeartHandshake,
          !!g.products[7] && legalReach(g) > 0,
          "Legal advice attracts liability customers",
          "No new customers from legal advice",
        ],
      ];
    }
    default:
      return [];
  }
}

export function DepartmentEffects({
  game,
  team,
}: {
  game: Game;
  team: number;
}) {
  return (
    <div className="departmentEffects">
      {effects(game, team).map(([icon, positive, benefit, drawback]) => {
        const detail = tr(positive ? benefit : drawback);
        return (
          <span key={benefit} className={positive ? "good" : "bad"}>
            <Help icon={icon} label={detail}>
              <span className="departmentEffectTip">{detail}</span>
            </Help>
          </span>
        );
      })}
    </div>
  );
}
