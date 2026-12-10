/** The open office's coworkers (a developer, a security engineer, an intern), pixelled by hand (ADR 0005). */
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  S: "#f0b890",
  s: "#c8825c",
  H: "#6a4428",
  h: "#3c2414",
  K: "#20212c",
  c: "#4a4e60",
  r: "#5c6c90",
  G: "#2c8a50",
  g: "#1e603a",
  Y: "#f8d048",
  W: "#f8f8f8",
  w: "#c4c8d8",
  B: "#3a7be0",
  N: "#f87818",
  n: "#c05808",
  P: "#2a3050",
};

const DEV = [
  "................",
  "....OHhHHhHO....",
  "...OHHhHHhHHO...",
  "..OKHHhHHhHHKO..",
  ".OcKHHHHHHHHKrO.",
  ".OcKHHHHHHHHKrO.",
  "..OOOHHhHHhOOO..",
  ".....OSSSSO.....",
  "..OOGGGGGGGGOO..",
  "..OGGGGGGGGGgO..",
  "..OGGGGGGGGGgO..",
  "..OGGGGGGGGGgO..",
  "..OOOOOOOOOOOO..",
  "..OcKKKKKKKKcO..",
  "..OcKKKKKKKKcO..",
  "..OcKKKKKKKKcO..",
  "..OOKKKKKKKKOO..",
  ".OccccccccccccO.",
  ".OKKKKKKKKKKKKO.",
  "......OKKO......",
  ".OKKKKKKKKKKKKO.",
  "..OO..OOOO..OO..",
];

const ELBOW_L = [" OO", "OSS", "OSS", " OO"];
const ELBOW_R = ["OO ", "SSO", "SSO", "OO "];
const dev = (left: number, right: number) => frame(DEV, PALETTE, [0, left, ELBOW_L], [13, right, ELBOW_R]);

const SEC = [
  "................",
  "....OOOOOOOO....",
  "...OKKKKKKKKrO..",
  "..OKccKKKKKKrO..",
  "..OKOSSSSSSOrO..",
  "..OKOSWSSWSOrO..",
  "..OKOSOSSOSOrO..",
  "..OKOSSSSSSOrO..",
  "..OKKOSSSSOKrO..",
  ".OOKKKYKKYKKKOO.",
  ".OKKKKKYYKKKKrO.",
  ".OKKKKKYYKKKKrO.",
  ".OKKKKKWWKKKKrO.",
  ".OKKKKKBBKKKKrO.",
  ".OKSSccccccSSrO.",
  ".OKSSKKKKKKSSrO.",
  ".OKKOOOOOOOOKrO.",
  "..OOOOOOOOOOOO..",
  "...OPPPOOPPPO...",
  "...OPPPOOPPPO...",
  "..OWWWWOOWWWWO..",
  "..OOOOOOOOOOOO..",
];

const INTERN = [
  "................",
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OHHHHHHHHO...",
  "...OHHHHHHHHO...",
  "..OSSSSHHHHHhO..",
  "..OSOSSHHHHHhO..",
  ".OSSSSSSHHHHhO..",
  "...OSSSSSHHO....",
  "....OSSSSO......",
  "...ONNNNNNNNO...",
  "...ONNNNNNNnO...",
  "...ONNNNNNNnO...",
  "...ONNNNNNNnO...",
  "...ONNNNNNNnO...",
  "...ONNNNNNNnO...",
  "...ONNNNNNNnO...",
  "...OOOOOOOOOO...",
  "....OPPPPPPO....",
  "....OPPPPPPO....",
  "..OWWWWWWWWO....",
  "..OOOOOOOOOO....",
];
const MUG_HELD: Patch[] = [
  [5, 12, ["nnn"]],
  [5, 13, ["NNN", "NNN"]],
  [5, 15, ["nnn"]],
  [0, 12, ["OOOO ", "OWWOS", "OwwOS", "OOOO "]],
];
const MUG_SIP: Patch[] = [
  [4, 12, ["nnnn"]],
  [1, 6, ["OOOO", "OWWO", "OwwO", "OOOO"]],
];

export const coworkers: Art = {
  frames: {
    dev: dev(9, 9),
    "dev-type": dev(10, 8),
    sec: frame(SEC, PALETTE),
    "sec-blink": frame(SEC, PALETTE, [0, 5, ["..OKOSSSSSSOrO.."]]),
    intern: frame(INTERN, PALETTE, ...MUG_HELD),
    "intern-sip": frame(INTERN, PALETTE, ...MUG_SIP),
  },
  anchor: [8, 23],
};
