import type { ComponentType } from "react";
import {
  type LucideIcon,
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
import type { Game } from "../engine/model";
import { Screen, type ScreenId } from "../lib/screens";
import {
  type NavigationStatus,
  claimsStatus,
  dataRoomStatus,
  investmentStatus,
  partnerStatus,
  reinsuranceStatus,
  researchStatus,
  underwritingStatus,
  workforceStatus,
} from "./navigationStatus";
import { Underwriting } from "../features/underwriting/Underwriting";
import { Claims } from "../features/claims/Claims";
import { Workforce } from "../features/workforce/Workforce";
import { Investments } from "../features/investments/Investments";
import { Partners } from "../features/partners/Partners";
import { Research } from "../features/research/Research";
import { Prevention } from "../features/prevention/Prevention";
import { Reinsurance } from "../features/reinsurance/Reinsurance";
import { loadPanel } from "./loadPanel";

// Keep both Recharts consumers out of the initial map download.
const Products = loadPanel(
  async () => (await import("../features/products/Products")).Products,
);
const DataRoom = loadPanel(
  async () => (await import("../features/dataRoom/DataRoom")).DataRoom,
);

type ManagementPanel = {
  icon: LucideIcon;
  component: ComponentType;
  status?: (game: Game) => NavigationStatus;
};

export type PageId = Exclude<ScreenId, typeof Screen.Country>;

export const panels: Record<PageId, ManagementPanel> = {
  [Screen.Products]: { icon: Tags, component: Products },
  [Screen.Underwriting]: {
    icon: SlidersHorizontal,
    component: Underwriting,
    status: underwritingStatus,
  },
  [Screen.Claims]: {
    icon: FileSearch,
    component: Claims,
    status: claimsStatus,
  },
  [Screen.Workforce]: {
    icon: UsersRound,
    component: Workforce,
    status: workforceStatus,
  },
  [Screen.Investments]: {
    icon: ChartNoAxesCombined,
    component: Investments,
    status: investmentStatus,
  },
  [Screen.Partners]: {
    icon: Handshake,
    component: Partners,
    status: partnerStatus,
  },
  [Screen.DataRoom]: {
    icon: Database,
    component: DataRoom,
    status: dataRoomStatus,
  },
  [Screen.Research]: {
    icon: Hammer,
    component: Research,
    status: researchStatus,
  },
  [Screen.Reinsurance]: {
    icon: ShieldPlus,
    component: Reinsurance,
    status: reinsuranceStatus,
  },
  [Screen.Campaigns]: {
    icon: Megaphone,
    component: Prevention,
    status: (g) => ({
      count: g.prevention.filter((r) => r.launched && !r.finished).length,
    }),
  },
};
