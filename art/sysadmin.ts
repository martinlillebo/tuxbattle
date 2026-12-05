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
};

const BASE = [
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

export const sysadmin: Art = { frames, anchor: [21, 60] };
