/** The SysAdmin, pixelled by hand: seated at a laptop on an office chair, seen from behind over his right shoulder (ADR 0005). */

import type { Grid } from "../tools/sheet";
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  K: "#22232c",
  k: "#14141c",
  R: "#33364a",
  H: "#626a82",
  r: "#5c7cb0",
  h: "#4a3426",
  g: "#2c1e16",
  j: "#6e4e38",
  W: "#f8f8f8",
  m: "#b8bcd0",
  v: "#6c7088",
  D: "#d70751",
  d: "#4a0a24",
  G: "#40e070",
  S: "#f0c098",
  s: "#c08860",
  b: "#90d8ff",
  B: "#3878c8",
  N: "#4a6090",
  n: "#2c3858",
};

const frameRows = (rows: string[], ...patches: Patch[]): string[] => {
  const out = rows.map((row) => [...row]);
  for (const [x, y, lines] of patches) {
    lines.forEach((line, dy) => {
      [...line].forEach((ch, dx) => {
        if (ch !== " " && ch !== ".") (out[y + dy] as string[])[x + dx] = ch === "_" ? "." : ch;
      });
    });
  }
  return out.map((row) => row.join(""));
};

const BASE_BODY = [
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "......................OOO.......................................",
  "....................OOOOOOOOO...................................",
  ".................OOOOOhhhOOOOOOO................................",
  "................OOOOhhhhhhhhhOOOO...............................",
  "...............OOhhjjjhhhhhhhhhhOO..............................",
  "..............OOhhhhhhhhjjhhhhhhhOO.............................",
  ".............OOhhhjjhhhhhhjhhjhhhhOO............................",
  ".............OOhhjhhhhhhhhghhhjhhhhOO...........................",
  ".............OOhhhhhhghhhghhhhhhhhhOO...........................",
  ".............OOhhhhhhghhhhhhhhhhhhhOO...........................",
  ".............OOhghhhhhghhhhSShhhhhhOO...........................",
  ".............OOhhhhhhhhhhhSSSShhhhhOO...........................",
  ".............OOhhghhhhhhhhSssSSSSSSOO...........................",
  ".............OOhhghhhhhhhhSssSSSSSSOO...........................",
  ".............OOhhhghhhhhhhSssSSSSSSOO...........................",
  "..............OOhhhhhhhhhhSSSSSSSSOO............................",
  "..............OOggggghhhhhhSSsSSSOO.............................",
  "...............OOgggghhhhhhhhhSSOO..............................",
  "................OOggghhhhhhhhhSOO........OOOOOOOOOOOOOO......m..",
  ".................OOOghhhhhhhhhOO........OKRRRRRRRRRRRRrO.m..m...",
  "..................OOOOOOOOOOOOOO........OKkkkkkkkkkkkkrOm...m...",
  "....................OOOOsSSSSSOO........OKkkkkkkkkkkkkrOm.......",
  "......................OOsSSSSSOO........OKkGGGGGkkkkkkrO.m..m...",
  "..............OOOOOOOOOOsSSSSSOO........OKkkkkkkkkkkkkrO...v....",
  "...........OOORRRRRRRRRRRRRRRRROO.......OKkGGGGGGGGkkkrO..vv....",
  ".........OOkkRRRRKKKKKKKKKKKKKKKrO......OKkkkkkkkkkkkkrO..v.v...",
  "........OkkRRRRKKKKKKKKKKKKKkRRRRRO.....OKkGGGGkkkkkkkrO.v......",
  ".......OkkKKKKKKDDDDDKKKKKKKkKKKKKRO....OKkkkkkkkkkkkkrO.v...v..",
  ".......OkkKKKKKDDdddDDKKKKKKkKKKKKKRO...OKkGGGGGGGkkkkrOOOOOO...",
  ".......OkkKKKKDDdKKKdDDKKKKKkKKKKKKKRO..OKkkkkkkkkkkkkrOmgggvO..",
  ".......OkkKKKKDdKDDDKDdKKKKKkkKKKKKKrO..OKkGGGGGGkkkkkrOWWWmmOO.",
  ".......OkkKKKKDdKDKDKDdKKKKKKkkKKKKKKRO.OKkGGkkkkkkkkkrOWWWmmvvO",
  ".......OkkKKKKDdKDKdDDKKKKKKKKkkKKKKKKROOKkOOOOOkkkkkkrOWWWmmOvO",
  ".......OkkKKKKDDdKDDKKKKKKKKKKKkKKKKKKKROkksSSSOkkkkkkkOWWWmmOvO",
  ".......OOOOOOOOOOOOOOOOOOOOOOOOOOKKKKKKHHHHSSSSOHHHHHHHHWWWmmvvO",
  ".....OOHHHHHHHHHHHHHHHHHHHHHHHHHHHKKKKKkkkkssssOkkkkkkkkWWWmmOO.",
  "....OHHHHHHHHHHHHHHHHHHHHHHHHHHHHHrkkKKKKKKrRRRRRRRRRRRRRRRRRrO.",
  "....OHHRRRRRRRkRRRRRRRRRRkRRRRRRRRrOOkkKKKKrKKKKKKKKKKKKKKKKKrO.",
  "....OHHRRRRRRRkRRRRRRRRRRkRRRRRRRkrO.OkkkkkrkkkkkkkkkkkkkkkkkrO.",
  "....OHHRRRRRRRkRRRRRRRRRRkRRRRRRRkrO..OOkKrOOOOOOOOOOOOOOOkKrO..",
  ".....OHHRRRRRRkRRRRRRRRRRkRRRRRRkrrOOOOOkKrO.............OkKrO..",
  ".....OHHRRRRRRkRRRRRRRRRRkRRRRRRkrKKKKKKrKrOOOOOOOOOOOOOOOkKrO..",
  "......OkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkrKrOkkkkkkkkkkkkkOkKrO..",
  ".......OkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkrKrOOOOOOOOOOOOOOOkKrO..",
  "........OOOOOOOOOOORKKKrOOOOOOOOOOOOOOOOkKrO.............OkKrO..",
  "...................OOOOO...............OkKrO.............OkKrO..",
  "...................ORRrO...............OkKrO.............OkKrO..",
  "...................ORRrO...............OkKrO.............OkKrO..",
  ".........OOOOOOOOOOORRrOOOOOOOOOOO.....OkKrO.............OkKrO..",
  "........ORRRRRRRRRRRRRrrrrrrrrrrrrO....OkKrO.............OkKrO..",
  "........OkrRRRRRRRRROkrRRRRRRRRRkrO....OkKrO.............OkKrO..",
  "........OkrOOOOkrOOOOkrOOOOkrOOOkrO....OkKrO.............OkKrO..",
  "........OKKO..OKKO..OKKO..OKKO.OKKO....OkKrO.............OkKrO..",
  ".........OO....OO....OO....OO...OO......OOO...............OOO...",
  "................................................................",
  "................................................................",
];

const LEGS: Patch = [
  24,
  53,
  [
    "ONNNNNNNNnnnnO.",
    "ONNNNrO_OnnnnO_",
    "ONNNNrO_OnnnnO_",
    "ONNNNrO_ORRRRRO",
    ".ONNNNrOOHHHHHO",
    "..ORRRRRRROOOOO",
    "..ORRRRRRRO....",
    "..OHHHHHHHO....",
    "..OOOOOOOOO....",
  ],
];
const BASE = frameRows(BASE_BODY, LEGS);

const STEAM1: Patch = [
  56,
  26,
  ["m   m.", "m.  .", ".m", ".  m", " .mm.", "  v.v", " v..", " v. .v", " .   v", "    v."],
];
const STEAM2: Patch = [
  56,
  26,
  [" m  m.", " . m.", ". mm.", ". m m", "    .", " v . v", "  .. v", " v.", "v.  v", "v.   ."],
];
const TYPE1: Patch = [45, 39, ["G"]];
const TYPE2: Patch = [
  28,
  32,
  [
    "     O",
    "kRRRRRO",
    " KKKKKRO",
    "      KRO",
    "       KRO",
    " k      KRO",
    "K k     KKRO",
    " K k     KKR    OOOOOG",
    "  K k     KKR  ksSSSO",
    "   Kkk     KK  k   SO",
    "     kk        HssssO",
    "      rkkk     kkkkk",
    "       OOOkk   Kr",
    "        .OKkkkkkr",
    "               k",
  ],
];
const WORRIED: Patch = [
  11,
  8,
  [
    "           ...",
    "         .........",
    "      .......O  .....",
    "     ......OOOOOOO  ..",
    "    ....OOOOO   OOOOO",
    "   ....OOOO  hh     OO",
    "  ....OOh jjj  h  h",
    "  ...OO        jj  h",
    "  ..OO   jj   h  j  j   h O     B",
    "  ..OO  j h      g   j  hhOO    b",
    "  ..OO     hg   gh      hhOO   BbB",
    "  ..OO      g  hhhh     hhOO   BbB",
    "  ..OOhg     g hhh  hhhhhhOO    B",
    "  ..OOh        hhS   hhhhhOO",
    "  ..OO hg      hhSss    SSOO",
    "   . O  g      hh ss   SSSOO",
    "   . Ohhh       h  s  SSSSOO",
    "    . Ohhh       SS  SSSSOO",
    "          gg      S sSSSOO",
    "        g gg       hhSSOO",
    "         ggghhhhhhhhhSOO       dddddddddddd",
    "      OOk  ghhhhhhhhhOO        dddddddddddd",
    "    OOkkRRR  OOOOOO  OO        dDDDDDdddddd",
    "    RRRRRRRRRROs   SSORO       dddddddddddd",
    "   kkKKKKKKKKKOsSSSSS KRO      dDDDDDDDDddd",
    "  KKKK        OsSSSSSOKrO      dddddddddddd",
    "KKKK              KKKKKKRO     dDDDDddddddd",
    "                  k    KrO     dddddddddddd",
    "                 Kk     KRO    dDDDDDDDdddd",
    "                 Kkk     r     dddddddddddd",
    "                 KKk     KRO   dDDDDDDddddd",
    "                  K k     r    dDDddddddddd",
    "                   K           d     dddddd",
    "                     k",
  ],
];
const WORRIED_TYPE1: Patch = [45, 39, ["D"]];
const WORRIED_TYPE2: Patch = [
  28,
  30,
  [
    "     RO",
    "     KRO",
    "      r",
    "      KRO",
    " k     KRO",
    "K      KrO",
    "  k     KRO",
    " K k    KKRO",
    "  Kk     KrO",
    "  K k    KKR    OOOOOD",
    "   Kkk    KKR  dsSSSO",
    "   KKk     KK  k   SO",
    "     kk        HssssO",
    "      rkkk     kkkkk",
    "       OOOkk   Kr",
    "        .OKkkkkkr",
    "               k",
  ],
];

/** A limb as a patch: a thick segment of sleeve (lit on top, shaded below) with a 1 px outline. */
const limb = (x0: number, y0: number, x1: number, y1: number, half: number): Patch => {
  const fill = new Set<string>();
  const minX = Math.floor(Math.min(x0, x1) - half - 1);
  const minY = Math.floor(Math.min(y0, y1) - half - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + half + 1);
  const maxY = Math.ceil(Math.max(y0, y1) + half + 1);
  const len2 = (x1 - x0) ** 2 + (y1 - y0) ** 2;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / len2));
      if (Math.hypot(x - (x0 + t * (x1 - x0)), y - (y0 + t * (y1 - y0))) <= half) fill.add(`${x},${y}`);
    }
  }
  const has = (x: number, y: number) => fill.has(`${x},${y}`);
  const rows: string[] = [];
  for (let y = minY; y <= maxY; y++) {
    let row = "";
    for (let x = minX; x <= maxX; x++) {
      if (has(x, y)) row += !has(x, y - 1) ? "R" : !has(x, y + 1) ? "k" : "K";
      else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) row += "O";
      else row += " ";
    }
    rows.push(row);
  }
  return [minX, minY, rows];
};

/** Only the pixels of `patch` that fall on transparent base pixels: the patch is drawn behind the figure. */
const behind = ([x, y, rows]: Patch): Patch => [
  x,
  y,
  rows.map((line, dy) => [...line].map((ch, dx) => (BASE[y + dy]?.[x + dx] === "." ? ch : " ")).join("")),
];

const MUG = ["OOOOOO...", "OmgggvO..", "OWWWmmOO.", "OWWWmmvvO", "OWWWmmOvO", "OWWWmmvvO", "OWWWmmOO.", "OOOOOO..."];

// the desk spot where the mug stood, and the hand that rested on the keyboard
const NO_MUG: Patch = [
  56,
  26,
  [
    ...Array(10).fill("........"),
    "........",
    "........",
    "........",
    "........",
    "........",
    "........",
    "HHHHHHHO",
    "kkkkkkkO",
  ],
];
const NO_HAND: Patch = [43, 40, ["kkkkk", "kkkkk", "HHHHH", "kkkkk"]];

const NO_ARM: Patch = [28, 34, Array.from({ length: 8 }, () => `O${".".repeat(11)}`)];
const SIP1: Patch[] = [
  NO_MUG,
  NO_HAND,
  limb(40, 40, 49, 37, 1.8),
  [54, 29, MUG],
  [50, 33, [" OOOOO", "OSSSSSO", "OSSSSsO", " OSSSO"]],
];
const SIP2: Patch[] = [
  NO_MUG,
  NO_HAND,
  NO_ARM,
  limb(31, 35, 44, 32, 2.2),
  limb(44, 32, 43, 27, 2),
  behind([
    36,
    16,
    ["OOOOOO...", "OmgggvO..", " OWWWmmOO.", " OWWWmmvvO", "  OWWWmmOvO", "  OWWWmmvvO", "   OWWWmmOO", "   OOOOOO.."],
  ]),
  [39, 24, [" OOOOO", "OSSSSSO", "OSSSSsO", " OSSSO"]],
];

const sysadminFrame = (...patches: Patch[]) => frame(BASE, PALETTE, ...patches);

const frames: Record<string, Grid> = {};
const STEAM: [string, Patch[]][] = [
  ["", []],
  ["-steam1", [STEAM1]],
  ["-steam2", [STEAM2]],
];
const POSES: [string, Patch[], Patch[]][] = [
  ["", [], []],
  ["type1", [TYPE1], [WORRIED_TYPE1]],
  ["type2", [TYPE2], [WORRIED_TYPE2]],
];
for (const [pose, calm, worried] of POSES) {
  for (const [steam, steamPatches] of STEAM) {
    const name = pose === "" ? (steam === "" ? "rest" : steam.slice(1)) : pose + steam;
    frames[name] = sysadminFrame(...calm, ...steamPatches);
    frames[`worried-${name}`] = sysadminFrame(WORRIED, ...worried, ...steamPatches);
  }
}

for (const [name, sip] of [
  ["sip1", SIP1],
  ["sip2", SIP2],
] as const) {
  frames[name] = sysadminFrame(...sip);
  frames[`worried-${name}`] = sysadminFrame(WORRIED, ...sip);
}

export const sysadmin: Art = { frames, anchor: [21, 60] };
