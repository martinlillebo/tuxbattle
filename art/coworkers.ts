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

const SEC_UP = SEC.map((row, y) => {
  if (y >= 4 && y <= 8) return "..OKKKKKKKKKrO..";
  if (y >= 9 && y <= 13) return row.replace(/[YWB]/g, "K");
  return row;
});
const SEC_LEFT = SEC.map((row, y) => {
  const r = [...row];
  if (y === 9) {
    r[6] = "K";
    r[9] = "K";
    return r.join("");
  }
  if (y >= 10 && y <= 13) {
    r[7] = "K";
    r[8] = "K";
    if (y <= 11) r[3] = "Y";
    return r.join("");
  }
  return (
    {
      4: "..OKKKKKKKKKrO..",
      5: "..OSSKKKKKKKrO..",
      6: "..OSOKKKKKKKrO..",
      7: "..OSSKKKKKKKrO..",
      8: "..OKOSSKKKKOKrO.",
    }[y] ?? row
  );
});
const INTERN_UP = INTERN.map((row, y) => {
  if (y >= 5 && y <= 7) return "...OHHHHHHHHhO..";
  if (y === 8) return "...OHHHHHHHHO...";
  return row;
}).map((r) => r.slice(0, 16));
const INTERN_DOWN = INTERN.map(
  (row, y) =>
    ({
      5: "...OHSSSSSSHO...",
      6: "...OSSOSSOSSO...",
      7: "...OSSSSSSSSO...",
      8: "....OSSSSSSO....",
      9: "....OOSSSSOO....",
    })[y] ?? row,
);
const MUG_FRONT: Patch[] = [
  [6, 12, ["OOOO", "OWWO", "OwwO", "OOOO"]],
  [5, 13, ["S"]],
  [5, 14, ["S"]],
  [10, 13, ["S"]],
  [10, 14, ["S"]],
];

export const coworkers: Art = {
  frames: {
    dev: dev(9, 9),
    "dev-type": dev(10, 8),
    sec: frame(SEC, PALETTE),
    "sec-blink": frame(SEC, PALETTE, [0, 5, ["..OKOSSSSSSOrO.."]]),
    intern: frame(INTERN, PALETTE, ...MUG_HELD),
    "intern-sip": frame(INTERN, PALETTE, ...MUG_SIP),
    "sec-up": frame(SEC_UP, PALETTE),
    "sec-left": frame(SEC_LEFT, PALETTE),
    "intern-up": frame(INTERN_UP, PALETTE, ...MUG_HELD),
    "intern-down": frame(INTERN_DOWN, PALETTE, ...MUG_FRONT),
  },
  anchor: [8, 23],
};
