// The bill behind a disputed claim. Product order and peril indices follow
// risks.json. The first row takes the remainder and always has quantity one.
type Row = [name: string, weight: number, quantity: number];
export type Trade = "repair" | "goods" | "care" | "booking";
export type Bill = { trade: Trade; rows: [Row, Row, Row, Row] };

export const bills: (Bill | null)[][] = [
  [
    {
      trade: "repair",
      rows: [
        ["Bumper and grille", 40, 1],
        ["Headlamps", 22, 2],
        ["Paint work", 24, 6],
        ["Wheel alignment", 14, 4],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Windscreen", 48, 1],
        ["Rain sensors", 16, 2],
        ["Fitting hours", 22, 5],
        ["Camera calibration", 14, 3],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Replacement car", 66, 1],
        ["Child seats", 8, 2],
        ["Winter tyres", 14, 4],
        ["Spare keys", 12, 3],
      ],
    },
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Front fork", 38, 1],
        ["Mirrors", 14, 2],
        ["Workshop hours", 30, 7],
        ["Fairing panels", 18, 3],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Replacement motorcycle", 66, 1],
        ["Panniers", 14, 2],
        ["Security chains", 8, 3],
        ["Spare keys", 12, 4],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Fuel tank", 38, 1],
        ["Side panels", 22, 2],
        ["Paint work", 26, 5],
        ["Handlebar grips", 14, 4],
      ],
    },
  ],
  [
    {
      trade: "goods",
      rows: [
        ["Replacement bike", 64, 1],
        ["Panniers", 14, 2],
        ["Locks", 12, 3],
        ["Lights", 10, 4],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Frame", 42, 1],
        ["Wheels", 24, 2],
        ["Workshop hours", 22, 4],
        ["Brake cables", 12, 3],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Drive unit", 40, 1],
        ["Wheel hubs", 24, 2],
        ["Workshop hours", 24, 3],
        ["Brake cables", 12, 4],
      ],
    },
  ],
  [
    {
      trade: "care",
      rows: [
        ["Emergency treatment", 40, 1],
        ["Nights on the ward", 32, 3],
        ["Scans", 16, 2],
        ["Medication", 12, 6],
      ],
    },
    {
      trade: "booking",
      rows: [
        ["Flights", 42, 1],
        ["Hotel nights", 34, 7],
        ["Day trips", 14, 4],
        ["Museum passes", 10, 3],
      ],
    },
    null,
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Roof panel", 42, 1],
        ["Skylights", 20, 2],
        ["Workshop hours", 24, 8],
        ["Awning poles", 14, 6],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Side wall", 42, 1],
        ["Window units", 22, 2],
        ["Workshop hours", 24, 7],
        ["Corner strips", 12, 4],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Replacement vehicle", 66, 1],
        ["Gas bottles", 8, 2],
        ["Solar panels", 16, 3],
        ["Camping chairs", 10, 4],
      ],
    },
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Pipe replacement", 38, 1],
        ["Drying machines", 20, 3],
        ["Plaster work", 26, 8],
        ["Floorboards", 16, 6],
      ],
    },
    null,
    {
      trade: "repair",
      rows: [
        ["Wall and wiring", 44, 1],
        ["Doors", 18, 3],
        ["Plaster work", 24, 9],
        ["Smoke cleaning", 14, 4],
      ],
    },
  ],
  [
    {
      trade: "goods",
      rows: [
        ["Television", 40, 1],
        ["Laptops", 30, 2],
        ["Speakers", 18, 4],
        ["Watches", 12, 3],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Sofa", 42, 1],
        ["Rugs", 22, 2],
        ["Bookcases", 22, 3],
        ["Curtains", 14, 4],
      ],
    },
    {
      trade: "goods",
      rows: [
        ["Kitchen appliances", 42, 1],
        ["Dining chairs", 22, 6],
        ["Curtains", 18, 4],
        ["Lamps", 18, 3],
      ],
    },
  ],
  [
    {
      trade: "repair",
      rows: [
        ["Glass door", 42, 1],
        ["Hinges", 14, 3],
        ["Fitting hours", 28, 5],
        ["Floor tiles", 16, 8],
      ],
    },
    {
      trade: "care",
      rows: [
        ["Hospital treatment", 44, 1],
        ["Physiotherapy sessions", 26, 9],
        ["Scans", 16, 2],
        ["Weeks of home help", 14, 4],
      ],
    },
    {
      trade: "repair",
      rows: [
        ["Canopy", 44, 1],
        ["Support poles", 20, 4],
        ["Repair hours", 24, 5],
        ["Garden lights", 12, 6],
      ],
    },
  ],
];

// One extra on every bill. Only the billing office knows who needed it.
export const extras: Record<
  Trade,
  { name: string; needed: string; chosen: string }
> = {
  repair: {
    name: "Emergency call-out",
    needed: "The site was unsafe. The crew had to come out that night.",
    chosen: "The site was already safe. The customer wanted an evening visit.",
  },
  goods: {
    name: "Express delivery",
    needed: "The shop had no slower delivery for these goods.",
    chosen: "Standard delivery was free. The customer picked a faster slot.",
  },
  care: {
    name: "Private transfer",
    needed: "The doctor ordered the transfer. No ambulance was available.",
    chosen: "A free shuttle was running. The patient preferred a private car.",
  },
  booking: {
    name: "Travel desk fee",
    needed: "The airline only accepts cancellations through the travel desk.",
    chosen: "Cancelling online was free. The customer added a phone service.",
  },
};

export const surveys: Record<
  Trade,
  { clean: string; upgrade: string; prior: string }
> = {
  repair: {
    clean: "Fresh damage. The original part and the bill match.",
    upgrade: "Fresh damage. The new part is a grade above the original.",
    prior: "Rust in the break. This damage is older than the incident.",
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
