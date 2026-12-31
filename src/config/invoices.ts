// The bill behind a disputed claim. Product order and peril indices follow
// risks.json. The first row takes the remainder and always has quantity one.
// A pair can be billed together or in two equal, separately named jobs.
type Row = [
  name: string,
  weight: number,
  quantity: number,
  price?: number | { rate: number },
  pair?: [string, string],
];
export type Trade = "repair" | "goods" | "care" | "booking";
export type Bill = { trade: Trade; rows: [Row, Row, Row, Row] };

export const bills: (Bill | null)[][] = [
  [
    {
      trade: "repair",
      rows: [
        ["Bumper and grille", 40, 1],
        ["Headlamps", 22, 2, 1250, ["Left headlamp", "Right headlamp"]],
        ["Paint labour hours", 24, 1, { rate: 95 }],
        ["Wheel alignment", 4, 1, 150],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Windscreen", 48, 1],
        ["Wiper blades", 5, 2, 45, ["Left wiper blade", "Right wiper blade"]],
        ["Fitting hours", 22, 3, 120],
        ["Camera calibration", 14, 1, 300],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Replacement car", 66, 1],
        ["Child seats", 6, 2, 300],
        ["Winter tyres", 10, 4, 220, ["Front tyres", "Rear tyres"]],
        ["Spare key", 3, 1, 250],
      ],
    },
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Front fork", 38, 1],
        ["Mirrors", 8, 2, 195, ["Left mirror", "Right mirror"]],
        ["Workshop hours", 30, 1, { rate: 95 }],
        ["Fairing panels", 18, 3],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Replacement motorcycle", 66, 1],
        ["Side cases", 12, 2, 400, ["Left side case", "Right side case"]],
        ["Security chain", 3, 1, 160],
        ["Spare key", 3, 1, 180],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Fuel tank", 38, 1],
        ["Side panels", 22, 2, 550, ["Left side panel", "Right side panel"]],
        ["Paint labour hours", 26, 1, { rate: 95 }],
        ["Handlebar grips", 3, 2, 60],
      ],
    },
  ],
  [
    {
      trade: "goods",
      rows: [
        ["Replacement bike", 86, 1],
        ["Bike panniers", 6, 2, 85, ["Left pannier", "Right pannier"]],
        ["Chain lock", 5, 1, 120],
        ["Light set", 3, 1, 65],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Frame", 42, 1],
        ["Wheels", 24, 2, 380, ["Front wheel", "Rear wheel"]],
        ["Workshop hours", 22, 1, { rate: 75 }],
        ["Brake cables", 3, 2, 25],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Drive unit", 40, 1],
        ["Wheel hubs", 24, 2, 250, ["Front hub", "Rear hub"]],
        ["Workshop hours", 24, 1, { rate: 75 }],
        ["Brake cables", 3, 2, 25],
      ],
    },
  ],
  [
    {
      trade: "care",
      rows: [
        ["Emergency treatment", 40, 1],
        ["Nights on the ward", 32, 3],
        ["Scans", 16, 2, 750, ["Initial scan", "Follow-up scan"]],
        ["Medication", 12, 1, 280],
      ],
    },
    {
      trade: "booking",
      rows: [
        ["Flights", 42, 1],
        ["Hotel nights", 34, 7],
        ["Day trips", 14, 2, 160, ["City tour", "Boat tour"]],
        ["Museum passes", 6, 2, 45],
      ],
    },
    null,
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Roof panel", 42, 1],
        ["Skylights", 20, 2, 700, ["Front skylight", "Rear skylight"]],
        ["Workshop hours", 24, 1, { rate: 105 }],
        ["Awning poles", 6, 4, 85],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Side wall", 42, 1],
        ["Window units", 22, 2, 850, ["Kitchen window", "Bedroom window"]],
        ["Workshop hours", 24, 1, { rate: 105 }],
        ["Corner strips", 6, 4, 100],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Replacement vehicle", 66, 1],
        ["Gas bottles", 3, 2, 90],
        ["Solar panels", 12, 2, 450, ["Front solar panel", "Rear solar panel"]],
        ["Camping chairs", 4, 4, 75],
      ],
    },
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Pipe replacement", 38, 1],
        ["Dryer rental days", 12, 10, 75],
        [
          "Plastering (m²)",
          26,
          2,
          { rate: 38 },
          ["Wall plastering (m²)", "Ceiling plastering (m²)"],
        ],
        ["Flooring (m²)", 16, 1, { rate: 78 }],
      ],
    },
    null,
    {
      trade: "repair",
      rows: [
        ["Wall and wiring", 44, 1],
        ["Doors", 18, 3],
        [
          "Plastering (m²)",
          24,
          2,
          { rate: 38 },
          ["Wall plastering (m²)", "Ceiling plastering (m²)"],
        ],
        ["Soot removal hours", 14, 1, { rate: 70 }],
      ],
    },
  ],
  [
    {
      trade: "goods",
      rows: [
        ["Television", 40, 1],
        ["Laptops", 30, 2],
        ["Speakers", 18, 2, 600, ["Left speaker", "Right speaker"]],
        ["Wristwatch", 12, 1],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Sofa", 42, 1],
        ["Rugs", 22, 2, 800, ["Hall rug", "Living room rug"]],
        ["Bookcases", 22, 2],
        ["Curtains", 14, 4],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Kitchen appliances", 42, 1],
        ["Dining chairs", 22, 6],
        ["Curtains", 18, 4, 350, ["Kitchen curtains", "Living room curtains"]],
        ["Lamps", 18, 3],
      ],
    },
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Glass door", 42, 1],
        ["Hinges", 8, 2, 95, ["Upper hinge", "Lower hinge"]],
        ["Fitting hours", 28, 5, 110],
        ["Floor tiles", 16, 8, 45],
      ],
    },
    {
      trade: "care",
      rows: [
        ["Hospital treatment", 44, 1],
        ["Physiotherapy sessions", 26, 9, 85],
        ["Scans", 16, 2, 750, ["Initial scan", "Follow-up scan"]],
        ["Weeks of home help", 14, 4],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Canopy", 44, 1],
        [
          "Support poles",
          20,
          2,
          250,
          ["Left support pole", "Right support pole"],
        ],
        ["Repair hours", 24, 1, { rate: 85 }],
        ["Garden lights", 12, 2, 130],
      ],
    },
  ],
];

// One extra on every bill. Only the billing office knows who needed it.
export const extras: Record<
  Trade,
  { name: string; cap: number; needed: string; chosen: string }
> = {
  repair: {
    name: "Emergency call-out",
    cap: 195,
    needed: "The site was unsafe. The crew had to come out that night.",
    chosen: "The site was already safe. The customer wanted an evening visit.",
  },
  goods: {
    name: "Express delivery",
    cap: 35,
    needed: "The shop had no slower delivery for these goods.",
    chosen: "Standard delivery was free. The customer picked a faster slot.",
  },
  care: {
    name: "Private transfer",
    cap: 240,
    needed: "The doctor ordered the transfer. No ambulance was available.",
    chosen: "A free shuttle was running. The patient preferred a private car.",
  },
  booking: {
    name: "Travel desk fee",
    cap: 45,
    needed: "The airline only accepts cancellations through the travel desk.",
    chosen: "Cancelling online was free. The customer added a phone service.",
  },
};

export const surveys: Record<
  Trade,
  { clean: string; upgrade: string; prior: string }
> = {
  repair: {
    clean: "The repair restores the original condition after this incident.",
    upgrade: "The quote includes a higher finish than the original.",
    prior: "The inspection photos show this damage before the incident.",
  },
  goods: {
    clean: "Seen intact in a photo from last month. Same model on the bill.",
    upgrade:
      "Seen intact in a photo from last month. The bill lists a newer model.",
    prior: "Seen broken in a photo from last month.",
  },
  care: {
    clean: "The patient file links this to the incident. Standard care.",
    upgrade:
      "The patient file links this to the incident. Billed at the luxury rate.",
    prior: "The patient file starts this treatment months before the incident.",
  },
  booking: {
    clean: "Booked before the cancellation. The original class is on the bill.",
    upgrade: "Booked before the cancellation. The bill shows a higher class.",
    prior: "Cancelled and refunded long before this trip fell through.",
  },
};
