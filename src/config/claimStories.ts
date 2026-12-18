// One pair of independent witnesses for each incident. The first finding
// supports the customer, the second rules out the entire reported loss.
type Lead = {
  ask: string;
  answer: string;
  check: string;
  source: string;
  findings: [string, string];
};
type Story = {
  peril: number;
  title: string;
  statement: string;
  discrepancy: string;
  leads: [Lead, Lead];
  detail: [string, string];
};

export const claimStories: Story[] = [
  {
    peril: 0,
    title: "The early tow",
    statement:
      "Traffic stopped just beyond the bend. I hit the car in front at 16:20. I’ve sent a photo of the impact. A recovery truck took mine straight to the garage.",
    discrepancy:
      "The tow slip lists the pickup at 15:45, before the reported collision.",
    leads: [
      {
        ask: "How did you get a truck so quickly?",
        answer:
          "The garage sent one from across the border. I still have the dispatch number.",
        check: "Trace the dispatch number",
        source: "Dispatch log",
        findings: [
          "The truck used a clock one hour behind local time. At 16:45 local time the driver photographed fresh damage at the bend.",
          "The driver took this car into secure storage at 15:45 local time. It stayed there all night with the reported damage already visible.",
        ],
      },
      {
        ask: "Who else stopped at the bend?",
        answer:
          "There was a bus behind me. The driver gave me the route number.",
        check: "Request the bus footage",
        source: "Bus camera",
        findings: [
          "The video shows the insured plate hitting the leading vehicle at 16:20. The damage matches the estimate.",
          "The submitted impact photo is a frame from the bus operator’s archive. It shows a different car with a digitally altered plate.",
        ],
      },
    ],
    detail: [
      "Where were you headed?",
      "I was going to pick up a second-hand bookcase. The seller kept calling me.",
    ],
  },
  {
    peril: 1,
    title: "Both keys",
    statement:
      "I parked outside the covered market. When I came back, the parking bay was empty. I had the only key with me.",
    discrepancy:
      "The theft form lists two keys still in the customer’s possession.",
    leads: [
      {
        ask: "What happened to the spare?",
        answer:
          "It’s a blank key. It was never cut, so it can’t start the bike. The dealer kept a copy of the order.",
        check: "Check the dealer’s register",
        source: "Dealer register",
        findings: [
          "The spare is uncut. The dealer’s recovery team found the registered chassis stripped for parts after the theft.",
          "The dealer bought the vehicle back before the alleged theft. A signed transfer and both working keys are on file.",
        ],
      },
      {
        ask: "Which entrance did you use?",
        answer:
          "The loading entrance, near the fish stalls. They film the deliveries.",
        check: "Review loading-bay footage",
        source: "Market security",
        findings: [
          "Two people lifted the locked vehicle into a van. Its registration is legible.",
          "The customer photographed someone else’s motorcycle. The footage shows the customer riding away on the insured bike after the reported theft.",
        ],
      },
    ],
    detail: [
      "What did you buy?",
      "Just some bread. The stall I usually go to was closed.",
    ],
  },
  {
    peril: 0,
    title: "The second frame",
    statement:
      "I locked my bike in the station cage just before eight this morning. When I got back at six, the chain was on the floor. The bike shop shut last winter, but the warranty company still has the records.",
    discrepancy:
      "The theft form says {oldFrame}. The policy file says {newFrame}.",
    leads: [
      {
        ask: "Why does the form say {oldFrame}?",
        answer:
          "I copied the old service card. The workshop replaced the cracked frame under warranty.",
        check: "Trace the replacement frame",
        source: "Workshop records",
        findings: [
          "The warranty links {oldFrame} to {newFrame}. A mobile mechanic serviced {newFrame} in the station cage this morning.",
          "The workshop replaced {oldFrame} with {newFrame} but held the bike for repairs overnight until 17:20 today. It could not have been at the station.",
        ],
      },
      {
        ask: "How did you get into the cage?",
        answer:
          "I used the staffed entrance. The attendant helped me through the wide gate.",
        check: "Check the gate camera",
        source: "Station security",
        findings: [
          "The attendant scanned {newFrame}. A stranger cut the chain that afternoon and left with the bike.",
          "The customer arrived on foot carrying a cut chain and photographed it beside an empty rack.",
        ],
      },
    ],
    detail: [
      "Can you show me the broken chain?",
      "I took a close-up. You can see the cut but there’s nothing in the background.",
    ],
  },
  {
    peril: 1,
    title: "The return credit",
    statement:
      "I cancelled the trip before departure. The airline said the fare was non-refundable. I’m claiming only the part I lost.",
    discrepancy:
      "The bank statement shows a credit from the airline against the booking.",
    leads: [
      {
        ask: "What was the credit for?",
        answer:
          "I thought they’d just given me the airport taxes back. My bank should still have the details.",
        check: "Match the bank transfer",
        source: "Bank confirmation",
        findings: [
          "Only airport taxes were returned. They are excluded from the amount claimed.",
          "The credit matches the entire booking, including fees. Nothing remains unpaid.",
        ],
      },
      {
        ask: "Which tickets did you cancel?",
        answer: "Everything on the booking. The agent handled it in one call.",
        check: "Check the airline’s refund records",
        source: "Airline ledger",
        findings: [
          "The tickets were voided. The airline retained the full amount claimed after returning the taxes.",
          "Each ticket was refunded in full to the original payment card before this claim.",
        ],
      },
    ],
    detail: [
      "Had you packed already?",
      "My bag was by the door. I left it there for days.",
    ],
  },
  {
    peril: 0,
    title: "The empty pitch",
    statement:
      "The storm tore through the campsite and ruined our caravan’s roof and fittings. I gave you the pitch number on my booking.",
    discrepancy: "The warden marked that pitch empty before the storm.",
    leads: [
      {
        ask: "Who last moved the caravan?",
        answer:
          "The warden did. When the storm warning came in, he moved everyone off the low ground.",
        check: "Check the new pitch numbers on the warden’s move sheet",
        source: "Campsite register",
        findings: [
          "The warden moved this caravan uphill. The inspection there records fresh storm damage.",
          "The booking was cancelled before arrival. The signed release shows the vehicle went directly into enclosed storage with this damage.",
        ],
      },
      {
        ask: "Who inspected the roof?",
        answer:
          "The people at the repair yard took a look. I sent them photos of the roof and the caravan’s registration number.",
        check: "Compare the yard photographs",
        source: "Repair yard",
        findings: [
          "Intake pictures taken at the upper pitch show fresh impact marks where the inspection before the storm showed none.",
          "The yard photographed identical damage inside its covered shed before the storm. The vehicle remained there throughout.",
        ],
      },
    ],
    detail: [
      "What was the first thing you noticed?",
      "The sound. Even with the windows closed it was deafening.",
    ],
  },
  {
    peril: 0,
    title: "The second leak",
    statement:
      "The water came through the ceiling this morning. It was the first sign of trouble. We had to strip the ceiling and dry the rooms.",
    discrepancy: "A plumber had already visited the same address last week.",
    leads: [
      {
        ask: "What was last week’s call about?",
        answer: "A tap that wouldn’t shut off. The plumber left a job number.",
        check: "Retrieve the plumber’s job sheet",
        source: "Plumber’s report",
        findings: [
          "Last week’s job was a tap washer. Today the plumber isolated a newly ruptured supply pipe above the ceiling.",
          "Last week the plumber finished this exact ceiling repair. The submitted photos are from that completed, reimbursed job.",
        ],
      },
      {
        ask: "When did you shut off the supply?",
        answer: "The caretaker closed the main valve after the alarm sounded.",
        check: "Read the caretaker’s incident log",
        source: "Building log",
        findings: [
          "A new flow alarm and emergency isolation this morning match the ceiling rupture. The earlier tap repair is separately recorded.",
          "The water has been shut off since the old repair. The caretaker identified the claimed work as the same repair already paid for.",
        ],
      },
    ],
    detail: [
      "Where did the water collect?",
      "In the hallway first. We ran out of towels almost immediately.",
    ],
  },
  {
    peril: 0,
    title: "An intact lock",
    statement:
      "I locked up before leaving. When I got back, the door was closed but the electronics were gone. Someone must have forced it.",
    discrepancy: "The locksmith found no tool marks or damage to the lock.",
    leads: [
      {
        ask: "Who had access to a key?",
        answer:
          "I left a spare with the caretaker. I assumed it was still in the key safe.",
        check: "Check the key-safe recordings",
        source: "Security desk",
        findings: [
          "A stranger took the spare from the safe and carried out the listed equipment. The door was relocked.",
          "The customer took the equipment out before leaving and signed it into a dealer’s collection van. The inventory matches every serial number.",
        ],
      },
      {
        ask: "Can the equipment be traced?",
        answer:
          "The serial numbers are on my service plan. The shop keeps the records.",
        check: "Trace the serial numbers",
        source: "Equipment register",
        findings: [
          "Police recovered the listed equipment from a burglar together with the missing spare key.",
          "The shop bought every listed item from the customer before the alleged burglary. Signed receipts match the serial numbers.",
        ],
      },
    ],
    detail: [
      "Which room did you check first?",
      "The room by the front door. The cables were still plugged in.",
    ],
  },
  {
    peril: 0,
    title: "Two estimates",
    statement:
      "I was helping my neighbour move when a cabinet rolled away from me and smashed the front window. I’m only asking for the cost of replacing that one pane.",
    discrepancy:
      "Two estimates list identical work under different customer names.",
    leads: [
      {
        ask: "Why are there two names?",
        answer:
          "The glazier made the estimate out to me first. I asked them to put the owner’s name on it instead.",
        check: "Ask the glazier to verify both",
        source: "Glazier’s records",
        findings: [
          "The glazier cancelled the first estimate. The second covers the neighbour’s broken front window, and the customer claimed only that amount.",
          "Both estimates copy a job at an unrelated address. The glazier has never inspected the neighbour’s window.",
        ],
      },
      {
        ask: "Who witnessed the move?",
        answer:
          "The building manager was holding the door. There’s an entry camera.",
        check: "Request the entry recording",
        source: "Building manager",
        findings: [
          "The recording shows the customer lose control of the cabinet and shatter the glass. The manager confirms one repair.",
          "The glass was intact after the move and remains intact. The manager identifies the damage photo as a different building.",
        ],
      },
    ],
    detail: [
      "Was anyone hurt?",
      "No. We swept up, and I called my neighbour straight away.",
    ],
  },
];
