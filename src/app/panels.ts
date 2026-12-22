import {readyRequests} from "../engine/underwriting";
import type { ComponentType } from "react";
import {
  type LucideIcon,
  Map as MapIcon,
  Tags,
  SlidersHorizontal,
  FileSearch,
  UsersRound,
  ChartNoAxesCombined,
  Handshake,
  Database,
  Hammer,
  ShieldPlus,
  Megaphone,
} from "lucide-react";
import { canAdjust } from "../engine/partners";
import { interviewDue, type Game } from "../engine/model";
import { Screen, type ScreenId } from "../lib/screens";
import { Country } from "../features/map/Country";
import { weatherForecast } from "../engine/weather";
import { openAlerts } from "../engine/analytics";
import { Products } from "../features/products/Products";
import { Underwriting } from "../features/underwriting/Underwriting";
import { Claims } from "../features/claims/Claims";
import { Workforce } from "../features/workforce/Workforce";
import { Investments } from "../features/investments/Investments";
import { Partners } from "../features/partners/Partners";
import { DataRoom } from "../features/dataRoom/DataRoom";
import { Research } from "../features/research/Research";
import { dataDown, developmentBlock } from "../engine/systems";
import { Prevention } from "../features/prevention/Prevention";
import { needsRenewal, renewalReminderDay } from "../engine/reinsurance";
import { Reinsurance } from "../features/reinsurance/Reinsurance";

type ManagementPanel = {
  icon: LucideIcon;
  component: ComponentType;
  heading?: string;
  alerts?: (game: Game) => number;
};

export const panels: Record<ScreenId, ManagementPanel> = {
  [Screen.Country]: {
    icon: MapIcon,
    component: Country,
    alerts: (g) => (g.office < 0 || g.ending ? 0 : weatherForecast(g).length),
  },
  [Screen.Products]: { icon: Tags, component: Products },
  [Screen.Underwriting]: {
    icon: SlidersHorizontal,
    component: Underwriting,
    alerts: (g) => readyRequests(g).length,
  },
  [Screen.Claims]: {
    icon: FileSearch,
    component: Claims,
    alerts: (g) => g.queue.length + Number(interviewDue(g)),
  },
  [Screen.Workforce]: { icon: UsersRound, component: Workforce },
  [Screen.Investments]: { icon: ChartNoAxesCombined, component: Investments },
  [Screen.Partners]: {
    icon: Handshake,
    component: Partners,
    alerts: (g) =>
      g.offers.filter(
        (o, i) =>
          o.deal.renewal ||
          (o.arrives <= g.day && o.state === "pending") ||
          canAdjust(g, i),
      ).length,
  },
  [Screen.DataRoom]: {
    icon: Database,
    component: DataRoom,
    alerts: (g) =>
      g.teams[3].count && !dataDown(g) ? openAlerts(g).length : 0,
  },
  [Screen.Research]: {
    icon: Hammer,
    component: Research,
    alerts: (g) =>
      Number(["cash", "staff"].includes(developmentBlock(g))) + g.rd.systems.filter((s) => s.outage).length,
  },
  [Screen.Reinsurance]: {
    icon: ShieldPlus,
    component: Reinsurance,
    alerts: (g) =>
      Number(!g.ending && g.day % 365 >= renewalReminderDay && needsRenewal(g)),
  },
  [Screen.Campaigns]: {
    icon: Megaphone,
    component: Prevention,
    heading: "Prevention campaigns",
    alerts: (g) => g.prevention.filter((r) => r.launched && !r.finished).length,
  },
};
