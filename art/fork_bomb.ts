/** The Fork Bomb, pixelled by hand (ADR 0005): a black bomb with a lit fuse and a toothy grin, two forks behind it. */
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0d14",
  D: "#202230",
  S: "#3a3d52",
  L: "#6a6f8e",
  H: "#c4c8e0",
  R: "#56669a",
  C: "#8c90a4",
  c: "#5a5e70",
  F: "#b08a50",
  f: "#6c5028",
  Y: "#fff4a0",
  A: "#ff9a30",
  W: "#f8f8f8",
  M: "#5a0c14",
  b: "#90d8ff",
  B: "#3878c8",
};

const BASE = [
  "................................................................",
  "................................................................",
  "................................................................",
  "..........................................A.....................",
  "...................................OOOO...A.....................",
  "..................................OFFFFOO.Y.....................",
  ".................................OFFfffFFYYY....................",
  "................................OFFfOOAAYYWYYAA.................",
  "...............................OFfO....OOYYY....................",
  "...............................OFfO.......Y.....................",
  "...............................OFfO.......A.....................",
  ".............................OOOFfO.......A.....................",
  "............................OCHHfcO.............................",
  "...........................OCCCCCCcO............................",
  "...................OOOOOOOOOcccccccO............................",
  "................OOOSSSSSSSSOCHCCCccO............................",
  "..............OOSSSSSSSSSSSOCHCCcccO............................",
  "............OOLLLLLLSSSSSSSSOOOOOOO.................f...........",
  "...........OLLLLLLLLLLSSSSSSSSSSSDO................f............",
  "..........OLLHHLLLLLLLLSSSSSSSSSSSRO..............OOOO..........",
  ".........OLHHHLLLLLLLLLLSSSSSSSSSSDRO............OCHCcO.........",
  "........OLHHLLLLLLLLLLLLSSSSSSSSSSSDRO.......OOOOOCCccO.........",
  ".......OLLLLLLLLLLLLLLLLLSSSSSSSSSSDDRO....OOSSSSSOOOO..........",
  "......OLLLLLLLLLLLLLLLLLLSSSSSSSSSSSDDRO..OLLLLSSSSSDO..........",
  "......OLLOOLLLLLLLLLLLLLLSOOSSSSSSSSDDRO.OLLLLLLSSSSSRO.........",
  ".....OLLLOOOOLLLLLLLLLLLOOOOSSSSSSSSDDDROLLLLLLLLSSSSDRO........",
  ".....OLLLLOOOOOLLLLLLLOOOOOSSSSSSSSSSDDROLLOLLLLLOSSSSRO........",
  "....OSLLLLOWOOOOOLLLOOOOOWOSSSSSSSSSSDDDROLLOOLOOSSSSSDRO.......",
  "....OSSLLLOWWWOOOOLOOOOWWWOSSSSSSSSSSDDDROLLWWLWWSSSSSDRO.......",
  "....OSSLLLOWWWWWOOLOOWWWWWOSSSSSSSSSSDDDROLLOWLOWSSSSSDRO.......",
  "...OSSSLLLOWOOWWWOLOWOOWWWOSSSSSSSSSSDDDDROSLLSSSSSSSDDRO.......",
  "...OSSSSLLOWOOWWWOLOWOOWWWOSSSSSSSSSSDDDDROSSSSSSSSSSDDRO.......",
  "...OSSSSSLOWOOWWWOLOWOOWWWOSSSSSSSSSSDDDDROSSSSSSSSSDDDRO.f.....",
  "...OSSSSSSLOWWWWOLLLOWWWWOSSSSSSSSSSDDDDDROSSSSSSSSSDDRO.f......",
  "...OSSSSSSSLOOOOLLLLSOOOOSSSSSSSSSSSDDDDDROSSSSSSSDDDDROOOOO....",
  "...OSSSSSSSSSSSLSSSSSSSSSSSSSSSSSSSSDDDDDRODDSSSDDDDDROOCHCcO...",
  "...OSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSDDDDDRODDDDDDOOOOOOOCCccO...",
  "...OSSSSSSOSSSSSSSSSSSSSSSSOSSSSSSSDDDDDDROOODDDOLLLSSSSOOOO....",
  "....OSSSSSOOSSSSSSSSSSSSSSOOSSSSSSSDDDDDRO...OOOLLLLLSSSSRO.....",
  "....OSSSSSSOOOOOOOOOOOOOOOOSSSSSSSDDDDDDRO....OLLLLLLLSSSSRO....",
  "....OSSSSSSOWWWOWWWOWWWOWWOSSSSSSDDDDDDDRO...OLLOLLLLLOSSSDRO...",
  ".....OSSSSSSOWWOWWWOWWWOWOSSSSSSDDDDDDDRO....OLLLOOLOOSSSSSRO...",
  ".....ODSSSSSSOMMMMMMMMMMOSSSSSSSDDDDDDDRO...OSLLLWWLWWSSSSSDRO..",
  "......ODSSSSSSOOOOOOOOOOSSSSSSDDDDDDDDRO....OSSLLOWLOWSSSSSDRO..",
  "......ODDSSSSSSSSSSSSSSSSSSSSDDDDDDDDDRO....OSSSLLLLSSSSSSSDRO..",
  ".......ODDDSSSSSSSSSSSSSSSSDDDDDDDDDDRO.....OSSSSSSSSSSSSSDDRO..",
  "........ODDDDSSSSSSSSSSSSDDDDDDDDDDDRO......OSSSSSSSSSSSSSDDRO..",
  ".........ODDDDDDDDDDDDDDDDDDDDDDDDDRO........OSSSSSSSSSSSDDRO...",
  "..........ODDDDDDDDDDDDDDDDDDDDDDDRO.........ODSSSSSSSSSDDDRO...",
  "...........ODDDDDDDDDDDDDDDDDDDDRRO...........ODSSSSSSSDDDRO....",
  "............OODDDDDDDDDDDDDDDDDDOO.............ODDDDDDDDDRO.....",
  "..............OODDDDDDDDDDDDDDOO................ODDDDDDDDO......",
  "................OOODDDDDDDDOOO...................OOOOOOOO.......",
  "...................OOOOOOOO.....................................",
  "................................................................",
  "................................................................",
];

/** The spark a quarter turn round: diagonal rays instead of upright ones. */
const SPARK: Patch[] = [
  [
    38,
    3,
    [
      "A.......A",
      "OA.....A.",
      "FOY...Y..",
      "fFFYYY...",
      "OffYWY...",
      ".OOYYY...",
      "..Y...Y..",
      ".A.....A.",
      "A.......A",
    ],
  ],
];

/** Eyes squeezed shut under the angry brows. */
const BLINK: Patch[] = [
  [
    9,
    27,
    [
      "LLLOOOOOLLLOOOOOSSS",
      "LLLLLOOOOLOOOOLLSSS",
      "LLLLLLLOOLOOLLLLSSS",
      "LOOOOOOOOLOOOOOOOOS",
      "LOWWWWWWOLOWWWWWWOS",
      "LLOWWWWOLLLOWWWWOSS",
      "SLLOOOOLLLLLOOOOSSS",
      "SSLLLLLLLLLSSSSSSSS",
    ],
  ],
];

/** Low HP: brows raised at the inner ends, a wobbly mouth and a sweat drop. The eyes are WORRIED_EYES or WORRIED_BLINK. */
const WORRIED: Patch[] = [
  [9, 23, ["LLLLLOOOLLLOOOLLSSS", "LLOOOOOOLLLOOOOOOSS", "LOOOOLLLLLLLLLOOOOS", "LLLLLLLLLLLLLLLLSSS"]],
  [
    10,
    37,
    [
      "SSSSSSSSSSSSSSSSSS",
      "SSSSSSSSSSSSSSSSSS",
      "SSSSOSSSOSSSOSSSSS",
      "SSSOOOSOOOSOOOSSSS",
      "SSOOSOOOSOOOSOOSSS",
      "SOOSSSOSSSOSSSOOSS",
      "SOSSSSSSSSSSSSSOSS",
    ],
  ],
  [38, 13, ["  B  ", " BbB ", " BbB ", "BWbbB", "BWbbB", "BbbbB", " BBB "]],
];

/** Round, wide-open eyes, still glancing at Tux. */
const WORRIED_EYES: Patch[] = [
  [
    9,
    27,
    [
      "LLLOOOOLLLLLOOOOSSS",
      "LLOWWWWOLLLOWWWWOSS",
      "LOWWWWWWOLOWWWWWWOS",
      "LOWOOWWWOLOWOOWWWOS",
      "LOWOOWWWOLOWOOWWWOS",
      "LOWWWWWWOLOWWWWWWOS",
      "SLOWWWWOLLLOWWWWOSS",
      "SSLOOOOLLLLSOOOOSSS",
    ],
  ],
];

const WORRIED_BLINK: Patch[] = [
  [
    9,
    27,
    [
      "LLLLLLLLLLLLLLLLSSS",
      "LLLLLLLLLLLLLLLLSSS",
      "LLLLLLLLLLLLLLLLSSS",
      "LOOOOOOOOLOOOOOOOOS",
      "LOWWWWWWOLOWWWWWWOS",
      "LLOWWWWOLLLOWWWWOSS",
      "SLLOOOOLLLLLOOOOSSS",
      "SSLLLLLLLLLSSSSSSSS",
    ],
  ],
];

/** Tux's HP is low: steeper brows and the grin wide open. */
const GLOAT: Patch[] = [
  [8, 23, ["OO", "OO"]],
  [27, 23, ["OO", "OO"]],
  [
    8,
    36,
    [
      "O                    O",
      "OOSSSSSSSSSSSSSSSSSSOO",
      "SOOOOOOOOOOOOOOOOOOOOS",
      "SOWWWOWWWOWWOWWWOWWWOS",
      "SOMMMMMMMMMMMMMMMMMMOS",
      "SSOMMMMMMMMMMMMMMMMOSS",
      "SSOMMMMMMMMMMMMMMMMOSS",
      "SSSOMMMMMMMMMMMMMMOSSS",
      "DSSSOMMMMMMMMMMMMOSSSD",
      "DDDSSOOOOOOOOOOOOSSDDD",
    ],
  ],
];

const bombFrame = (...patches: Patch[][]) => frame(BASE, PALETTE, ...patches.flat());

/** One Mood's four idle frames: the spark flickers a quarter turn, and now and then it blinks. */
const poses = (mood: string, face: Patch[][], eyes: Patch[], shut: Patch[]) => ({
  [`${mood}rest`]: bombFrame(...face, eyes),
  [`${mood}spark`]: bombFrame(...face, eyes, SPARK),
  [`${mood}blink`]: bombFrame(...face, shut),
  [`${mood}spark-blink`]: bombFrame(...face, shut, SPARK),
});

export const forkBomb: Art = {
  frames: {
    ...poses("", [], [], BLINK),
    ...poses("worried-", [WORRIED], WORRIED_EYES, WORRIED_BLINK),
    ...poses("gloat-", [GLOAT], [], BLINK),
  },
  anchor: [32, 53],
};
