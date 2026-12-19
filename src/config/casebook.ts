import type { Opening, Trail } from "./interviewScenes";

type Case = {
  illustration: string;
  opening: Opening;
  trail: Trail;
};

// Product order and peril indices follow risks.json. The two routes each
// pair a personal identifier with the same independently verifiable event.
export const casebook: (Case & { peril: number; segments?: number[] })[] = [
  {
    peril: 0,
    illustration: "passengers",
    opening: [
      "The phantom passengers",
      "I was driving my sisters home along the coast when a car ran into us from behind. I can’t get the boot to shut.",
      "Where were your sisters sitting?",
      "Both in the back. They were trying to keep a birthday cake level between them.",
    ],
    trail: {
      note: "The other driver remembers a lone driver. Two identical cars stopped, but the dashcam shows only the one with two passengers was hit. The patrol recorded each driver’s surname.",
      field: "Insured plate · patrol driver",
      marks: ["Costa", "Silva"],
      entries: [
        ["{hit}", "Two passengers · rear impact", "impact"],
        ["{safe}", "Driver alone · pulled over intact", "car"],
      ],
      link: [
        "Whose name did the patrol write down?",
        "My name, {mine}. It’s on the slip they gave me.",
        "Check the patrol slip against the plate",
        "Patrol desk",
        "The insured registration is on the slip signed by {mine}.",
      ],
      trace: [
        "Who filmed the cars pulling over?",
        "A taxi driver showed us the clip. You can hear the officer call out “{hit}” as the two passengers get out of the dented car.",
        "Watch the taxi dashcam",
        "Taxi camera",
        "The officer calls {hit} to the car with the crushed boot and two passengers. {safe} gets out alone from the undamaged car.",
      ],
      conclusion: [
        "The patrol slip puts the insured car in the collision. Both passengers are visible as they climb out.",
        "The insured driver stopped to help. The crushed boot and both passengers belonged to the other car.",
      ],
    },
  },
  {
    peril: 1,
    illustration: "upgrade",
    opening: [
      "Thirty-eight minutes",
      "I chained my new bike to the stand outside the café. I could still see it from my table at noon. When I came out after lunch, the bike was gone and my chain was cut.",
      "How did you get home?",
      "The café owner gave me a lift. I’d left my bus pass under the seat.",
    ],
    trail: {
      note: "Theft cover transferred to this bike at noon. Two bikes disappeared from the same stand. Both police calls came after noon. Use the camera’s local time to place the theft.",
      field: "Insured chassis · parking bay",
      marks: ["B4", "B7"],
      entries: [
        ["{safe}", "11:22 · chain cut and bike loaded", "clock"],
        ["{hit}", "12:38 · chain cut and bike loaded", "van"],
      ],
      link: [
        "Where did you leave the bike?",
        "Bay {mine}. I had to enter it on the meter.",
        "Match the meter ticket to the bike",
        "Parking office",
        "The insured plate paid for bay {mine}. The gate scan confirms the bike stayed there until it was taken.",
      ],
      trace: [
        "What did the café camera catch?",
        "The van came twice. They emptied {safe} at 11:22 and {hit} at 12:38.",
        "Check both visits on the café camera",
        "Café camera",
        "The thieves clear bay {safe} at 11:22. They return for {hit} at 12:38. The camera clock matches the till.",
      ],
      conclusion: [
        "The camera puts the theft 38 minutes into cover. The bike was still there at noon.",
        "The bike was taken 38 minutes before cover began. The customer claimed to have seen it at noon, after it was already gone.",
      ],
    },
  },
  {
    peril: 0,
    illustration: "lock-photo",
    opening: [
      "The seven-minute photograph",
      "I got my bike back after it was stolen once before. This time I locked it outside the station and came back to an empty rack. I’ve sent the photo I took of the lock when I first got the bike back.",
      "Who found the bike the first time?",
      "A gardener at the station. Someone had pushed it into a hedge.",
    ],
    trail: {
      note: "The household has two matching bikes. Only one was stolen at the station. The emailed photo shows the insured frame number. Its file date is seven minutes before the email, weeks after the theft. The phone exported an old photo and took a new one that same minute.",
      field: "Emailed attachment · file ID",
      marks: ["IMG-{ref}", "IMG-{ref2}"],
      entries: [
        ["{hit}", "Archive export · station theft on camera", "camera"],
        ["{safe}", "New capture · bike still in owner’s cellar", "bike"],
      ],
      link: [
        "Which file did you send?",
        "I can see {mine} in my sent folder. The two thumbnails look almost identical.",
        "Read the original email attachment ID",
        "Mail archive",
        "The attachment showing the insured frame arrived under its original ID, {mine}.",
      ],
      trace: [
        "What did the phone examiner recover?",
        "The report matches {hit} to the frame stolen on camera. That’s the old photo. It says {safe} was taken that afternoon in our cellar and shows the other bike.",
        "Compare the phone originals with the station film",
        "Photo examiner",
        "Frame numbers link the old export {hit} to the bike stolen on film. The new photo {safe} shows the other bike, still in the cellar.",
      ],
      conclusion: [
        "Exporting the old image reset its file date. Station footage confirms the theft of the pictured bike.",
        "The customer took a fresh photo of the insured bike in their own cellar and passed it off as an old picture.",
      ],
    },
  },
  {
    peril: 0,
    illustration: "clinic",
    opening: [
      "The clinic by the sea",
      "We both fell ill on holiday. We spent the night on drips at a little clinic by the sea. I paid for both of us before we left.",
      "How did you find the clinic?",
      "The hotel porter called a driver. I remember a little blue gate facing the water.",
    ],
    trail: {
      note: "Two websites used the same clinic name and beach photo. The medical board checked two families’ bills. One site issued bills for real stays. The other sold false bills. Which site sent this family’s bill?",
      field: "Submitted bill · booking site",
      marks: [".care", ".health"],
      entries: [
        ["{safe}", "Impersonator · invented patients and doctor", "card"],
        ["{hit}", "Licensed ward · both admissions verified", "aid"],
      ],
      link: [
        "Which email address sent the bill?",
        "The sender’s address ended in {mine}. I forwarded the whole message.",
        "Trace the original booking email",
        "Mail provider",
        "The bill and both patient confirmations came from the domain ending in {mine}.",
      ],
      trace: [
        "What did the island medical board say?",
        "Their notice says the {hit} bill matches the ward book. The doctor on the {safe} bill didn’t exist.",
        "Verify both sites with the medical board",
        "Island medical board",
        "The clinic verified both admissions on the {hit} bill. The operator of {safe} sold a different family a bill for two patients who were never treated.",
      ],
      conclusion: [
        "The ward book confirms both overnight stays on the submitted bill. The false bill came from the other site.",
        "The claim used the imitation clinic. The supposed doctor and both admissions were invented.",
      ],
    },
  },
  {
    peril: 1,
    illustration: "camper",
    segments: [2, 3], // Camper van and motorhome
    opening: [
      "The impossible road trip",
      "I was reversing out of the ferry queue when my trailer swung round and hit the back corner of my camper. It smashed the rear light and dented the panel.",
      "Why did you leave the queue?",
      "Wrong sailing. The marshal waved me back before the ramp went down.",
    ],
    trail: {
      note: "The garage still had an open job for this camper on the day of the collision. Of the two campers awaiting parts, one left on a temporary release and one stayed on the lift.",
      field: "Insured chassis · job number",
      marks: ["W-{ref}", "W-{ref2}"],
      entries: [
        ["{hit}", "Released · impact filmed at ferry", "impact"],
        ["{safe}", "On lift · rear axle removed", "tools"],
      ],
      link: [
        "Which job was yours?",
        "The mechanic wrote {mine} on the spare key tag.",
        "Look up the chassis on the job cards",
        "Workshop reception",
        "The chassis stamped on the insured camper is listed on job {mine}.",
      ],
      trace: [
        "What did the foreman say about the open jobs?",
        "He said {safe} was up on the lift without an axle. The ferry sent him a clip of the trailer hitting {hit}.",
        "Compare the lift log with ferry footage",
        "Workshop foreman",
        "Job {safe} had no rear axle all summer. The camper released on job {hit} is on film jackknifing at the ferry.",
      ],
      conclusion: [
        "The garage released the insured camper while the warranty job was still open. The ferry camera caught the impact.",
        "The insured camper was immobilised in the workshop. The ferry footage shows someone else’s collision.",
      ],
    },
  },
  {
    peril: 0,
    illustration: "dry-flood",
    opening: [
      "The dry flood",
      "We’re renovating our half of the old mill. A pipe burst upstairs and soaked the floorboards. I could see water dripping through the ceiling below.",
      "Who found the leak?",
      "The plasterer. He went downstairs for a ladder and came back with a bucket.",
    ],
    trail: {
      note: "The water company shut off both mains last winter. A builder arranged a temporary supply for one wing. The survey calls the courtyard wing {first} and the street wing {second}.",
      field: "Insured home · entrance",
      marks: ["East", "West"],
      labels: ["courtyard", "street"],
      entries: [
        ["{safe}", "Dry and capped · old survey shows same stains", "home"],
        ["{hit}", "Temporary supply · burst recorded", "water"],
      ],
      link: [
        "Which entrance leads to your rooms?",
        "We use the {mine} entrance. It’s the one in our purchase papers.",
        "Check the entrance on the deed",
        "Land register",
        "The insured property occupies the wing with the {mine} entrance.",
      ],
      trace: [
        "Which wing had a working pipe?",
        "The plumber said {hit} had a temporary feed that burst. The marks in {safe} were there when the mill was sold.",
        "Request the plumber’s survey and meter log",
        "Water inspector",
        "The temporary meter in {hit} recorded the burst. The supply in {safe} stayed capped and its stains match the sale photographs.",
      ],
      conclusion: [
        "A temporary connection supplied the insured home. Its meter recorded the leak even with the mains off.",
        "The insured wing was dry. The owner claimed for stains already visible in the sale photographs.",
      ],
    },
  },
  {
    peril: 0,
    illustration: "rocket",
    opening: [
      "The time traveller’s collection",
      "I came home to empty display shelves. The building kits I review for a magazine were gone. My big brick rocket was in pieces on the floor.",
      "How do you store the kits?",
      "I build them for the magazine and keep the numbered boxes flat under the sofa.",
    ],
    trail: {
      note: "The retailer dates the launch a month after the burglary. The maker also shipped a preview collection in identical boxes. Match the inventory batch to the production dates.",
      field: "Claimed collection · batch",
      marks: ["R-{ref}", "R-{ref2}"],
      entries: [
        ["{hit}", "Review shipment · photographed before break-in", "box"],
        ["{safe}", "First moulded a month after break-in", "clock"],
      ],
      link: [
        "What batch is on your inventory?",
        "Every kit is from batch {mine}. I kept a photo of each box.",
        "Read the batch on the submitted inventory",
        "Inventory scan",
        "Every item claimed, including the rocket, is listed under batch {mine}.",
      ],
      trace: [
        "Which batch reached the magazine early?",
        "The editor ran photos of {hit} before the burglary. The factory only started making {safe} a month later.",
        "Check the factory ledger and magazine proofs",
        "Manufacturer",
        "Batch {hit} appears in the reviewer’s home before the burglary. The factory first moulded {safe} a month after it.",
      ],
      conclusion: [
        "The reviewer had a genuine advance shipment. Magazine photographs place the kits in the home before the break-in.",
        "None of the claimed kits existed at the time of the burglary. The inventory lists the later production run.",
      ],
    },
  },
  {
    peril: 0,
    illustration: "microscope",
    opening: [
      "The broken microscope",
      "My son caught a microscope with his schoolbag as he swung it over his shoulder. It fell off the bench and broke. I’m claiming for the replacement the school wants me to pay for.",
      "What was the class working on?",
      "Onion skins. He brought a drawing of the cells home in his pocket.",
    ],
    trail: {
      note: "The child joined the policy on the 6th. The parent signed a dated incident slip on the day of the breakage and claimed it happened on the 18th. The school billed two families that day. Bench one uses cabinet {first} and bench two uses {second}.",
      field: "Pupil’s assigned bench",
      marks: ["Oak", "Elm"],
      labels: ["one", "two"],
      entries: [
        ["{safe}", "4th · damage photographed", "camera"],
        ["{hit}", "18th · damage photographed", "camera"],
      ],
      link: [
        "Which bench was your son using?",
        "Bench {mine}. His teacher wrote it on the note he brought home.",
        "Check the pupil’s bench on the school report",
        "Class register",
        "The report assigns this pupil to bench {mine} for the incident.",
      ],
      trace: [
        "When did the teacher photograph the damage?",
        "The teacher said the {safe} cabinet lost its microscope on the 4th and {hit} on the 18th.",
        "Compare original photographs with the lab log",
        "Lab technician",
        "The original photos and incident log date the {safe} breakage to the 4th and the {hit} breakage to the 18th.",
      ],
      conclusion: [
        "The child broke the second microscope after cover began. The earlier photo belongs to another family.",
        "The child broke the first microscope before cover began. The family used the later billing date to claim.",
      ],
    },
  },
];

export const bear: Case = {
  illustration: "bear",
  opening: [
    "Bear at the window",
    "I was crawling along the forest road when a bear slammed into the side of my car. The window shattered and glass went all over the seats.",
    "What did you do when it moved away?",
    "I drove straight to the ranger station. There was glass in the door pocket for weeks.",
  ],
  trail: {
    note: "The ranger reports a bear suit rental at the lodge. Only one of two clips shows a real bear. The bend camera is called {first} and the lodge camera {second}.",
    field: "Insured plate · camera location",
    marks: ["Pine", "Cedar"],
    labels: ["bend", "lodge"],
    entries: [
      ["{hit}", "Wild bear hits car · glass shatters", "impact"],
      ["{safe}", "Driver breaks glass · accomplice dons suit", "camera"],
    ],
    link: [
      "Which camera caught your car?",
      "The one at the {mine}. The ranger read my number plate off the first frame.",
      "Match the plate to the camera location",
      "Ranger station",
      "The insured plate is clearly visible on the {mine} recording.",
    ],
    trace: [
      "What was on the uncut recordings?",
      "The ranger said a bear broke the glass on {hit}. On {safe}, the driver broke it while someone else put on a bear suit.",
      "Watch the uncut ranger footage",
      "Wildlife unit",
      "On {hit} a wild bear strikes the window and breaks it. On {safe} the driver smashes the glass while a friend climbs into a bear suit.",
    ],
    conclusion: [
      "A real bear broke the insured window. The costume appeared in the other motorist’s clip.",
      "The driver broke the window before filming the staged attack. The uncut clip shows the friend putting on the bear suit.",
    ],
  },
};
