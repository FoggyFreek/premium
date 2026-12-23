// IDs are persisted in browser sessions and playtest telemetry.
export const Screen = {
  Country: 0,
  Products: 1,
  Underwriting: 2,
  Claims: 3,
  Workforce: 4,
  Investments: 5,
  Partners: 6,
  DataRoom: 7,
  Research: 8,
  Reinsurance: 9,
  Campaigns: 10,
} as const;

export type ScreenId = (typeof Screen)[keyof typeof Screen];

export const screenNames: Record<ScreenId, string> = {
  [Screen.Country]: "Country",
  [Screen.Products]: "Products & pricing",
  [Screen.Underwriting]: "Underwriting & compliance",
  [Screen.Claims]: "Claims & fraud",
  [Screen.Workforce]: "Workforce",
  [Screen.Investments]: "Investments",
  [Screen.Partners]: "Partners & offers",
  [Screen.DataRoom]: "Data room",
  [Screen.Research]: "Research & development",
  [Screen.Reinsurance]: "Reinsurance",
  [Screen.Campaigns]: "Campaigns",
};
