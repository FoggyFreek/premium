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
type Opening = [
  title: string,
  statement: string,
  question: string,
  reply: string,
];
type Incident = { primary: Opening; alternate: Opening; trail: Trail };

// Indexed by the product and peril IDs in risks.json.
export const incidents: Incident[][] = [
  [
    // Car
    {
      primary: [
        "Paint on the guardrail",
        "A car ahead of me spun across two lanes. I hit the rail trying to get past. The road crew waved me on to a lay-by.",
        "What happened to the other driver?",
        "We swapped numbers on the back of a fuel receipt.",
      ],
      alternate: [
        "The loose load",
        "A stack of crates came off a lorry. The driver stopped to help me pull the wood out of the grille.",
        "Did you get the haulier’s name?",
        "Only a trading name. The cab and trailer had different logos.",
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
          "What did the marshal give you?",
          "A {mine} windscreen pass. I left it under the wiper.",
          "Match the plate to the passes",
          "Patrol register",
          "The insured plate was issued a {mine} pass.",
        ],
        trace: [
          "Who photographed the rail?",
          "A patrol officer. The close-up shows a corner of a {hit} pass.",
          "Compare the patrol photographs",
          "Traffic unit",
          "The car with the {safe} pass was diverted without contact. Paint came off the car carrying the {hit} pass.",
        ],
        conclusion: [
          "The paint transfer belongs to the insured car.",
          "The insured vehicle passed the scene undamaged. The repair photos show the other car.",
        ],
      },
    },
    {
      primary: [
        "A crack under the seal",
        "A stone struck the glass on the bypass. The fitter found cracks under the trim and quoted for the whole glazed roof.",
        "Could you hear it from inside?",
        "Yes. I thought I’d lost a wheel trim until I saw the glass dust.",
      ],
      alternate: [
        "Falling tiles",
        "They were taking scaffolding down outside the library. Something came through the roof glass and scattered shards across the seats.",
        "Who cleared the seats?",
        "The site foreman lent me a vacuum. I kept one piece in an envelope.",
      ],
      trail: {
        note: "A single workshop invoice includes a windscreen inspection and a complete glass replacement.",
        field: "Key assigned to",
        entries: [
          ["{hit}", "Roof glass replaced", "tools"],
          ["{safe}", "Inspected · no work needed", "car"],
        ],
        marks: ["bay 3", "bay 8"],
        link: [
          "Where did the fitter put your keys?",
          "On the hook for {mine}. It’s on the handover stub.",
          "Read the key tags",
          "Key cabinet",
          "The customer’s key was checked out to {mine}.",
        ],
        trace: [
          "Which bay needed the lifting rig?",
          "They wheeled it over to {hit}. The technician took pictures.",
          "Check the fitter’s time sheet",
          "Glass workshop",
          "{hit} used a new roof unit. The glass in {safe} passed inspection without work.",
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
        "I left my car on the ferry’s lower deck and gave the crew my keys. When we docked, my car was gone.",
        "Did the alarm go off?",
        "I heard several alarms when we cast off. They all sounded alike.",
      ],
      alternate: [
        "The last train home",
        "I left my car in the station garage. The barrier record says I drove out an hour before my train got in.",
        "Did you keep the parking ticket?",
        "It’s still inside the clear sleeve on my train pass.",
      ],
      trail: {
        note: "The deck map puts stair 1 on the {first} side. A handwritten correction moves stair 2 beside it. Only stair 3 is on the {second} side.",
        field: "Boarding position",
        entries: [
          ["{safe}", "Collected by owner", "car"],
          ["{hit}", "Forged release used", "key"],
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
          "Which side did the crew search?",
          "They called for the owner of the last car by the {hit} stairs.",
          "Read the unloading report",
          "Deck officer",
          "The car by the {safe} stairs was collected by its owner. The one by the {hit} stairs left on a forged release.",
        ],
        conclusion: [
          "The forged release was used to take the insured vehicle.",
          "The owner collected the insured vehicle. Another vehicle left on the forged release.",
        ],
      },
    },
  ],
  [
    // Motorbike
    {
      primary: [
        "A bend in the road",
        "I came off on loose gravel. The rider behind me stopped and helped load the bike onto a trailer.",
        "When did you notice the gravel?",
        "Only when I saw it stuck to my gloves.",
      ],
      alternate: [
        "The low barrier",
        "The barrier fell as I was riding through. The front wheel folded under me.",
        "Was anyone at the booth?",
        "The attendant came running out with a blanket.",
      ],
      trail: {
        note: "Two motorcyclists stopped at the bend. The recovery driver took one damaged motorcycle. The helmet cameras recorded both riders.",
        field: "Paired helmet",
        entries: [
          ["{hit}", "Rider fell on gravel", "impact"],
          ["{safe}", "Rider stopped upright", "camera"],
        ],
        marks: ["white helmet", "black helmet"],
        link: [
          "Which helmet did you wear?",
          "I was wearing the {mine}. There’s a photo on my licence sleeve.",
          "Compare the helmet camera pairing",
          "Dealer pairing sheet",
          "The insured vehicle’s intercom was paired to the {mine}.",
        ],
        trace: [
          "Whose camera caught the slide?",
          "The recording that ends on the ground is tagged {hit}.",
          "Watch the last minute of both rides",
          "Ride recorder",
          "The {safe} stopped upright behind the rider in the {hit}. Only the leading machine struck the road.",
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
        "I chained my motorcycle beside the flower stalls. When the shutters came down there was just a snapped chain on the ground.",
        "Where’s the second key?",
        "In a kitchen drawer with keys to two flats I haven’t lived in for years.",
      ],
      alternate: [
        "An empty garage",
        "The door to our shared garage was unlocked. My motorcycle was gone.",
        "Who else has a key?",
        "The upstairs tenant and the building manager each have one.",
      ],
      trail: {
        note: "Flower stall 12 faces the {first} shutter. Stall 21 is opposite the {second} shutter. Customers park against the shutter facing their stall.",
        field: "Parking slip issued by",
        entries: [
          ["{hit}", "Motorcycle taken in a van", "van"],
          ["{safe}", "Owner rode away", "key"],
        ],
        marks: ["green", "cream"],
        labels: ["stall 12", "stall 21"],
        link: [
          "Which stall issued your parking slip?",
          "The florist at {mine}. I’ve still got the stamp.",
          "Check the stall lease",
          "Market office",
          "The stamp on the customer’s parking slip belongs to {mine}.",
        ],
        trace: [
          "Where exactly was the chain?",
          "The porter bagged it beside the {hit} shutter.",
          "Look up the loading-bay video",
          "Market security",
          "A van collected the chained machine at the {hit} shutter. The machine at the {safe} shutter stayed there until its owner rode away.",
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
        "Someone dragged a key through every panel while I was inside the cinema. I couldn’t make out the lettering.",
        "When did you photograph the scratches?",
        "The next morning. I could only read the scratches in daylight.",
      ],
      alternate: [
        "The crushed tank",
        "After my night shift I found my motorcycle on its side. There was a boot print in a dent on the fuel tank.",
        "Did you see anyone leaving?",
        "Only a cleaning cart at the far end of the car park.",
      ],
      trail: {
        note: "The cinema uses the same parking voucher for consecutive shows. Only one show overlaps the vandalism.",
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
          "Who made the first report?",
          "An usher on the {hit} shift called the police while the film was running.",
          "Check the ushers’ reports",
          "Duty book",
          "The only scratched machine was recorded during the {hit}. The footage for the {safe} shows all vehicles leaving intact.",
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
        "I locked my bike at the station at 08:00. At 18:00 only the cut chain was left. I copied the frame number from an old service card onto my claim form.",
        "Did you keep the broken chain?",
        "I took a close-up and gave the chain to the attendant.",
      ],
      alternate: [
        "At the school gates",
        "I locked my bike to the rack before the school concert. By the time the children came out somebody had cut through the lock.",
        "Did you tell the school?",
        "The caretaker took a photo before he swept up the metal filings.",
      ],
      trail: {
        note: "The workshop replaced the frame after that service. Find out which frame was on the bike at the time of the theft.",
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
          "The attendant found the rack ticket on the cut chain. The frame number on it is {hit}.",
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
        "My front wheel caught in the rail and I went over the bars. The workshop says the frame has twisted.",
        "Did the tram stop?",
        "It was still at the terminus. A passenger ran over to help.",
      ],
      alternate: [
        "The river steps",
        "A rider swerved into me on the towpath. I fell down the steps and the bike landed on the stone edge.",
        "Who got it back up?",
        "Two people from a rowing club carried it between them.",
      ],
      trail: {
        note: "Two bikes were collected from the crossing. The mechanic reused the same customer name on both jobs.",
        field: "Collection label",
        entries: [
          ["{safe}", "Frame straight", "bike"],
          ["{hit}", "Frame bent by 18 mm", "tools"],
        ],
        marks: ["blue tape", "yellow tape"],
        link: [
          "How did the courier label yours?",
          "With {mine} around the left pedal. I watched her do it.",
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
        "Someone poured grit into my bike’s wheel hubs and cut the brake cables. The repairer says the whole drive needs replacing.",
        "Did you try to ride it?",
        "I turned the pedals once. It sounded like a pepper mill.",
      ],
      alternate: [
        "The bent rack",
        "The rail was still locked to the frame. Someone had twisted both wheels around it.",
        "How did you get it home?",
        "I borrowed a trolley from the supermarket.",
      ],
      trail: {
        note: "The maintenance crew cleaned two racks. Only one was taped off by police.",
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
          "The officer wrote {hit} on the sample bag.",
          "Read the technician’s survey",
          "Forensic survey",
          "Abrasive residue and cut cables were confined to the {hit}. All bikes on the {safe} passed the ride check.",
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
        "I fell on the harbour steps. The clinic charged my card for an ambulance to the hospital. I’m claiming the ambulance fare.",
        "How did you get to the clinic?",
        "The ferry crew took me in their little electric cart.",
      ],
      alternate: [
        "The unscheduled landing",
        "I became ill during my flight. We landed early and an ambulance took me from the plane to hospital.",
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
          "Which route was yours?",
          "I kept the driver’s route card. It says {mine}.",
          "Find the signed transport order",
          "Ambulance dispatch",
          "Patient signature on the {mine} route.",
        ],
        trace: [
          "Which ambulance route did the assistance company pay for?",
          "They emailed the driver on the {safe} run about a direct payment.",
          "Reconcile the clinic account",
          "Clinic cashier",
          "The {safe} fare was refunded to the passenger after direct settlement. The {hit} fare remains on the passenger’s card.",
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
        "Our onward flight was cancelled. I recovered the airport taxes but the airline kept the fare.",
        "Who handled the cancellation?",
        "An agent at the transfer desk. She circled the connection in pencil.",
      ],
      alternate: [
        "A week cut short",
        "We had to cancel our trip before departure. The hotel still charged us for every night.",
        "Was the deposit separate?",
        "It was taken when I booked, months before the rest.",
      ],
      trail: {
        note: "There is a fare credit and a tax credit on the day of cancellation. One is for a different booking.",
        field: "Booked departure",
        entries: [
          ["{hit}", "Airport tax refunded only", "ticket"],
          ["{safe}", "Fare and tax refunded", "refund"],
        ],
        marks: ["morning departure", "night departure"],
        link: [
          "Which service did you book?",
          "The {mine}. My confirmation still shows the original slot.",
          "Read the booking history",
          "Travel agent",
          "The customer held the {mine}, without a change of service.",
        ],
        trace: [
          "Which service qualified for a waiver?",
          "I saved the announcement. It covered the {safe}.",
          "Read the airline’s refund ledger",
          "Settlements",
          "Full fare and taxes were returned for the {safe}. The {hit} received only the tax refund.",
        ],
        conclusion: [
          "The fare remains unpaid after the tax adjustment.",
          "The passenger has already received the fare as well as the taxes.",
        ],
      },
    },
    {
      primary: [
        "The missing flight case",
        "I checked in two bags. My camera case never arrived at baggage claim. The airline says a courier returned one bag.",
        "Who packed it?",
        "I did. The foam is cut to fit each lens.",
      ],
      alternate: [
        "The luggage coach",
        "Our coach changed halfway through the trip. My instrument case never made it into the second luggage hold.",
        "Who transferred the bags?",
        "The drivers did. We waited inside the service station.",
      ],
      trail: {
        note: "The airline recorded both bag weights at check-in. The courier’s delivery receipt identifies the returned bag by weight alone.",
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
          "The equipment case weighed {mine} at acceptance.",
        ],
        trace: [
          "What does the collection slip show?",
          "It says the courier returned one case weighing {safe}.",
          "Trace the baggage tags",
          "Courier manifest",
          "A signature and photograph confirm delivery of the {safe} case. There is no onward scan for the {hit} case.",
        ],
        conclusion: [
          "The returned bag was a different piece of luggage.",
          "The courier returned the insured equipment. The missing bag contained other goods.",
        ],
      },
    },
  ],
  [
    // Caravan
    {
      primary: [
        "The midnight move",
        "The campsite warden moved our caravan before the storm. By midnight a branch had come through the roof.",
        "Where did you sleep?",
        "The warden opened the laundry room and brought in camp beds.",
      ],
      alternate: [
        "A gust at the crossing",
        "We were waiting for the ferry when the wind folded the awning over the roof. It took four people to secure it.",
        "Was the ferry running?",
        "They stopped sailings just after we got there.",
      ],
      trail: {
        note: "Before the storm the riverside pitches were under the {first} trees, the hillside pitches under the {second}. The warden then swapped the two groups.",
        field: "Original pitch before swap",
        entries: [
          ["{hit}", "Roof struck by branch", "tree"],
          ["{safe}", "Photographed intact", "camera"],
        ],
        marks: ["ash", "beech"],
        labels: ["hillside", "riverside"],
        link: [
          "Where were you originally booked?",
          "The {mine} pitches. The warden collected the old tokens when everyone moved.",
          "Trace the original token",
          "Meter register",
          "Before the move the customer had a {mine} pitch. All tokens were exchanged.",
        ],
        trace: [
          "Which trees did the crew clear?",
          "Their truck carried a board reading ‘{hit} row’.",
          "Inspect the clearance photographs",
          "Grounds crew",
          "Roof damage under the fallen limb on the {hit} row. Vehicles in the {safe} row photographed intact after the storm.",
        ],
        conclusion: [
          "The new pitch lay under the fallen limb.",
          "The unit was photographed intact after the storm. The submitted damage belongs to another pitch.",
        ],
      },
    },
    {
      primary: [
        "The narrow tunnel",
        "There was a scrape overhead. The roof caught on the arch just after the traffic light changed.",
        "Did the warning bell sound?",
        "I heard a bell, but only after I stopped.",
      ],
      alternate: [
        "Reversing on the quay",
        "The marshal waved me back and the rear corner caught a bollard. The whole side buckled.",
        "Were there painted lines?",
        "Yes, but most of the paint had worn away.",
      ],
      trail: {
        note: "The camera clock runs ten minutes ahead of the barrier clock. Two vehicles crossed ten minutes apart.",
        field: "Barrier time",
        entries: [["{camera}", "Roof struck arch · camera time", "clock"]],
        marks: ["14:10", "14:20"],
        link: [
          "When did you enter?",
          "The barrier receipt in my wallet says {mine}.",
          "Read the entry ticket",
          "Barrier reader",
          "Plate scanned at {mine} on the barrier clock.",
        ],
        trace: [
          "What time appears on the impact photo?",
          "The timestamp on the camera image reads {camera}.",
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
        "The numbered padlock",
        "We went for a walk and came back to a bare strip of grass. The padlock was still on the ground.",
        "Where were the keys?",
        "On a cord inside my jacket.",
      ],
      alternate: [
        "Winter storage",
        "I went to collect my caravan from storage and the staff brought out a set of keys for an empty bay.",
        "When did you last visit?",
        "Last month, to take the cushions home.",
      ],
      trail: {
        note: "The park records padlocks by colour. The exit log records only the broken seals.",
        field: "Seal at check-in",
        entries: [
          ["{hit}", "Seal broken at exit", "key"],
          ["{safe}", "Seal intact next morning", "camera"],
        ],
        marks: ["purple", "orange"],
        link: [
          "What was on the padlock?",
          "A {mine} seal with a little crown. It’s in the arrival picture.",
          "Scan the arrival photograph",
          "Site reception",
          "The registered unit is secured with a {mine} seal.",
        ],
        trace: [
          "Which seal did the patrol recover?",
          "Their property envelope says {hit}.",
          "Read the gate report",
          "Night patrol",
          "A vehicle left with the broken {hit} seal. The {safe} seal remained attached to its unit at the morning inspection.",
        ],
        conclusion: [
          "The broken seal identifies this unit.",
          "The insured unit was present and sealed when the patrol returned.",
        ],
      },
    },
  ],
  [
    // Buildings
    {
      primary: [
        "The stain upstairs",
        "A circle of damp appeared over the stairs. By lunchtime the ceiling was on the floor. A plumber had visited the day before.",
        "What was the earlier visit for?",
        "A noisy tap. It rattled whenever we used the washing machine.",
      ],
      alternate: [
        "Water behind the tiles",
        "The shower wall bowed out. When the builder removed the first tile, water poured into the hall.",
        "Could you hear a leak?",
        "There was a hiss. I put it down to the extractor fan.",
      ],
      trail: {
        note: "The old plumbing plan shows both flats on one stopcock. The new survey traces the upper flat to {first} and the lower flat to {second}.",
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
          "Map the serial to the address",
          "Water company",
          "The insured address is the {mine} flat.",
        ],
        trace: [
          "Which water supply pipe burst?",
          "The red tag on the broken joint says {hit}.",
          "Request the pressure test",
          "Emergency plumber",
          "Pressure held on {safe}. A supply joint on {hit} ruptured above the stairs.",
        ],
        conclusion: [
          "The rupture was on the insured supply. The earlier tap visit was unrelated.",
          "The insured supply held pressure. The invoice is for a rupture at the other address.",
        ],
      },
    },
    {
      primary: [
        "The chimney pot",
        "The wind took the top off the chimney. Tiles slid onto the pavement and the roof had to be opened up.",
        "Who closed the pavement?",
        "A delivery driver blocked the path until the street crew arrived.",
      ],
      alternate: [
        "The lifted roof",
        "The roof membrane lifted in one piece. The contractor spent the night fastening temporary sheets.",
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
          "Where did the chimney land?",
          "The surveyor found the fallen chimney on the {hit} half of the roof.",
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
        "The fire started behind a fuse box. Firefighters cut into the wall to reach the flames. I’m claiming for rebuilding the wall.",
        "How did you get out?",
        "A neighbour held the back door and kept calling my name.",
      ],
      alternate: [
        "The bakery wall",
        "A fire next door spread into the dividing wall. It took days to remove the scorched insulation.",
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
          "Which side did the crew open up?",
          "The whiteboard on their truck said {hit} side for cutting work.",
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
        "The lock was intact but my amplifier was gone. The alarm company says somebody used a key.",
        "Were the cables taken too?",
        "They left a tangle of leads and an empty stand.",
      ],
      alternate: [
        "Through the skylight",
        "The skylight was open and the jewellery box was empty. Nothing else was touched.",
        "Was there a way to reach the skylight?",
        "Yes. The window cleaner keeps a ladder behind the shed.",
      ],
      trail: {
        note: "The dealer registered two matching amplifiers. Only one was in the house during the break-in.",
        field: "Insured amplifier finish",
        entries: [
          ["{safe}", "At repair shop overnight", "tools"],
          ["{hit}", "Traced to burglary", "home"],
        ],
        marks: ["walnut", "oak"],
        link: [
          "Which finish did you insure?",
          "The {mine} cabinet. The matching stand is on my inventory.",
          "Retrieve the insured inventory",
          "Equipment schedule",
          "The only insured amplifier has a {mine} cabinet.",
        ],
        trace: [
          "Which one was out for repair?",
          "The workshop texted that the {safe} cabinet was ready to collect.",
          "Match the service tags",
          "Repair shop",
          "The {safe} unit remained in the workshop overnight. Police traced the stolen amplifier to the {hit} cabinet.",
        ],
        conclusion: [
          "The insured unit was the one taken from the house.",
          "The insured amplifier was at the workshop during the burglary.",
        ],
      },
    },
    {
      primary: [
        "The drying room",
        "The pipe burst while we were out. Movers took all the boxes downstairs. I lost the photographic prints I’d been collecting.",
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
          "At the {mine}. I wrapped the corners twice.",
          "Check the packing photos",
          "Movers",
          "The print collection is visible in the boxes packed at the {mine}.",
        ],
        trace: [
          "Which boxes went to the drying room?",
          "The restorer asked for the {hit} load first.",
          "Read the moisture readings",
          "Conservation lab",
          "The {hit} load was saturated. The {safe} load tested dry and was returned without treatment.",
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
        "The kitchen fire was small but smoke ruined the fabric collection in my workroom. The cleaners couldn’t get the smell out.",
        "Did the flames reach the workroom?",
        "No. Even the paper patterns on the door looked untouched.",
      ],
      alternate: [
        "A melted cabinet",
        "The fire stopped at the cabinet. Inside it, the camera lenses were fused to the foam.",
        "Who opened the cabinet?",
        "The crew forced it open to check for embers.",
      ],
      trail: {
        note: "The cleaner photographed a clean sample and a contaminated sample on the same table.",
        field: "Insured fabric",
        entries: [
          ["{safe}", "Sample clear", "box"],
          ["{hit}", "Permanent smoke stains", "flame"],
        ],
        marks: ["linen", "wool"],
        link: [
          "What fabric did you insure?",
          "They were all {mine}. The supplier attached a little fibre sample.",
          "Identify the insured rolls",
          "Supplier’s invoice",
          "The schedule and purchase order list only {mine}.",
        ],
        trace: [
          "What did the cleaner bag for disposal?",
          "The disposal slip names the {hit} rolls.",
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
        "I dropped a cabinet against my neighbour’s glass door. The glass cracked and my neighbour sent me the repair bill.",
        "Was anyone cut?",
        "No, we roped off the path before sweeping up.",
      ],
      alternate: [
        "A runaway trolley",
        "My trolley rolled down the slope into a parked car. I offered to pay the owner for the dent.",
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
          "What glass did your neighbour have?",
          "It was {mine} glass. We measured the door together.",
          "Look up the neighbour’s door",
          "Property inventory",
          "The door at the address on the claim has {mine} glass.",
        ],
        trace: [
          "Which pane did the glazier take away?",
          "The collection slip lists a {hit} pane.",
          "Compare the glazier’s site visits",
          "Glazier",
          "The {safe} panel had no cracks. The {hit} panel was replaced after a cabinet strike.",
        ],
        conclusion: [
          "The replacement was at the neighbour’s address. The other estimate was for inspection.",
          "The neighbour’s door was intact. The replacement invoice belongs to another job.",
        ],
      },
    },
    {
      primary: [
        "A loose cable",
        "A guest tripped over my extension lead and broke a wrist. The hall operator says the cable was already taped down.",
        "Why was the cable there?",
        "The speaker wouldn’t reach the socket behind the stage.",
      ],
      alternate: [
        "The garden step",
        "My visitor fell when a loose paving stone tipped up. They sent me the physiotherapy bills.",
        "Who put the stone back?",
        "My neighbour wedged it with a piece of wood.",
      ],
      trail: {
        note: "Two groups used the hall. A fall and a precautionary inspection appear on the same safety sheet.",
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
          "The insured organiser had possession during the {mine} only.",
        ],
        trace: [
          "When did first aid arrive?",
          "The incident card names the {hit} session.",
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
        "The dog I was walking broke loose at the market and pulled down a trader’s canopy. The trader saw two dogs by the stall.",
        "Did the lead snap?",
        "The clip opened. I still have the lead in my bag.",
      ],
      alternate: [
        "The koi pond",
        "The dog I was looking after jumped through a neighbour’s pond cover and tore the liner.",
        "Was the gate closed?",
        "It swung back in the wind while I was carrying shopping.",
      ],
      trail: {
        note: "The steward ran out of tags and started a new box at noon. Since then, dogs with red collars have {first} tags and dogs with blue collars have {second} tags.",
        field: "Collar at 13:15 check-in",
        entries: [
          ["{safe}", "Dog still tethered", "key"],
          ["{hit}", "Tag caught in canopy", "camera"],
        ],
        marks: ["round", "square"],
        labels: ["red", "blue"],
        link: [
          "What was the dog wearing?",
          "A {mine} collar. We arrived just after lunch.",
          "Read the entry register",
          "Gate steward",
          "The dog in the customer’s care checked in at 13:15 with a {mine} collar.",
        ],
        trace: [
          "What did the trader find in the canvas?",
          "A {hit} tag was caught in the stitching.",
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
      "The payment notice for this claim gives reference {mine}.",
      "Find the clearing number",
      "Settlement advice",
      "The amount claimed here was advanced under reference {mine}.",
    ],
    trace: [
      "Which payment did the bank recall?",
      "The bank’s reversal notice mentions payment {hit}. The balance on the app took a day to catch up.",
      "Read the clearing ledger",
      "Bank reconciliation",
      "Reference {safe} cleared in full. Reference {hit} was returned to the sender.",
    ],
    conclusion: [
      "The advance for this loss was reversed. The customer is still out of pocket.",
      "This loss was paid in full. The reversal belongs to a different transfer.",
    ],
  },
  {
    note: "The first estimate was paid in full. An inspection identified extra costs. Only the estimate signed after the visit covers those unpaid costs.",
    field: "Submitted estimate · signed",
    entries: [
      ["{mid}", "Site inspection", "clock"],
      ["Before visit", "First estimate paid", "card"],
      ["After visit", "Extra costs outstanding", "tools"],
    ],
    timing: "inspection",
    marks: ["{later}", "{earlier}"],
    link: [
      "Which estimate did you use?",
      "The attachment I sent was signed at {mine}. The other went to my old email.",
      "Retrieve the signed attachment",
      "Upload history",
      "The customer seeks the full value on the {mine} estimate.",
    ],
    trace: [
      "When did the assessor arrive?",
      "The visitor book shows {mid}. They said the earlier bill had already been paid.",
      "Read the assessor’s diary",
      "Assessment office",
      "Inspection at {mid}. The first estimate was paid before the visit. The later estimate lists extra costs only.",
    ],
    conclusion: [
      "The customer submitted the new, unpaid cost recorded after inspection.",
      "The customer resubmitted the earlier estimate, which had already been paid.",
    ],
  },
  {
    note: "Two clients swapped appointments at the compensation office. One appointment ended in full payment.",
    field: "Original appointment",
    entries: [
      ["{hit}", "Final slot · paid in full", "card"],
      ["{safe}", "Final slot · quote only", "ticket"],
    ],
    marks: ["{morning}", "{evening}"],
    link: [
      "Which slot did you originally reserve?",
      "My first confirmation says {mine}. We swapped with the other client in person.",
      "Check the original reservation",
      "Reservation register",
      "Original slot for this account — {mine}. A signed exchange moved both clients to each other’s slot.",
    ],
    trace: [
      "Which appointment included a payout?",
      "The cashier attended the {hit} appointment. They used the updated list.",
      "Read the final allocation",
      "Inspection desk",
      "The client in the final {hit} slot collected full compensation. The client in the {safe} slot left with a quote only.",
    ],
    conclusion: [
      "After the swap, the customer received only a quote.",
      "After the swap, the customer attended the appointment where full compensation was collected.",
    ],
  },
  {
    note: "The supporting scans carry a date before the incident. The scanner sometimes restores an old batch when it restarts.",
    field: "String on submitted bundle",
    entries: [
      ["{safe}", "Last year’s paid invoice", "card"],
      ["{hit}", "Current unpaid invoice", "ticket"],
    ],
    marks: ["{red}", "{blue}"],
    link: [
      "How was the original bundle marked?",
      "The clerk tied it with {mine} string before scanning it.",
      "Trace the scan to its envelope",
      "Archive counter",
      "The submitted invoice came from the bundle with {mine} string.",
    ],
    trace: [
      "Which file was on the scanner when it restarted?",
      "The clerk said the {safe} bundle was from the old, settled file. She had to feed it in again.",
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
    note: "Another insurer issued a settlement cheque. Its rules cancel any cheque still uncashed at 12:00 on the expiry date.",
    field: "Bank stamp on expiry date",
    entries: [
      ["Bank clock", "Runs {offset} issuer’s clock", "clock"],
      ["Before cutoff", "Cheque cleared", "card"],
      ["After cutoff", "Cheque returned", "refund"],
    ],
    timing: "cheque",
    marks: ["{later}", "{earlier}"],
    link: [
      "When was the cheque presented?",
      "My bank stamped it {mine}, on the last day.",
      "Check the teller’s stamp",
      "Bank counter",
      "The full settlement cheque was presented at {mine} on its expiry date.",
    ],
    trace: [
      "What time zone did the bank use?",
      "The teller said the counter clock runs {offset} the insurer’s clock.",
      "Reconcile the time zones",
      "Clearing house",
      "The bank clock runs {offset} the issuer’s clock. All cheques received before the deadline cleared, all later ones were returned.",
    ],
    conclusion: [
      "Converted to the issuer’s clock, the cheque arrived after expiry. Nothing was paid.",
      "The cheque cleared before the deadline in the issuer’s time zone. The customer received full payment.",
    ],
  },
  {
    note: "Two customers used the same agent. The cash voucher lists the service window. Find out which window handled this claim.",
    field: "Signed service token",
    entries: [
      ["{safe}", "Cash payment signed for", "card"],
      ["{hit}", "Estimate only", "ticket"],
    ],
    marks: ["window 4", "window 9"],
    link: [
      "Where did the agent file your papers?",
      "The token in my hand said {mine}. I kept it because there was a queue.",
      "Match the service token",
      "Agency log",
      "The customer’s signed token was redeemed at {mine}.",
    ],
    trace: [
      "Which desk issued the voucher?",
      "The cashier’s initials on the full payment match {safe}.",
      "Read the cashier’s daybook",
      "Cashier",
      "The case at {safe} was paid in cash against signature. The case at {hit} received a cost estimate only.",
    ],
    conclusion: [
      "The voucher paid the other customer.",
      "The customer signed for the full cash settlement before filing again.",
    ],
  },
];
