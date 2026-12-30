import type { Measure } from "../../engine/risk";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

const questions: Record<string, string> = {
  proof: "Would checking receipts deter inflated claims?",
  wait: "Could a waiting period prevent claims for existing damage?",
  "bike-frame": "Could frame registration deter false theft claims?",
  "bike-lock": "Would stronger locks prevent thefts?",
  "bike-tracker": "Could GPS recovery reduce theft payouts?",
  "bike-unlocked": "Would secure overnight storage prevent thefts?",
  "bike-wear": "Should cover exclude wear and battery faults?",
  "bike-speed": "Should we stop covering speed pedelecs?",
  "bike-fatbike": "Should we stop covering fatbikes?",
  "bike-cargo": "Should we decline e-cargo bikes from €4,000?",
  "car-tracker": "Could tracking help recover stolen SUVs and electric cars?",
  "car-keyless": "Can shielding keys prevent theft?",
  "car-glass": "Could repairs cost less than replacing glass?",
  "car-dashcam": "Could dashcam evidence reduce collision losses?",
  "moto-lock": "Would a second lock prevent thefts?",
  "moto-tracker": "Could tracking help recover stolen motorbikes?",
  "moto-course": "Would training help new riders avoid accidents?",
  "moto-sport": "Should we stop covering sport bikes?",
  "travel-medical":
    "Could screening prevent medical emergencies for backpackers?",
  "travel-cancel": "Should cancellation cover exclude existing conditions?",
  "travel-baggage": "Should cover exclude unattended baggage?",
  "caravan-lock": "Could wheel clamps deter theft?",
  "caravan-storm": "Would tie-downs prevent storm damage?",
  "caravan-tracker": "Could tracking reduce theft payouts for campers?",
  "home-leak": "Would early leak detection limit water damage?",
  "home-ground": "Should cover exclude groundwater flooding?",
  "home-smoke": "Could earlier smoke warnings limit fire damage?",
  "home-holiday": "Should we stop covering holiday homes?",
  "contents-locks": "Would certified locks prevent break-ins?",
  "contents-alarm": "Could alarms reduce burglary losses?",
  "contents-battery": "Should we exclude unattended charging fires?",
  "contents-student": "Should we stop covering student rooms?",
  "liability-dogs": "Should cover exclude certain dog breeds?",
  "liability-mediation": "Could mediation reduce injury settlements?",
  "car-brakes": "Could brake checks prevent collisions?",
  "moto-gear": "Could protective gear reduce injury costs?",
  "moto-parking": "Would secure parking prevent vandalism?",
  "bike-service": "Would regular servicing prevent accidents?",
  "bike-storage": "Could supervised parking prevent vandalism?",
  "travel-referral": "Could emergency referrals reduce treatment costs?",
  "travel-docs": "Would documentation checks reduce cancellation claims?",
  "travel-limit": "Would baggage limits reduce large payouts?",
  "travel-sports": "Could safety rules prevent adventure sports injuries?",
  "caravan-towing": "Would towing checks prevent collisions?",
  "caravan-shelter": "Could covered storage limit storm damage?",
  "home-roof": "Could roof inspections prevent storm damage?",
  "home-wiring": "Could wiring inspections prevent fires?",
  "contents-hoses": "Could new appliance hoses prevent leaks?",
  "contents-fire": "Could fire-resistant storage limit losses?",
  "liability-repair": "Could repairs reduce property damage payouts?",
  "liability-training": "Could owner training prevent pet damage?",
  "liability-safety": "Would safety checks prevent visitor injuries?",
};

export function researchQuestion(m: Measure) {
  if (m.kind === "Pricing") return tr("Price cities and outskirts separately?");
  return tr(questions[m.flag === "frame" ? m.id : (m.flag ?? m.id)] ?? m.name);
}
