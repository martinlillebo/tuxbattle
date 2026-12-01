/** The Expired Cert, pixelled by hand (ADR 0005): a yellowed X.509 certificate, dog-eared, long past its notAfter. */
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#4e3e20",
  L: "#fbf4dc",
  P: "#efe2b8",
  S: "#cdb882",
  s: "#a8925c",
  c: "#8a9cc0",
  i: "#9c8a68",
  R: "#d02838",
  r: "#ff6a70",
  q: "#7c1020",
  W: "#f8f8f0",
  K: "#2a1c0c",
  b: "#90d8ff",
  B: "#3878c8",
};

const BASE = [
  "................................................................",
  "................................................................",
  "............OOOOOOOOOOOOOOOOOOOOOOOOOOOOOO......................",
  "...........OLLLLLLLLLLLLLLLLLLLLLLLLLLLLOLO.....................",
  "...........OLPPPOOOPPPPPPPPPPPPPPPPPPPPPOSLO....................",
  "...........OLPPPOPOPPPOPOPPOOOPOOOPOOOPPOSSLO...................",
  "...........OLPPOOOOOPPOPOPPOPPPOPOPOPOPPOSSSLO..................",
  "...........OLPPOiOiOPPPOPPPOOPPOPOPOOOPPOSSSSLO.................",
  "...........OLPPOiOiOPPOPOPPPPOPOPOPPPOPPOSSSSSLO................",
  "...........OLPPOiiiOPPOPOPOPOOPOOOPOOPPPOSSSSSSLO...............",
  "...........OLPPOOOOOPPPPPPPPPPPPPPPPPPPPOSSSSSSSLO..............",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPOSSSSSSSSLO.............",
  "...........OLPPiiiiiiiiiiiiiiiiiiiiiiPPPOSSSSSSSSSLO............",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPOSSSSSSSSSSLO...........",
  "...........OLPPiiiiiiPRRRRRRRRRRRRRRRPPPOOOOOOOOOOOOOO..........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPSSSSSSSSSSSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPOOOOOPPPPPPPOOOOOPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPOSSSSSOPPPPPOSSSSSOPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPOSSSSSSSOPPPOSSSSSSSOPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPOOOOOOOOOPPPOOOOOOOOOPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPOKKKWWWWOPPPOKKKWWWWOPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPOKKKWWWWOPPPOKKKWWWWOPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPOOOOOOOPPPPPOOOOOOOPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPqqqqqqqqqPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPqqqqqqqqqqqPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPqPPPPPPPPPqPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OLOOOOOOPPPPPPPiiiiiiiiiiiiiiiiiiiiiiiPPSscO.........",
  "...........OOrrrRRROOPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "..........OrrrRRRRRRqOPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "..........OrRRRRRRRRqOPPPPiiiiiiiiiiiiiiiiiiiiiPPPPSscO.........",
  ".........OrRRRqqqqRRRqOPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  ".........OrRRqRRRRrRRqOPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  ".........ORRRqRRRRrRRqOPPPiiiiiiiiiiiiiiiiiPPPPPPPPSscO.........",
  ".........ORRRqRRRRrRqqOPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  ".........ORRRqRRRRrRqqOPPPPPPPPPPPPPOPPPPOPPPOPPPPPSscO.........",
  ".........ORRRRrrrrRRqqOPPPPPPPPPPPPOPOPPOPOPOPOOPPPSscO.........",
  "..........ORRRRRRRRqqOPPPPPPPPPPPPOPPPOOPPPOPPPPOPPSscO.........",
  "..........OqRRRRRRqqqOPPPPPPPPPPPPPPPPPPPPPPPPPPPPPSscO.........",
  "...........OOqqqqqqOOSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSscO.........",
  "..........ORROOOOOOqOSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSscO.........",
  "..........ORRqOsORqqOsssssssssssssssssssssssssssssssscO.........",
  ".........ORRqOcccORqqOccccccccccccccccccccccccccccccccO.........",
  ".........ORRqOOOOORqqOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO..........",
  "........ORRqO.....ORqqO.........................................",
  "........ORRqO.....ORqqO.........................................",
  "........OROqO.....OROqO.........................................",
  "........OO.OO.....OO.OO.........................................",
];

/** Eyes shut. */
const BLINK: Patch[] = [
  [17, 19, ["  OOOOO  ", " OSSSSSO ", "OSSSSSSSO", "OSSSSSSSO", "OSSSSSSSO", "POOOOOOOP", "PPPPPPPPP"]],
  [29, 19, ["  OOOOO  ", " OSSSSSO ", "OSSSSSSSO", "OSSSSSSSO", "OSSSSSSSO", "POOOOOOOP", "PPPPPPPPP"]],
];

/** The ribbons blown the other way. */
const FLUTTER: Patch[] = [
  [
    7,
    50,
    [
      "...ORRqOccORqqOccc",
      "...ORRqOOOOORqqOOO",
      "....ORRqO....ORqqO",
      "....ORRqO....ORqqO",
      "....OROqO....OROqO",
      "....OO.OO....OO.OO",
    ],
  ],
];

/** Low HP: lids snapped open, raised brows, a wobbly mouth and a sweat drop. */
const WORRIED: Patch[] = [
  [18, 16, ["   OOOO", "OOOOO  "]],
  [30, 16, ["OOOO   ", "  OOOOO"]],
  [17, 19, ["PPOOOOOPP", "POWWWWWOP", "OWWWWWWWO", "OKKWWWWWO", "OKKWWWWWO", "POWWWWWOP", "PPOOOOOPP"]],
  [29, 19, ["PPOOOOOPP", "POWWWWWOP", "OWWWWWWWO", "OKKWWWWWO", "OKKWWWWWO", "POWWWWWOP", "PPOOOOOPP"]],
  [41, 17, ["  B  ", " BbB ", " BbB ", "BWbbB", "BWbbB", "BbbbB", " BBB "]],
  [22, 29, ["PqqqPPPqqqP", "qqPqqPqqPqq", "qPPPqqqPPPq"]],
];

/** Tux's HP is low: smug lids, mean brows and a wide-open grin. */
const GLOAT: Patch[] = [
  [18, 16, ["OOOO   ", "  OOOOO"]],
  [30, 16, ["   OOOO", "OOOOO  "]],
  [21, 28, ["OPPPPPPPPPPPO", "OOOOOOOOOOOOO", "OWWWqWWWqWWWO", "POqqqqRRqqqOP", "PPOqRRRRRqOPP", "PPPOOOOOOOPPP"]],
];

const certFrame = (...patches: Patch[][]) => frame(BASE, PALETTE, ...patches.flat());

export const expiredCert: Art = {
  frames: {
    rest: certFrame(),
    flutter: certFrame(FLUTTER),
    blink: certFrame(BLINK),
    "flutter-blink": certFrame(FLUTTER, BLINK),
    "worried-rest": certFrame(WORRIED),
    "worried-flutter": certFrame(WORRIED, FLUTTER),
    "worried-blink": certFrame(WORRIED, BLINK),
    "worried-flutter-blink": certFrame(WORRIED, FLUTTER, BLINK),
    "gloat-rest": certFrame(GLOAT),
    "gloat-flutter": certFrame(GLOAT, FLUTTER),
    "gloat-blink": certFrame(GLOAT, BLINK),
    "gloat-flutter-blink": certFrame(GLOAT, FLUTTER, BLINK),
  },
  anchor: [32, 52],
};
