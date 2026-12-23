import type { Family } from "./republic";
import type { WeatherKind } from "./weather";
import { temperaturePerils } from "./temperature";
import { hazardLines, hazardPeril } from "./localRisk";

// Stable keys are used in saves and decision replays. Effects are relative percentage reductions
// at standard reach, except rep (company reputation points).
export const types = [
  "Awareness",
  "Education",
  "Subsidy",
  "Damage limitation",
  "Community & reputation",
  "Market awareness",
] as const;
export type Initiative = {
  id: string;
  name: string;
  type: number;
  info: string;
  targets: Record<number, number[]>;
  freq: number;
  sev: number;
  half: number;
  unit: number;
  rep: number;
  equipment?: string;
  segment?: number;
  retention?: number;
  acquisition?: number;
  interest?: number;
  complaints?: number;
  statistic?: Family;
  weather?: WeatherKind;
};
const catalogue: Initiative[] = [];
function add(
  line: number,
  id: string,
  name: string,
  type: number,
  peril: number,
  freq: number,
  sev: number,
  half: number,
  info: string,
  unit = 0,
  extra: Partial<Initiative> = {},
) {
  catalogue.push({
    id,
    name,
    type,
    info,
    targets: { [line]: peril < 0 ? [0, 1, 2] : [peril] },
    freq,
    sev,
    half,
    unit,
    rep: 0,
    ...extra,
  });
}
add(
  0,
  "road",
  "Eyes on the Road",
  0,
  0,
  8,
  0,
  6,
  "Send commuters reminders to put phones away and allow more stopping distance.",
);
add(
  0,
  "driver",
  "Defensive Driving Academy",
  1,
  0,
  14,
  5,
  20,
  "Run hazard perception classes with local driving schools.",
);
add(
  0,
  "winter",
  "Winter Road Readiness",
  2,
  0,
  12,
  8,
  16,
  "Contribute to winter tyre and brake inspections.",
  30,
);
add(
  0,
  "chip",
  "Repair That Chip",
  3,
  1,
  0,
  25,
  10,
  "Arrange mobile chip repair before cracks require a replacement windscreen.",
);
add(
  0,
  "keys",
  "Protect Your Keys",
  0,
  2,
  16,
  0,
  8,
  "Show drivers how to store keyless fobs securely, especially for SUVs and electric cars.",
);
add(
  0,
  "vehicle",
  "Vehicle Security Cashback",
  2,
  2,
  22,
  8,
  52,
  "Offer cashback on approved vehicle tracking devices.",
  45,
  { equipment: "car-tracker" },
);

add(
  1,
  "visible",
  "Ride to Be Seen",
  0,
  0,
  9,
  0,
  6,
  "Promote conspicuous clothing and working lights during the evening commute.",
);
add(
  1,
  "refresher",
  "Back on Two Wheels",
  1,
  0,
  16,
  5,
  20,
  "Offer spring refresher classes for returning riders.",
);
add(
  1,
  "gear",
  "Protective Gear Grant",
  2,
  0,
  0,
  18,
  40,
  "Help riders replace worn protective clothing.",
  50,
);
add(
  1,
  "twice",
  "Lock It Twice",
  0,
  1,
  13,
  0,
  8,
  "Demonstrate the benefit of securing a bike to a fixed point.",
);
add(
  1,
  "parking",
  "Secure Parking Partnership",
  2,
  1,
  24,
  0,
  32,
  "Subsidise passes at staffed parking facilities.",
  25,
);
add(
  1,
  "park",
  "Park Smart",
  0,
  2,
  15,
  0,
  8,
  "Map staffed motorcycle parking and encourage riders to report vandalism hotspots.",
  0,
  { statistic: "vandalism" },
);

add(
  2,
  "lose",
  "Lock It or Lose It",
  0,
  0,
  12,
  0,
  6,
  "Show riders how to secure the frame and wheels even on short stops.",
);
add(
  2,
  "double",
  "Double Lock Cashback",
  2,
  0,
  24,
  0,
  52,
  "Refund part of the price of a second approved bicycle lock.",
  20,
  { equipment: "bike-lock" },
);
add(
  2,
  "find",
  "Find My Bike",
  2,
  0,
  5,
  26,
  52,
  "Fund trackers and registration to recover stolen bikes.",
  30,
  { equipment: "bike-tracker" },
);
add(
  2,
  "cycling",
  "Safer Electric Cycling",
  1,
  1,
  17,
  0,
  24,
  "Teach riders how to handle heavier bikes and judge braking distances.",
);
add(
  2,
  "check",
  "Free Safety Check",
  2,
  1,
  13,
  7,
  16,
  "Fund brake, lighting and tyre checks at local repair shops.",
  12,
);
add(
  2,
  "stands",
  "Safe Stands",
  4,
  2,
  18,
  0,
  20,
  "Work with councils to improve lighting and supervision at cycle stands.",
  0,
  { rep: 0.3 },
);

add(
  3,
  "prepared",
  "Travel Prepared",
  0,
  -1,
  5,
  0,
  6,
  "Distribute a pre-departure checklist covering health, bookings and luggage.",
);
add(
  3,
  "call",
  "Call Before You Pay",
  3,
  0,
  0,
  22,
  12,
  "Give travellers access to a medical assistance line and vetted clinics abroad.",
);
add(
  3,
  "healthy",
  "Healthy Holidays",
  1,
  0,
  13,
  0,
  12,
  "Organise pre-travel health briefings with travel clinics.",
);
add(
  3,
  "book",
  "Book with Confidence",
  1,
  1,
  10,
  6,
  12,
  "Help travellers check entry requirements and refund deadlines.",
);
add(
  3,
  "flex",
  "Flexible Booking Cashback",
  2,
  1,
  0,
  23,
  20,
  "Contribute to the cost of refundable fares and reservations.",
  15,
);
add(
  3,
  "bags",
  "Keep Your Bags Close",
  0,
  2,
  16,
  0,
  8,
  "Remind travellers to tag luggage and keep valuables in hand baggage.",
  0,
  { statistic: "travelIncident" },
);

add(
  4,
  "camp",
  "Storm Ready Campsites",
  0,
  0,
  12,
  6,
  8,
  "Send severe weather alerts and awning storage reminders.",
);
add(
  4,
  "anchor",
  "Anchor Down",
  2,
  0,
  18,
  15,
  40,
  "Help pay for approved storm straps and anchors.",
  25,
  { equipment: "caravan-storm" },
);
add(
  4,
  "dimensions",
  "Know Your Dimensions",
  0,
  1,
  10,
  0,
  8,
  "Distribute dashboard cards showing vehicle height and width.",
);
add(
  4,
  "manoeuvre",
  "Caravan Manoeuvring Course",
  1,
  1,
  18,
  5,
  24,
  "Run practical towing, reversing and parking sessions.",
);
add(
  4,
  "storage",
  "Secure Winter Storage",
  2,
  2,
  23,
  0,
  24,
  "Negotiate discounted winter storage at secure facilities.",
  40,
);
add(
  4,
  "recover",
  "Motorhome Recovery Programme",
  2,
  2,
  0,
  28,
  52,
  "Help owners install recovery beacons on their vehicles.",
  55,
  { equipment: "caravan-tracker" },
);

add(
  5,
  "tap",
  "Know Your Stopcock",
  0,
  0,
  0,
  16,
  10,
  "Help residents locate their water shut-off valve before a leak.",
);
add(
  5,
  "leak",
  "Leak Detector Grant",
  2,
  0,
  8,
  28,
  52,
  "Contribute to the cost of automatic leak sensors.",
  35,
  { equipment: "home-leak" },
);
add(
  5,
  "pipes",
  "Prevent Frozen Pipes",
  1,
  0,
  17,
  0,
  12,
  "Teach owners and tenants to insulate pipes and winterise empty properties.",
  0,
  { statistic: "waterDamage", targets: { 5: [0], 6: [1] } },
);
add(
  5,
  "storm",
  "Stormproof Your Home",
  1,
  1,
  13,
  10,
  16,
  "Run workshops on checking gutters, shutters and loose outdoor fittings.",
);
add(
  5,
  "roof",
  "Roof Inspection Subsidy",
  2,
  1,
  21,
  12,
  52,
  "Part-fund professional inspections ahead of storm season.",
  60,
);
add(
  5,
  "warning",
  "Early Warning Saves Homes",
  2,
  2,
  5,
  30,
  52,
  "Help households install linked smoke alarms.",
  25,
  { equipment: "home-smoke" },
);

add(
  6,
  "occupied",
  "Make It Look Occupied",
  0,
  0,
  12,
  0,
  8,
  "Encourage timer lights and neighbour check-ins during holidays.",
);
add(
  6,
  "secure",
  "Secure Home Cashback",
  2,
  0,
  24,
  0,
  52,
  "Offer rebates for monitored home alarms.",
  40,
  { equipment: "contents-alarm" },
);
add(
  6,
  "register",
  "Register Your Valuables",
  1,
  0,
  0,
  14,
  32,
  "Run property marking sessions to improve recovery of stolen goods.",
);
add(
  6,
  "protect",
  "Protect What Matters",
  0,
  1,
  0,
  17,
  10,
  "Move valuables away from pipework and store documents above likely flood levels.",
  0,
  { statistic: "waterDamage" },
);
add(
  6,
  "alarm",
  "Water Alarm Giveaway",
  2,
  1,
  0,
  24,
  40,
  "Distribute low-cost water alarms for kitchens and utility rooms.",
  12,
);
add(
  6,
  "charge",
  "Charge Safely",
  0,
  2,
  19,
  0,
  10,
  "Share fire service advice on supervised charging and damaged batteries.",
);

add(
  7,
  "diy",
  "Think Before You DIY",
  0,
  0,
  12,
  0,
  8,
  "Protect neighbouring property during renovations and check borrowed tools before use.",
  0,
  { statistic: "propertyDamage" },
);
add(
  7,
  "borrow",
  "Borrow with Care",
  1,
  0,
  14,
  5,
  16,
  "Teach families to check borrowed tools and equipment before use.",
);
add(
  7,
  "visits",
  "A Safer Home for Visitors",
  1,
  1,
  16,
  0,
  20,
  "Run home safety sessions on trip hazards, stairs and safe access for visitors.",
  0,
  { statistic: "personalAccident" },
);
add(
  7,
  "early",
  "Early Resolution Helpline",
  3,
  1,
  0,
  21,
  12,
  "Provide early mediation advice before disputes escalate.",
);
add(
  7,
  "pets",
  "Responsible Pet Ownership",
  0,
  2,
  14,
  0,
  10,
  "Promote safe interactions with animals in shared spaces.",
);
add(
  7,
  "dog",
  "Dog Training Cashback",
  2,
  2,
  27,
  8,
  40,
  "Contribute to accredited dog training for pet owners.",
  25,
  { segment: 3 },
);

const all = Object.fromEntries(
  Array.from({ length: 8 }, (_, l) => [l, [0, 1, 2]]),
);
add(
  -1,
  "household",
  "Prevention Starts at Home",
  0,
  -1,
  4,
  0,
  8,
  "Send households a seasonal home safety checklist.",
  0,
  { targets: { 5: all[5], 6: all[6], 7: all[7] } },
);
add(
  -1,
  "roads",
  "Safe Roads Valdoria",
  4,
  -1,
  6,
  0,
  12,
  "Sponsor road safety events for drivers and cyclists.",
  0,
  { targets: { 0: [0], 1: [0], 2: [1], 4: [1] }, rep: 0.5 },
);
add(
  -1,
  "weather",
  "Weather Ready",
  0,
  -1,
  0,
  10,
  8,
  "Send storm alerts and checklists for securing vehicles, roofs and valuables.",
  0,
  { targets: { 0: [1], 4: [0], 5: [0, 1], 6: [1] } },
);
add(
  -1,
  "watch",
  "Neighbourhood Watch",
  4,
  -1,
  8,
  0,
  16,
  "Support neighbourhood groups that report theft, burglary and vandalism.",
  0,
  { targets: { 0: [1, 2], 1: [1, 2], 2: [0, 2], 4: [2], 6: [0] }, rep: 0.4 },
);
add(
  -1,
  "explain",
  "Your Insurance Explained",
  4,
  -1,
  0,
  0,
  12,
  "Explain policy wording to reduce service complaints.",
  0,
  { targets: all, rep: 0.6, complaints: 15 },
);
add(
  -1,
  "here",
  "We're Here When It Matters",
  4,
  -1,
  0,
  0,
  12,
  "Make customer assistance easier to find ahead of renewal.",
  0,
  { targets: all, rep: 1.5, retention: 2 },
);
add(
  -1,
  "local",
  "Supporting Local Communities",
  4,
  -1,
  0,
  0,
  20,
  "Sponsor local clubs and charities to attract new customers.",
  0,
  { targets: all, rep: 2, acquisition: 5 },
);
add(
  -1,
  "week",
  "Valdoria Safety Week",
  4,
  -1,
  3,
  0,
  16,
  "Host public prevention events across the selected communities.",
  0,
  { targets: all, rep: 1.5 },
);
// Each regional risk has a public response and a more intensive policyholder option.
add(
  -1,
  "thaw",
  "Before the Thaw",
  0,
  -1,
  11,
  6,
  8,
  "Send frost alerts and checklists for spotting leaks in unoccupied homes.",
  0,
  { statistic: "waterDamage", targets: { 5: [0], 6: [1] } },
);
add(
  5,
  "plumber",
  "Pipe Inspection Vouchers",
  2,
  0,
  20,
  10,
  32,
  "Help owners pay for inspections of ageing joints and exposed pipes.",
  32,
  { statistic: "waterDamage" },
);
add(
  -1,
  "hailAlert",
  "Under Cover Before Hail",
  0,
  -1,
  9,
  8,
  5,
  "Share shelter locations and reminders to close roof shutters before hail arrives.",
  0,
  { statistic: "hail", targets: { 0: [1], 4: [0], 5: [1] } },
);
add(
  4,
  "hailCover",
  "Padded Caravan Covers",
  2,
  0,
  8,
  24,
  36,
  "Contribute to fitted hail covers for parked caravans and campers.",
  40,
  { statistic: "hail" },
);
add(
  -1,
  "litParking",
  "Park in the Light",
  0,
  -1,
  10,
  0,
  10,
  "Publish supervised parking and cycle stand locations near busy venues.",
  0,
  { statistic: "vandalism", targets: { 0: [1], 1: [2], 2: [2] } },
);
add(
  2,
  "bikeLocker",
  "Secure Cycle Lockers",
  2,
  2,
  10,
  4,
  26,
  "Subsidise enclosed lockers at railway stations to prevent theft and deliberate damage.",
  18,
  { statistic: "vandalism", targets: { 2: [0, 2] } },
);
add(
  -1,
  "paths",
  "Share the Path",
  0,
  -1,
  9,
  3,
  8,
  "Mark safer detours and promote safe passing on crowded shared paths.",
  0,
  { statistic: "personalAccident", targets: { 2: [1], 7: [1] } },
);
add(
  7,
  "handrails",
  "Safer Steps Grant",
  2,
  1,
  18,
  12,
  40,
  "Provide vouchers for slip-resistant stair strips at entrances and landings.",
  8,
  { statistic: "personalAccident" },
);
add(
  7,
  "move",
  "Moving Day Checklist",
  0,
  0,
  13,
  4,
  14,
  "Protect shared entrances and neighbours’ belongings when moving heavy furniture.",
  0,
  { statistic: "propertyDamage" },
);
add(
  7,
  "repair",
  "Neighbour Repair Service",
  3,
  0,
  0,
  30,
  26,
  "Arrange prompt repairs after customers or their pets damage someone else’s property.",
  0,
  { statistic: "propertyDamage", targets: { 7: [0, 2] } },
);
add(
  3,
  "travelBrief",
  "Departure Briefing",
  0,
  -1,
  10,
  5,
  6,
  "Send destination health alerts, assistance contacts and baggage checklists.",
  0,
  { statistic: "travelIncident", targets: { 3: [0, 2] } },
);
add(
  3,
  "bagTrace",
  "Baggage Tracing Service",
  3,
  2,
  0,
  28,
  26,
  "Arrange rapid tracing and return of misplaced bags before replacement.",
  0,
  { statistic: "travelIncident" },
);
add(
  3,
  "reroute",
  "Check Before Departure",
  0,
  -1,
  11,
  6,
  5,
  "Send service alerts, rebooking instructions and baggage transfer reminders.",
  0,
  { statistic: "travelDisruption", targets: { 3: [1, 2] } },
);
add(
  3,
  "rebook",
  "Emergency Rebooking Desk",
  3,
  1,
  0,
  26,
  12,
  "Reserve alternative departures and help customers reclaim cancelled fares.",
  0,
  { statistic: "travelDisruption" },
);
// Alerts can only be booked from a published watch. Keep them out of the
// regular catalogue, suggestions and the existing response stream indices.

function alert(
  kind: WeatherKind,
  name: string,
  info: string,
  freq: number,
  sev: number,
) {
  const targets: Initiative["targets"] = {};
  if (kind === "cold" || kind === "heat") {
    for (const [line, k] of temperaturePerils[kind]) targets[line] = [k];
  } else {
    for (const line of hazardLines(kind))
      targets[line] = [hazardPeril(kind, line)];
  }
  add(-1, kind + "Alert", name, 0, -1, freq, sev, 0, info, 0, {
    weather: kind,
    targets,
  });
}
alert(
  "storm",
  "Storm alert",
  "Secure roof fittings, garden furniture and caravan awnings.",
  0,
  14,
);
alert(
  "flood",
  "Flood alert",
  "Move valuables upstairs and tow caravans to higher ground.",
  0,
  15,
);
alert(
  "cold",
  "Frost alert",
  "Insulate exposed pipes and check empty homes for leaks.",
  12,
  8,
);
alert(
  "heat",
  "Fire safety alert",
  "Clear dry debris and keep heat sources away from sheds.",
  14,
  8,
);
// Append after alerts to preserve every existing response stream.
add(
  -1,
  "discover",
  "Discover the Value of Insurance",
  5,
  -1,
  0,
  0,
  16,
  "Show uninsured households what an unexpected bill could cost. Some will shop around, and some will remember your name.",
  0,
  { targets: all, interest: 24, acquisition: 2.4, rep: 0.6 },
);
add(
  -1,
  "firstCover",
  "Your First Policy",
  5,
  -1,
  0,
  0,
  12,
  "Run free insurance workshops for first-time buyers. More households start comparing offers, including your rivals’ quotes.",
  0,
  { targets: all, interest: 52, acquisition: 1.6, rep: 1.2 },
);
export const initiatives = catalogue.filter((x) => !x.weather);
export const publicCampaign = (x: Initiative) => x.type === 0 || !!x.interest;
export const initiative = Object.fromEntries(catalogue.map((x) => [x.id, x]));
export const durations = [2, 4, 8, 12, 16];
export const budgets = ["Modest", "Standard", "Extensive", "Maximum"];
export const prices = [
  [500, 0.03], // Public advertising per 1,000 residents per week.
  [1000, 125],
  [1000, 75],
  [1500, 150],
  [2500, 200],
  [3500, 0.65], // Market awareness per 1,000 residents per week.
];
export const items = [
  "awareness",
  "education",
  "subsidies",
  "limitation",
  "community",
  "marketAwareness",
];
