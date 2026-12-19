// The link identifies the insured interest. The trace describes what happened.
// Each can be learned from the customer or an independent document. A route
// combines one of each. Neither record knows the verdict on its own.
type Evidence = [
  ask: string,
  reply: string,
  check: string,
  source: string,
  record: string,
];
export type RecordSymbol =
  | "car"
  | "impact"
  | "tools"
  | "key"
  | "camera"
  | "van"
  | "bike"
  | "refund"
  | "card"
  | "ticket"
  | "bag"
  | "tree"
  | "clock"
  | "water"
  | "home"
  | "flame"
  | "box"
  | "aid";
export type RecordEntry = [
  reference: string,
  description: string,
  symbol: RecordSymbol,
];
export type Trail = {
  // Captions for the two possible independent documents. Each document
  // contains only what that source knows, never the other half of the join.
  field: string;
  entries: RecordEntry[];
  serviceCard?: boolean;
  // For time problems the first mark is the later, unpaid transaction.
  timing?: "inspection" | "cheque";
  note: string;
  marks: [string, string];
  // Optional customer labels. The file note maps these to {first} and
  // {second} in the independent record, in a different order each game.
  labels?: [string, string];
  link: Evidence;
  trace: Evidence;
  // What the two records establish together, shown only at closure.
  conclusion: [string, string];
};
export type Opening = [
  title: string,
  statement: string,
  question: string,
  reply: string,
  context?: string,
];
type Incident = { primary: Opening; alternate: Opening; trail: Trail };

// Indexed by the product and peril IDs in risks.json.
export const incidents: Incident[][] = [
  [
    // Car
    {
      primary: [
        "Paint on the guardrail",
        "I swerved to avoid a car spinning across both lanes and hit the guardrail. I pulled into the lay-by to check the damage.",
        "What happened to the other driver?",
        "We swapped numbers on the back of a fuel receipt.",
      ],
      alternate: [
        "The loose load",
        "I drove into a pile of crates that fell off a lorry. We pulled the wood out of my grille, but the grille was split right across.",
        "Did you get the haulier’s name?",
        "Only a trading name. The cab and trailer had different logos.",
        "The garage recommends replacing the grille.",
      ],
      trail: {
        note: "The patrol issued two windscreen passes. One driver hit the rail. The other was sent to the same lay-by to avoid traffic.",
        field: "Insured car · windscreen pass",
        entries: [
          ["{safe}", "Diverted · no contact", "car"],
          ["{hit}", "Paint transferred to guardrail", "impact"],
        ],
        marks: ["red", "silver"],
        link: [
          "What did the patrol officer give you?",
          "A {mine} pass for the windscreen. I tucked it under the wiper so it wouldn’t blow away.",
          "Match the plate to the passes",
          "Patrol register",
          "The insured plate was issued a {mine} pass.",
        ],
        trace: [
          "Who photographed the rail?",
          "A patrol officer. The photo of the car against the rail shows a corner of a {hit} pass.",
          "Compare the patrol photographs",
          "Traffic unit",
          "The car with the {safe} pass was diverted without contact. Paint came off the car carrying the {hit} pass.",
        ],
        conclusion: [
          "The paint transfer belongs to the insured car.",
          "The insured car was diverted without hitting the rail. The paint came from the other car.",
        ],
      },
    },
    {
      primary: [
        "A crack under the seal",
        "I heard a sharp crack on the bypass. A stone had hit my glass roof. I could see cracks running under the trim and had to get the whole panel replaced.",
        "What did you think the noise was?",
        "I thought I’d lost a wheel trim. Then I saw little bits of glass on the seat.",
      ],
      alternate: [
        "Falling tiles",
        "I parked by the scaffolding outside the library. When I got back I found a hole in the glass roof and shards all over my seats.",
        "Who cleared the seats?",
        "The site foreman lent me a vacuum. I kept one piece in an envelope.",
      ],
      trail: {
        note: "The workshop put two cars on one invoice. One needed only an inspection. The fitter used a lifting rig to replace the other car’s glass roof.",
        field: "Key assigned to",
        entries: [
          ["{hit}", "Roof glass replaced", "tools"],
          ["{safe}", "Inspected · no work needed", "car"],
        ],
        marks: ["bay 3", "bay 8"],
        link: [
          "Where did the fitter put your keys?",
          "He hung them on the hook for {mine}. I’ve still got the slip with the bay number on it.",
          "Read the key tags",
          "Key cabinet",
          "The key tag places the insured car in {mine}.",
        ],
        trace: [
          "Which bay needed the lifting rig?",
          "I watched them wheel it over to {hit}. The technician was taking pictures.",
          "Check the fitter’s time sheet",
          "Glass workshop",
          "The fitter replaced the roof glass in {hit}. The car in {safe} passed inspection without work.",
        ],
        conclusion: [
          "The roof replacement was performed on the insured car.",
          "The glass was replaced on another car. The insured car passed inspection.",
        ],
      },
    },
    {
      primary: [
        "The ferry deck",
        "I parked on the lower deck and handed my keys to the crew. When I went back to collect the car, there was an empty space where I’d left it.",
        "Did the alarm go off?",
        "I heard several alarms when we cast off. They all sounded alike.",
      ],
      alternate: [
        "The last train home",
        "I left my car in the station garage. When I got off the last train and went to collect it, my space was empty.",
        "Did you keep the parking ticket?",
        "It’s still inside the clear sleeve on my train pass.",
        "The exit camera logged the plate an hour before the train arrived.",
      ],
      trail: {
        note: "Only two cars were on the lower deck, one on each side. One was collected with a forged slip. The corrected map puts stairs 1 and 2 on the {first} side and stair 3 on the {second} side.",
        field: "Boarding position",
        entries: [
          ["{safe}", "Collected by owner", "car"],
          ["{hit}", "Forged collection slip", "key"],
        ],
        marks: ["port", "starboard"],
        labels: ["stair 2", "stair 3"],
        link: [
          "Where did you leave the car?",
          "Beside {mine}. My boarding photo shows the sign.",
          "Locate the insured plate",
          "Boarding manifest",
          "The insured plate is beside {mine}.",
        ],
        trace: [
          "What did the crew tell you about the forged slip?",
          "They said whoever had the forged slip drove off in the car by the {hit} stairs.",
          "Read the unloading report",
          "Deck officer",
          "Someone used a forged collection slip at the {hit} stairs. The owner collected the car by the {safe} stairs.",
        ],
        conclusion: [
          "Someone used the forged slip to take the insured car.",
          "The owner collected the insured car. The forged slip was for the other car.",
        ],
      },
    },
  ],
  [
    // Motorbike
    {
      primary: [
        "A bend in the road",
        "I went into the bend and my wheels slid out from under me. The rider behind me stopped and helped me get the bike onto a trailer.",
        "When did you notice the gravel?",
        "Only when I saw it stuck to my gloves.",
      ],
      alternate: [
        "The low barrier",
        "The car park barrier came down as I rode through. The front wheel folded under me.",
        "Was anyone at the booth?",
        "The attendant came running out with a blanket.",
      ],
      trail: {
        note: "Two riders reached the bend together. One fell on loose gravel and the other stopped to help. Each helmet camera was paired with its rider’s motorcycle for that trip.",
        field: "Paired helmet",
        entries: [
          ["{hit}", "Rider fell on gravel", "impact"],
          ["{safe}", "Rider stopped upright", "camera"],
        ],
        marks: ["white helmet", "black helmet"],
        link: [
          "Which helmet were you wearing?",
          "The {mine}. You can see it in the photo I keep with my licence.",
          "Compare the helmet camera pairing",
          "Dealer pairing sheet",
          "The insured vehicle’s intercom was paired to the {mine}.",
        ],
        trace: [
          "Which helmet camera hit the ground?",
          "The clip from the {hit} ends with the camera right down in the gravel.",
          "Watch the last minute of both rides",
          "Ride recorder",
          "The rider in the {safe} stopped safely. The rider in the {hit} fell on the gravel.",
        ],
        conclusion: [
          "The insured rider was on the machine that slid.",
          "The insured rider stopped to help. The crashed machine belongs to the other rider.",
        ],
      },
    },
    {
      primary: [
        "The market shutters",
        "I’d chained my motorcycle up by the flower stalls. I got back just as they were pulling the shutters down. All I could see was my chain, cut clean through.",
        "Where’s the second key?",
        "In a kitchen drawer with keys to two flats I haven’t lived in for years.",
      ],
      alternate: [
        "An empty garage",
        "I found the door to our shared garage unlocked and my motorcycle missing.",
        "Who else has a key?",
        "The upstairs tenant and the building manager each have one.",
      ],
      trail: {
        note: "Customers park at the shutter facing their stall. Stall 12 faces the {first} shutter and stall 21 the {second}. Security saw someone cut one chain and load a motorcycle into a van.",
        field: "Parking slip issued by",
        entries: [
          ["{hit}", "Motorcycle taken in a van", "van"],
          ["{safe}", "Owner rode away", "key"],
        ],
        marks: ["green", "cream"],
        labels: ["stall 12", "stall 21"],
        link: [
          "Which stall issued your parking slip?",
          "The florist at {mine} stamped it for me. You can still read the number.",
          "Check the stamp on the parking slip",
          "Market office",
          "The stamp on the customer’s parking slip belongs to {mine}.",
        ],
        trace: [
          "Where exactly was the chain?",
          "I saw the porter pick up the cut chain beside the {hit} shutter and put it in a bag.",
          "Look up the loading-bay video",
          "Market security",
          "Someone cut the chain at the {hit} shutter and loaded the motorcycle into a van. The owner rode away from the {safe} shutter.",
        ],
        conclusion: [
          "The parking slip places this machine at the cut chain.",
          "The insured machine was ridden away by its owner. The chain belonged to a different machine.",
        ],
      },
    },
    {
      primary: [
        "Words in the paint",
        "When I came out of the cinema I could see someone had scratched words into the paint on my bike. It was too dark to read them.",
        "When did you photograph the scratches?",
        "First thing the next morning. I could finally read what they’d scratched into the paint.",
      ],
      alternate: [
        "The crushed tank",
        "After my night shift I found my motorcycle on its side. There was a boot print in a dent on the fuel tank.",
        "Did you see anyone leaving?",
        "Only a cleaning cart at the far end of the car park.",
      ],
      trail: {
        note: "Both screenings used identical parking vouchers. Just one motorcycle was parked during each show. The ticket scans tell us which show each rider attended.",
        field: "Parking ticket valid for",
        entries: [
          ["{hit}", "Scratches reported", "tools"],
          ["{safe}", "No visible damage", "camera"],
        ],
        marks: ["matinee", "evening show"],
        link: [
          "Which screening did you attend?",
          "The {mine}. They scanned my ticket on the way in and out.",
          "Read the entrance scans",
          "Cinema till",
          "The customer’s parking ran for the {mine} only.",
        ],
        trace: [
          "When did the usher say it happened?",
          "I spoke to the usher. She said the scratching happened during the {hit}.",
          "Check the ushers’ reports",
          "Duty book",
          "The camera shows someone scratching a motorcycle during the {hit}. All vehicles left undamaged after the {safe}.",
        ],
        conclusion: [
          "The parking interval includes the vandalism.",
          "The customer’s entire visit falls outside the damage interval. The machine left intact.",
        ],
      },
    },
  ],
  [
    // Bike
    {
      primary: [
        "The station cage",
        "I locked my bike in the station cage at eight this morning. When I got back at six, my bike was gone. All I found was the cut chain.",
        "Did you keep the broken chain?",
        "I took a close-up and gave the chain to the attendant.",
      ],
      alternate: [
        "At the school gates",
        "I locked my bike to the rack before the school concert. When I came out, my bike was gone and the lock had been cut.",
        "Did you tell the school?",
        "The caretaker took a photo before he swept up the metal filings.",
      ],
      trail: {
        note: "The customer copied the frame number from an old service card onto the claim form. The workshop replaced the frame between that service and the theft. Which frame was stolen?",
        serviceCard: true,
        field: "Replacement frame",
        entries: [
          ["{safe}", "Owner checkout", "bike"],
          ["{hit}", "Chain cut · loaded into van", "van"],
        ],
        marks: ["{oldFrame}", "{newFrame}"],
        link: [
          "Which frame did the workshop fit?",
          "I checked the workshop invoice. The replacement frame number is {mine}.",
          "Trace the warranty exchange",
          "Workshop record",
          "The frame currently fitted to the insured bicycle carries {mine}.",
        ],
        trace: [
          "What did the attendant find?",
          "He showed me the ticket still hanging from the cut chain. It had frame number {hit} on it.",
          "Check the gate scans",
          "Station log",
          "The owner checked out {safe} normally. The camera shows the chain for {hit} being cut and the bike loaded into a van.",
        ],
        conclusion: [
          "The replacement frame is the one taken from the cage.",
          "The customer checked out the replacement bike. The theft involved another registration.",
        ],
      },
    },
    {
      primary: [
        "Across the tram tracks",
        "My front wheel caught in the tram track and I went over the bars. I couldn’t get the bike to run straight afterwards.",
        "Did the tram stop?",
        "It was still at the terminus. A passenger ran over to help.",
      ],
      alternate: [
        "The river steps",
        "A rider swerved into me on the towpath. I fell down the steps and the bike landed on the stone edge.",
        "Who carried the bike back up?",
        "Two people from a rowing club carried it between them.",
      ],
      trail: {
        note: "The courier marked two bikes at the crossing with different colours of tape. The workshop found one twisted frame but put the same name on both jobs.",
        field: "Collection label",
        entries: [
          ["{safe}", "Frame straight", "bike"],
          ["{hit}", "Frame bent by 18 mm", "tools"],
        ],
        marks: ["blue tape", "yellow tape"],
        link: [
          "How did the courier mark your bike?",
          "She wrapped {mine} around the left pedal. I watched her do it.",
          "Check the courier’s collection photo",
          "Courier manifest",
          "The insured frame number is visible beside {mine}.",
        ],
        trace: [
          "Which bike failed the alignment test?",
          "The mechanic said the bike with {hit} had a bent frame.",
          "Read the alignment measurements",
          "Workshop bench",
          "The bike with {safe} measured straight. The frame marked with {hit} was 18 mm out of alignment.",
        ],
        conclusion: [
          "The bent frame is the one collected under this policy.",
          "The insured frame measured straight. The estimate covers the other bicycle.",
        ],
      },
    },
    {
      primary: [
        "Damage at the bike racks",
        "I went to unlock my bike and saw both brake cables hanging loose. Someone had cut them.",
        "Did you try to ride it?",
        "I turned the pedals once. It sounded like a pepper mill.",
      ],
      alternate: [
        "The bent rack",
        "My bike was still locked to the rack. Someone had twisted both wheels around the rail.",
        "How did you get it home?",
        "I borrowed a trolley from the supermarket.",
      ],
      trail: {
        note: "Two bikes were parked, one on each rack. The mechanic found grit in the hubs of the bike with cut cables. Police collected a sample.",
        field: "Rack on permit",
        entries: [
          ["{hit}", "Grit in hubs · cables cut", "tools"],
          ["{safe}", "Passed ride check", "bike"],
        ],
        marks: ["canal side", "street side"],
        link: [
          "Which rack did you use?",
          "My parking permit says {mine}.",
          "Match the permit to the rack",
          "Rack allocation",
          "The insured bike was docked on the {mine}.",
        ],
        trace: [
          "Which rack did the police take samples from?",
          "I saw the officer write “{hit}” on the bag with the grit in it.",
          "Read the technician’s survey",
          "Forensic survey",
          "The bike on the {hit} had grit in its hubs and cut cables. The bike on the {safe} passed the ride check.",
        ],
        conclusion: [
          "The permit places the bicycle on the affected rack.",
          "The claimed damage was on the opposite rack. This bicycle passed the ride check.",
        ],
      },
    },
  ],
  [
    // Travel
    {
      primary: [
        "A night at the clinic",
        "I slipped on the harbour steps. The clinic sent me on to hospital by ambulance and charged my card for the ride. That’s the bit I’m claiming for.",
        "How did you get to the clinic?",
        "The ferry crew took me in their little electric cart.",
      ],
      alternate: [
        "The unscheduled landing",
        "I became ill during my flight. We landed early and an ambulance took me from the plane to hospital. I paid the ambulance bill.",
        "Where did the airline deliver your luggage?",
        "My bag caught up with me at the hotel the next day.",
      ],
      trail: {
        note: "Two patients paid for ambulances from the clinic. The travel assistance company later covered one fare and the clinic refunded that patient.",
        field: "Ambulance route",
        entries: [
          ["{safe}", "Fare refunded to patient", "refund"],
          ["{hit}", "Charge remains on card", "card"],
        ],
        marks: ["coastal", "inland"],
        link: [
          "Which route did your ambulance take?",
          "I kept the driver’s route card. It says {mine}.",
          "Find the signed transport order",
          "Ambulance dispatch",
          "The customer signed for the {mine} route.",
        ],
        trace: [
          "Which ambulance fare did the clinic refund?",
          "I’ve got the email from the clinic here. It says they refunded the passenger on the {safe} route.",
          "Check the clinic’s refund records",
          "Clinic cashier",
          "The assistance company paid for the {safe} trip, so the clinic refunded that passenger. The {hit} fare is still on the passenger’s card.",
        ],
        conclusion: [
          "The ambulance fare is still on the customer’s card.",
          "The clinic refunded this ambulance fare to the customer.",
        ],
      },
    },
    {
      primary: [
        "The cancelled connection",
        "By the time we got to the transfer desk, they’d cancelled our next flight. I got the airport taxes back, but I’m still waiting for the fare.",
        "Who handled the cancellation?",
        "An agent at the transfer desk. She circled the connection in pencil.",
      ],
      alternate: [
        "The unused booking",
        "We had to cancel our trip before departure. The hotel still charged us for every night.",
        "Was the deposit separate?",
        "It was taken when I booked, months before the rest.",
      ],
      trail: {
        note: "Two flights were cancelled. Both bookings got their airport taxes back. Only one also got the fare back.",
        field: "Booked departure",
        entries: [
          ["{hit}", "Airport tax refunded only", "ticket"],
          ["{safe}", "Fare and tax refunded", "refund"],
        ],
        marks: ["morning departure", "night departure"],
        link: [
          "Which departure did you book?",
          "The {mine}. I’ve still got the booking email with the flight time on it.",
          "Read the booking history",
          "Travel agent",
          "The customer booked the {mine} and never switched flights.",
        ],
        trace: [
          "Which departure got a full refund?",
          "I saved the airline’s message. It confirms they paid back the full fare for the {safe}.",
          "Read the airline’s refund ledger",
          "Settlements",
          "Full fare and taxes were returned for the {safe}. The {hit} received only the tax refund.",
        ],
        conclusion: [
          "The airline refunded the taxes but kept the customer’s fare.",
          "The passenger has already received the fare as well as the taxes.",
        ],
      },
    },
    {
      primary: [
        "The missing flight case",
        "I checked in two bags. I waited until the belt stopped, but my camera case never came round. I still haven’t got it back.",
        "Who packed the camera case?",
        "I did. The foam is cut to fit each lens.",
      ],
      alternate: [
        "The luggage coach",
        "I put my instrument case in the luggage hold. We changed coaches halfway there and I couldn’t find it when we arrived.",
        "Who transferred the bags?",
        "The drivers did. We waited inside the service station.",
      ],
      trail: {
        note: "Neither bag arrived on the flight. The airline weighed both at check-in. A courier returned one bag and the airline declared the other lost. The delivery slip gives only the weight.",
        field: "Camera case at check-in",
        entries: [
          ["{safe}", "Signed for on delivery", "bag"],
          ["{hit}", "No delivery scan", "ticket"],
        ],
        marks: ["14 kg", "21 kg"],
        link: [
          "How heavy was the camera case?",
          "The scale read {mine}. I remember because the attendant had me photograph it.",
          "Read the check-in scale",
          "Baggage desk",
          "The camera case weighed {mine} at check-in.",
        ],
        trace: [
          "Which weight is on the courier’s delivery slip?",
          "It says the courier returned one case weighing {safe}.",
          "Trace the baggage tags",
          "Courier manifest",
          "A signature and photograph confirm delivery of the {safe} case. There is no onward scan for the {hit} case.",
        ],
        conclusion: [
          "The returned bag was a different piece of luggage.",
          "The courier returned the insured camera case.",
        ],
      },
    },
  ],
  [
    // Caravan
    {
      primary: [
        "The midnight move",
        "We moved pitches just before the storm hit. Around midnight we heard a crash. A branch had come straight through our caravan roof.",
        "Where did you sleep?",
        "The warden opened the laundry room and brought in camp beds.",
      ],
      alternate: [
        "A gust at the crossing",
        "We were waiting for the ferry when the wind folded our caravan’s awning over the roof. It took four people to secure it.",
        "Was the ferry running?",
        "They stopped sailings just after we got there.",
      ],
      trail: {
        note: "Only two caravans stayed that night. The riverside pitches were under the {first} trees and the hillside pitches under the {second}. Before the storm the warden had the two caravans swap rows.",
        field: "Original pitch before swap",
        entries: [
          ["{hit}", "Roof struck by branch", "tree"],
          ["{safe}", "Photographed intact", "camera"],
        ],
        marks: ["ash", "beech"],
        labels: ["hillside", "riverside"],
        link: [
          "Where were you originally booked?",
          "We’d booked one of the {mine} pitches. The warden made us hand in our old tokens when we moved.",
          "Trace the original token",
          "Meter register",
          "Before the move the customer had a {mine} pitch. All tokens were exchanged.",
        ],
        trace: [
          "Where did the branch fall?",
          "The crew’s report says the branch fell on a roof in the {hit} row.",
          "Inspect the clearance photographs",
          "Grounds crew",
          "Roof damage under the fallen limb on the {hit} row. Vehicles in the {safe} row photographed intact after the storm.",
        ],
        conclusion: [
          "The new pitch lay under the fallen limb.",
          "The photos show the insured caravan undamaged after the storm. The branch hit a caravan on another pitch.",
        ],
      },
    },
    {
      primary: [
        "The narrow tunnel",
        "The light turned green and I pulled into the tunnel. Then I heard this awful scraping sound overhead. The roof of my caravan had caught on the arch.",
        "Did the warning bell sound?",
        "I heard a bell, but only after I stopped.",
      ],
      alternate: [
        "Reversing on the quay",
        "The marshal waved me back and the rear corner of my caravan caught a bollard. The whole side buckled.",
        "Were there painted lines?",
        "Yes, but most of the paint had worn away.",
      ],
      trail: {
        note: "The barrier scanner and camera both trigger as the roof passes under the arch. The camera clock runs ten minutes ahead of the scanner. Two vehicles crossed ten minutes apart.",
        field: "Barrier time",
        entries: [["{camera}", "Roof struck arch · camera time", "clock"]],
        marks: ["14:10", "14:20"],
        link: [
          "What time is on your barrier receipt?",
          "The barrier receipt in my wallet says {mine}.",
          "Read the entry ticket",
          "Barrier reader",
          "Plate scanned at {mine} on the barrier clock.",
        ],
        trace: [
          "What time appears on the impact photo?",
          "I’ve got the photo in front of me. It says {camera} in the corner.",
          "Inspect the tunnel footage",
          "Tunnel camera",
          "Camera clock at impact — {camera}. The other crossing shows clear space above the roof.",
        ],
        conclusion: [
          "After correcting the camera by ten minutes the crossing and impact coincide.",
          "After the clock correction the impact belongs to the other crossing.",
        ],
      },
    },
    {
      primary: [
        "The broken seal",
        "When we got back from our walk, the caravan was gone. I could see fresh tyre tracks across the grass.",
        "Where were the keys?",
        "On a cord inside my jacket.",
      ],
      alternate: [
        "Winter storage",
        "I went to collect my caravan from storage. The staff handed me the keys, but my bay was empty.",
        "When did you last visit?",
        "Last month, to take the cushions home.",
      ],
      trail: {
        note: "The park sealed the padlocks on two caravans in different colours. A thief towed one through the exit, breaking its seal. The other stayed on its pitch. The patrol recovered the broken seal.",
        field: "Seal at check-in",
        entries: [
          ["{hit}", "Seal broken at exit", "key"],
          ["{safe}", "Seal intact next morning", "camera"],
        ],
        marks: ["purple", "orange"],
        link: [
          "What colour was the seal on your padlock?",
          "The seal was {mine} with a little crown. It’s in the arrival picture.",
          "Scan the arrival photograph",
          "Site reception",
          "The seal on the insured caravan was {mine} at check-in.",
        ],
        trace: [
          "Which seal did the patrol recover?",
          "The patrol showed me the bag they’d put the broken seal in. Someone had written “{hit}” on it.",
          "Read the gate report",
          "Night patrol",
          "The {hit} seal broke as the caravan left the park. The caravan with the {safe} seal was still there in the morning.",
        ],
        conclusion: [
          "The broken seal belongs to the missing insured caravan.",
          "The patrol found the insured caravan still in the park with its seal intact.",
        ],
      },
    },
  ],
  [
    // Buildings
    {
      primary: [
        "The stain upstairs",
        "We’d only just had the plumber round yesterday. This morning the ceiling came down over the stairs. I’m claiming for what it cost to fix the burst joint on the pipe to my flat.",
        "What did the plumber come to fix yesterday?",
        "A noisy tap. It rattled whenever we used the washing machine.",
      ],
      alternate: [
        "Water behind the tiles",
        "When the builder removed the first tile, water poured into the hall. I’m claiming for the repairs to the shower wall.",
        "Could you hear a leak?",
        "There was a hiss. I put it down to the extractor fan.",
      ],
      trail: {
        note: "The two flats used to share a water supply. Each now has its own pipe. The latest survey connects the upper flat to {first} and the lower flat to {second}.",
        field: "Insured flat",
        entries: [
          ["{safe}", "Pressure held", "water"],
          ["{hit}", "Pipe burst above stairs", "tools"],
        ],
        marks: ["feed A", "feed B"],
        labels: ["upper", "lower"],
        link: [
          "Which flat do you occupy?",
          "The {mine} one. My neighbour takes our water readings.",
          "Check the insured flat",
          "Water company",
          "The insured address is the {mine} flat.",
        ],
        trace: [
          "Which water supply pipe burst?",
          "The plumber showed me the burst joint. The tag on the pipe said {hit}.",
          "Request the pressure test",
          "Emergency plumber",
          "Pressure held on {safe}. A supply joint on {hit} ruptured above the stairs.",
        ],
        conclusion: [
          "The burst joint was on the pipe serving the insured flat.",
          "The insured supply held pressure. The invoice is for a rupture at the other address.",
        ],
      },
    },
    {
      primary: [
        "The chimney pot",
        "I heard tiles smashing on the pavement and ran outside. The wind had taken the top off our chimney and left a hole in the roof.",
        "Who closed the pavement?",
        "A delivery driver blocked the path until the street crew arrived.",
      ],
      alternate: [
        "The lifted roof",
        "I watched the wind peel the covering off our roof in one piece. We had to get the roof covered that night.",
        "Did anyone get inside the roof space?",
        "The roofer took a torch up as soon as the wind eased.",
      ],
      trail: {
        note: "A single scaffold covered two rooflines. The surveyor labelled the roofs by compass direction because the house numbers were hidden.",
        field: "Insured roof",
        entries: [
          ["{safe}", "Chimney intact", "home"],
          ["{hit}", "Hole in roof · tiles scattered", "impact"],
        ],
        marks: ["east", "west"],
        link: [
          "Which side of the building is yours?",
          "We live in the {mine} half. Our neighbour owns the other side.",
          "Inspect the pre-storm survey",
          "Building survey",
          "The insured property occupies the {mine} half of the building.",
        ],
        trace: [
          "Which half of the roof had a hole where the chimney broke away?",
          "The surveyor showed me the opening on a photo. It was on the {hit} half of the roof.",
          "Compare the aerial survey",
          "Roof survey",
          "The {safe} roof has an intact chimney. The {hit} roof shows a new opening and scattered tiles.",
        ],
        conclusion: [
          "The opening is on the insured roof.",
          "The intact roof is the one described in the policy survey.",
        ],
      },
    },
    {
      primary: [
        "Smoke in the stairwell",
        "I could smell smoke in the stairwell. The fire was behind the fuse box, so the firefighters cut through the wall to get at it. Now I’ve got to pay to have that wall rebuilt.",
        "How did you get out?",
        "A neighbour held the back door and kept calling my name.",
      ],
      alternate: [
        "The bakery wall",
        "A fire next door spread into the dividing wall. We had to replace the scorched insulation.",
        "What did you smell first?",
        "Something sweet, then the sharp smell of burnt plastic.",
      ],
      trail: {
        note: "Two addresses share a fire report. One was evacuated as a precaution.",
        field: "Insured side of building",
        entries: [
          ["{hit}", "Wall opened to reach fire", "flame"],
          ["{safe}", "No structural work", "home"],
        ],
        marks: ["courtyard", "street"],
        link: [
          "Where is your main entrance?",
          "My door opens onto the {mine}. You can see it on the plans.",
          "Check the property plan",
          "Land register",
          "The insured premises occupy the {mine} side only.",
        ],
        trace: [
          "Which side did firefighters cut into?",
          "I saw them mark the {hit} side on the board by the fire engine. That’s where they cut through.",
          "Read the fire service plan",
          "Fire service",
          "No structural work on the {safe} side. The crew opened the {hit} wall to expose the burning box.",
        ],
        conclusion: [
          "The damaged wall is part of the insured premises.",
          "Only the neighbouring premises required work. The insured address was evacuated without damage.",
        ],
      },
    },
  ],
  [
    // Contents
    {
      primary: [
        "The silent alarm",
        "I went to switch on my amplifier and found the stand empty. I checked the lock and couldn’t see a mark on it.",
        "Were the cables taken too?",
        "They left a tangle of leads and an empty stand.",
      ],
      alternate: [
        "Through the skylight",
        "I came home to an open skylight and an empty jewellery box. My necklace was the only thing missing.",
        "Was there a way to reach the skylight?",
        "Yes. The window cleaner keeps a ladder behind the shed.",
      ],
      trail: {
        note: "The alarm company recorded entry with a key. Of two similar amplifiers, one was at the repair shop during the burglary. Only one is insured, identified by its wood finish.",
        field: "Insured amplifier finish",
        entries: [
          ["{safe}", "At repair shop overnight", "tools"],
          ["{hit}", "Traced to burglary", "home"],
        ],
        marks: ["walnut", "oak"],
        link: [
          "What kind of wood was the insured amplifier’s cabinet made of?",
          "It was {mine}. I remember because I bought a stand to match.",
          "Retrieve the insured inventory",
          "Equipment schedule",
          "The only insured amplifier has a {mine} cabinet.",
        ],
        trace: [
          "Which amplifier was at the repair shop?",
          "The workshop said the amplifier with the {safe} cabinet was still there overnight.",
          "Match the service tags",
          "Repair shop",
          "The amplifier with the {safe} cabinet stayed at the repair shop overnight. Police identified the stolen amplifier by its {hit} cabinet.",
        ],
        conclusion: [
          "The amplifier stolen from the house was the one listed on the policy.",
          "The insured amplifier was at the workshop during the burglary.",
        ],
      },
    },
    {
      primary: [
        "The drying room",
        "I’d already packed up all my photo prints when the pipe burst. The movers rushed both stacks of boxes downstairs. I’m claiming for the prints that got soaked.",
        "Did the movers open the boxes?",
        "Only enough to tuck a strip of blotting paper inside.",
      ],
      alternate: [
        "The aquarium seam",
        "The tank split down one corner. My speakers and the record collection were standing in water.",
        "Did the stand give way?",
        "No. The glass separated along the seam.",
      ],
      trail: {
        note: "The movers reused the box numbers. The studio boxes were sealed with {first} tape. The gallery boxes had {second} tape.",
        field: "Prints packed at",
        entries: [
          ["{hit}", "Boxes soaked", "water"],
          ["{safe}", "Boxes returned dry", "box"],
        ],
        marks: ["striped", "plain"],
        labels: ["studio", "gallery"],
        link: [
          "Where were the prints packed?",
          "At the {mine}. I packed them myself and wrapped every corner twice.",
          "Check the packing photos",
          "Movers",
          "The print collection is visible in the boxes packed at the {mine}.",
        ],
        trace: [
          "Which boxes did the restorer find wet?",
          "The restorer showed me the boxes with {hit} tape. They were soaked right through.",
          "Read the moisture readings",
          "Conservation lab",
          "The boxes with {hit} tape were saturated. The boxes with {safe} tape were dry.",
        ],
        conclusion: [
          "The prints were in the saturated load.",
          "The claimed prints were returned dry. The water reached other boxes.",
        ],
      },
    },
    {
      primary: [
        "The smoke line",
        "I put out a small fire in the kitchen. Even after cleaning, my workroom fabrics still smelled so strongly of smoke that I couldn’t use them.",
        "Did the flames reach the workroom?",
        "No. Even the paper patterns on the door looked untouched.",
      ],
      alternate: [
        "A melted cabinet",
        "When I looked inside the cabinet after the fire, I found the foam lining melted onto my camera lenses.",
        "Who opened the cabinet?",
        "The crew forced it open to check for embers.",
      ],
      trail: {
        note: "The cleaner tested two batches, one linen and one wool, and discarded only the smoke-damaged batch. The policy covers one of the two fabrics.",
        field: "Insured fabric",
        entries: [
          ["{safe}", "Sample clear", "box"],
          ["{hit}", "Permanent smoke stains", "flame"],
        ],
        marks: ["linen", "wool"],
        link: [
          "Which fabric was insured?",
          "The rolls on my policy were {mine}. The supplier attached a little fibre sample.",
          "Identify the insured rolls",
          "Supplier’s invoice",
          "The insurance policy and the supplier’s invoice both list {mine} only.",
        ],
        trace: [
          "Which rolls did the cleaner have to throw away?",
          "The cleaner gave me a list of everything they threw out. It’s all {hit}.",
          "Read the residue analysis",
          "Cleaning lab",
          "The {safe} sample was clear. All rolls from the {hit} batch showed permanent smoke staining.",
        ],
        conclusion: [
          "The insured material failed the residue test.",
          "The insured rolls tested clear. The disposal charge concerns other stock.",
        ],
      },
    },
  ],
  [
    // Liability
    {
      primary: [
        "The neighbour’s glass",
        "I lost my grip on a cabinet and it fell against my neighbour’s glass door. A crack ran all the way across the pane. My neighbour’s just sent me the bill.",
        "Was anyone cut?",
        "No, we roped off the path before sweeping up.",
      ],
      alternate: [
        "A runaway trolley",
        "My trolley rolled down the slope into a parked car. The owner sent me the repair bill for the dent.",
        "Where was the nearest trolley bay?",
        "On the far side of the ramp. I could see it from the car.",
      ],
      trail: {
        note: "A single contractor replaced one door and inspected another. The estimates share a job number.",
        field: "Glass at claimed address",
        entries: [
          ["{hit}", "Glass replaced after impact", "tools"],
          ["{safe}", "Panel intact", "home"],
        ],
        marks: ["frosted", "clear"],
        link: [
          "What kind of glass was in your neighbour’s door?",
          "It was {mine} glass. We measured the door together.",
          "Look up the neighbour’s door",
          "Property inventory",
          "The door at the address on the claim has {mine} glass.",
        ],
        trace: [
          "Which pane did the glazier take away?",
          "I kept the slip the glazier left behind. It says they took away a {hit} pane.",
          "Compare the glazier’s site visits",
          "Glazier",
          "The {safe} panel had no cracks. The {hit} panel was replaced after a cabinet strike.",
        ],
        conclusion: [
          "The replacement was at the neighbour’s address. The other estimate was for inspection.",
          "The neighbour’s door was intact. The replacement invoice was for the other door.",
        ],
      },
    },
    {
      primary: [
        "A loose cable",
        "I’d run an extension lead across the hall for the speaker. One of our guests tripped over it and broke a wrist. The hall sent me a copy of the report.",
        "Could you have plugged the speaker in closer?",
        "No, the nearest socket was behind the stage and the speaker lead wouldn’t reach.",
      ],
      alternate: [
        "The garden step",
        "My visitor fell when a loose paving stone tipped up. I’ve been asked to pay for physiotherapy.",
        "Who put the stone back?",
        "My neighbour wedged it with a piece of wood.",
      ],
      trail: {
        note: "Two organisers hired the hall that day. Both received the same safety sheet. One session had a wrist injury and the other only a precautionary inspection.",
        field: "Hall hire",
        entries: [
          ["{hit}", "Broken wrist treated", "aid"],
          ["{safe}", "Cables secured · no injuries", "camera"],
        ],
        marks: ["rehearsal", "reception"],
        link: [
          "Which session were you running?",
          "I rented the hall for the {mine}. The deposit went back to my card.",
          "Verify the hire agreement",
          "Hall manager",
          "The customer hired the hall for the {mine} only.",
        ],
        trace: [
          "Which session was the injured guest at?",
          "I checked the first aid report. They treated the broken wrist during the {hit}.",
          "Read the duty officer’s notes",
          "Event medic",
          "The wrist injury was treated during the {hit}. Cables were secured throughout the {safe}, with no injuries recorded.",
        ],
        conclusion: [
          "The guest fell during the insured organiser’s booking.",
          "The fall happened at an event run by another organiser.",
        ],
      },
    },
    {
      primary: [
        "The torn canopy",
        "I had my dog on the lead at the market. He got loose, ran under a stall and pulled the canopy down.",
        "Did the lead snap?",
        "The clip opened. I still have the lead in my bag.",
      ],
      alternate: [
        "The koi pond",
        "The dog I was looking after tore my neighbour’s pond liner when it jumped through the cover.",
        "Was the gate closed?",
        "It swung back in the wind while I was carrying shopping.",
      ],
      trail: {
        note: "The trader saw two dogs, one with a red collar and one with a blue collar. Only the dog that pulled the canopy down lost its tag. After noon, red collars got {first} tags and blue collars got {second} tags. Both dogs arrived after lunch.",
        field: "Collar at 13:15 check-in",
        entries: [
          ["{safe}", "Dog still tethered", "key"],
          ["{hit}", "Tag caught in canopy", "camera"],
        ],
        marks: ["round", "square"],
        labels: ["red", "blue"],
        link: [
          "What colour was the dog’s collar?",
          "A {mine} collar. We arrived just after lunch.",
          "Read the entry register",
          "Gate steward",
          "The dog in the customer’s care checked in at 13:15 with a {mine} collar.",
        ],
        trace: [
          "What did the trader find in the canvas?",
          "He showed me a {hit} tag caught in the stitching. He had to pick it out by hand.",
          "Review the stall footage",
          "Market office",
          "The dog with the {safe} tag was still tethered. The {hit} tag caught on the canopy as it fell.",
        ],
        conclusion: [
          "The dog in the customer’s care pulled down the canopy.",
          "The dog in the customer’s care was tethered when the other dog caused the damage.",
        ],
      },
    },
  ],
];

// The incident in an alternate opening really occurred. The disputed point
// is the remaining bill, its date, or the right to collect it.
export const paperwork: Trail[] = [
  {
    note: "The bank statement lists two compensation payments for different claims. The bank reversed one. Check whether this loss is still unpaid.",
    field: "Payment for this loss",
    entries: [
      ["{safe}", "Payment cleared in full", "card"],
      ["{hit}", "Returned to sender", "refund"],
    ],
    marks: ["{ref}", "{ref2}"],
    link: [
      "Which transfer covered this loss?",
      "I’ve got the payment notice here. The reference for this claim is {mine}.",
      "Find the payment reference",
      "Settlement advice",
      "The payment for this loss is marked {mine}.",
    ],
    trace: [
      "Which payment did the bank send back?",
      "The bank said they’d sent payment {hit} back. It took a day for my balance to change.",
      "Check which payment went through",
      "Bank reconciliation",
      "Reference {safe} cleared in full. Reference {hit} was returned to the sender.",
    ],
    conclusion: [
      "The advance for this loss was reversed. The customer is still out of pocket.",
      "This loss was paid in full. The reversal belongs to a different transfer.",
    ],
  },
  {
    note: "The customer received full payment for the costs on the first form. A review uncovered extra expenses. Only the form signed after the review lists those unpaid expenses.",
    field: "Submitted cost form · signed",
    entries: [
      ["{mid}", "Claim review", "clock"],
      ["Before review", "Original costs paid", "card"],
      ["After review", "Extra costs outstanding", "tools"],
    ],
    timing: "inspection",
    marks: ["{later}", "{earlier}"],
    link: [
      "Which cost form did you send us?",
      "I’ve just opened the copy I sent you. There’s my signature at the bottom, next to the time, {mine}.",
      "Retrieve the signed attachment",
      "Upload history",
      "The customer claimed the full amount on the form signed at {mine}.",
    ],
    trace: [
      "When did the assessor review the claim?",
      "I got an email when the assessor finished the review. The time on it is {mid}. They’d already paid the first bill by then.",
      "Read the assessor’s diary",
      "Assessment office",
      "Claim reviewed at {mid}. The first form lists costs already paid. The later form lists only the extra expenses.",
    ],
    conclusion: [
      "The customer submitted the extra costs identified in the review. Those costs are still unpaid.",
      "The customer sent in the first form again. Those expenses were already paid in full.",
    ],
  },
  {
    note: "Two clients swapped their morning and evening appointments at the compensation office. One left with full payment and the other with a quote.",
    field: "Original appointment",
    entries: [
      ["{hit}", "Final slot · paid in full", "card"],
      ["{safe}", "Final slot · quote only", "ticket"],
    ],
    marks: ["{morning}", "{evening}"],
    link: [
      "What time was your appointment before the swap?",
      "I’d booked the {mine}. We arranged the swap over the phone the day before.",
      "Check the original reservation",
      "Reservation register",
      "Original slot for this account — {mine}. A signed exchange moved both clients to each other’s slot.",
    ],
    trace: [
      "Which appointment included a payout?",
      "The office sent me the list with the names covered. It says the {hit} appointment was paid in full. Those are the times after the swap.",
      "Check the appointments after the swap",
      "Compensation office",
      "After the swap, the {hit} client was paid in full. The {safe} client received only a quote.",
    ],
    conclusion: [
      "After the swap, the customer received only a quote.",
      "After the swap, the customer attended the appointment where full compensation was collected.",
    ],
  },
  {
    note: "Two customers handed in one invoice each. The scanner put last year’s date on both files. One customer resubmitted a bill paid last year. The other brought a new, unpaid bill. The clerk kept the bundles separate.",
    field: "String on submitted bundle",
    entries: [
      ["{safe}", "Last year’s paid invoice", "card"],
      ["{hit}", "Current unpaid invoice", "ticket"],
    ],
    marks: ["{red}", "{blue}"],
    link: [
      "How did the clerk mark the bundle with your invoice?",
      "She tied {mine} string around my papers before she scanned them.",
      "Trace the scan to its envelope",
      "Archive counter",
      "The submitted invoice came from the bundle with {mine} string.",
    ],
    trace: [
      "Which bundle held last year’s bill?",
      "The clerk told me the bundle with {safe} string was last year’s bill. That one had already been paid.",
      "Retrieve the scan log",
      "Document archive",
      "The {hit} bundle holds today’s unpaid invoice with a faulty timestamp. The {safe} bundle contains last year’s settled bill.",
    ],
    conclusion: [
      "The timestamp is wrong, but the submitted bill is current.",
      "The customer is collecting again on last year’s invoice. The current bill belongs to someone else.",
    ],
  },
  {
    note: "Another insurer sent a cheque for the full amount. The bank stamped it on the last day, using local bank time. The insurer only paid cheques stamped before noon by the insurer’s clock.",
    field: "Bank stamp on expiry date",
    entries: [
      ["Bank clock", "Runs {offset} the insurer’s clock", "clock"],
      ["Before cutoff", "Cheque cleared", "card"],
      ["After cutoff", "Cheque returned", "refund"],
    ],
    timing: "cheque",
    marks: ["{later}", "{earlier}"],
    link: [
      "What time did the bank stamp the cheque?",
      "I kept a copy because it was the last day. The bank stamp says {mine}.",
      "Check the teller’s stamp",
      "Bank counter",
      "The full settlement cheque was presented at {mine} on its expiry date.",
    ],
    trace: [
      "How far apart were the bank’s clock and the insurer’s?",
      "I asked the teller about that. She said the bank’s clock was {offset} the insurer’s.",
      "Reconcile the time zones",
      "Clearing house",
      "The bank’s clock was {offset} the insurer’s clock. Cheques stamped before noon on the insurer’s clock cleared. The rest were returned unpaid.",
    ],
    conclusion: [
      "By the insurer’s clock, the bank stamped the cheque after noon. The customer received nothing.",
      "By the insurer’s clock, the bank stamped the cheque before noon. The customer received full payment.",
    ],
  },
  {
    note: "An agent filed two claims at different service windows. One customer signed for full payment. The other received only an estimate. Which window handled this claim?",
    field: "Customer’s queue ticket",
    entries: [
      ["{safe}", "Cash payment signed for", "card"],
      ["{hit}", "Estimate only", "ticket"],
    ],
    marks: ["window 4", "window 9"],
    link: [
      "Which window did your agent take your claim to?",
      "My agent gave me the queue ticket for {mine}. I’ve still got it in my wallet.",
      "Check the queue ticket",
      "Agency log",
      "The customer’s ticket was called at {mine}.",
    ],
    trace: [
      "Which window paid out?",
      "My agent sent me a copy with the name covered. The cashier stamped the signed payout slip “{safe}”.",
      "Check the cashier’s payment records",
      "Cashier",
      "The customer at {safe} signed for the full payment in cash. The customer at {hit} received only an estimate.",
    ],
    conclusion: [
      "The other customer received the cash payment.",
      "The customer signed for the full cash settlement before filing again.",
    ],
  },
];
