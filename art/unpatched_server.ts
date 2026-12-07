/** The Unpatched Server, pixelled by hand (ADR 0005): a yellowed beige tower whose front panel is an angry face. */
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#2a2218", // outline
  b: "#f0e6b8", // light plastic
  B: "#d8c88c", // plastic
  s: "#b0a064", // shade
  d: "#8a7a4c", // side, lit
  S: "#665a38", // side, dark
  r: "#78a4c8", // rim light
  Y: "#ffe040", // sticky note
  A: "#ffb020", // amber LED
  a: "#c05c10", // amber, dim
  w: "#fff4b0", // glint
  c: "#f4f4ee", // cobweb, drop
  G: "#40ff60", // HDD LED lit
  e: "#1c5a2c", // HDD LED off
  n: "#3a3a4c", // cable
  N: "#9090b0", // cable, lit
};

const BASE = [
  ".................OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO..",
  "..............OOObbbbbsbbbbbbbbbbbbbbbbbbbbbbbbbbbbbrSSSrO..",
  "............OObbbbbbbbbbbbbbbbbbbbsbbbbbbbbbsbbbbbSSSSSSrO..",
  ".........OOObbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbSSSSSSSSSrO..",
  ".......OObbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbddSSSSSSSSSrO..",
  "....OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOdddSSSSSSSSSrO..",
  "....ObbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbOdddSSSSSSSSSrO..",
  "....ObbbbbbsbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBsssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObbOOOOOOOOOOOOOOOOBOOOOOOOOOOOOOOOOBssOdddSSSSSSSSSrO..",
  "....ObbOssssssssssssssOBOsssssssssOOOOOOBssOdddSSSSSSSSSrO..",
  "....ObbOsOOOOOOOOOOOOsOBOsOOOOOOssOOeOOOBssOdddSSSSSSSSSrO..",
  "....ObbOssssssssssssssOBOsssssssssOOOOOOBssOdddSSSSSSSSSrO..",
  "....ObbOOOOOOOOOOOOOOOOBOOOOOOOOOOOOOOOOBssOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBBBBBBBBBBBBBBBBdBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....ObOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOsOdddSSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOdddSSSSSSSSSrO..",
  "....ObOddddddddddddddddddddddddddddddddddOsOdddSSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOdddSSSSSSSSSrO..",
  "....ObOddddddddddddddddddddddddddddddddddOsOdddSSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOdddSSSSSSSSSrO..",
  "....ObOdddddddddddddddddddddsddddddddddddOsOdddSSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOdddSSSSSSSSSrO..",
  "....ObOddddddddddddddddddddddddddddddddddOsOdddSSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOdddSSSSSSSSSrO..",
  "....ObOddddddddddddddddddddddddddddddddddOsOdddSSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOddddSSSSSSSSrO..",
  "....ObOddddddddddddddddddddddddddddddddddOsOddddSSSSSSSSrO..",
  "....ObOssssssssssssssssssssssssssssssssssOsOdddSSSSSSSSSrO..",
  "....ObOddddddddddddddddddddddddddddddddddOsOdddSSSSSSSSSrO..",
  "....ObOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOsOdddSSSSSSSSSrO..",
  "....ObbBBBBBBBBsBBBBBBBBBBBBBBBBBBBBBBBBBssOdddSSSSSSSSSrO..",
  "....OcbBBBOOOOsBBBBBBBBBBBBBBBBBBYYYYYYYYYsOdddSSSSSSSSSrO..",
  "....OcbBBBOBBBOBBOOOOOOOOOBBBBBBBYOOOOOOOYsOdddSSSSSSSSOOO..",
  "....OccBcBOBOBOBBBBBBBBBBBBBBBBBBYYYYYYYYYsOdddSSSSSSOO.....",
  "....OcbcBBOBBBOBBOOOOOOOOOBBBBBBBYOOOOOYYYsOdddSSSSSO.......",
  "....OcccssOOOOOdsssssssssssssssssYYYYYYYYasOdddOOOOO........",
  "....OccscssssdsssssssssssssssssssYYYYYYYaasOdOO....OO.......",
  "....OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO.......OOOOOOO.",
  ".....OOOOOONnOOOOOnNO......ONNNnOOOOnOOOOOOO..O......ONnONNO",
  ".....OSSSSSOO.....OOOOOOOOOnOOOO....OSSSSSSSOOnO.....OOO.OOO",
  ".....OOOOOO..........OOOOOOO.........OOOOOOOOOO.............",
];

const EYE_L_ANGRY: string[] = [
  "OO          ",
  "OOOO        ",
  "OOOOOOO    O",
  "OAwOOOOOO  O",
  "OwwOOOOOOOOO",
  "OAAOOAAOOOOO",
  "OAAOOAAAAOOO",
  "OAAAAAAAAAAO",
  "OaaaaaaaaaaO",
  "OOOOOOOOOOOO",
];

const EYE_R_ANGRY: string[] = [
  "          OO",
  "        OOOO",
  "O    OOOOOOO",
  "O wOOOOOOOAO",
  "OwwOOOOOAAAO",
  "OOOOOAOOAAAO",
  "OOOAAAOOAAAO",
  "OAAAAAAAAAAO",
  "OaaaaaaaaaaO",
  "OOOOOOOOOOOO",
];

const EYE_L_ANGRY_BLINK: string[] = [
  "OO          ",
  "OOOO        ",
  "  OOOOO     ",
  "    OOOOO   ",
  "       OOOOO",
  "OO       OOO",
  " aOO        ",
  "OOaaOOO     ",
  "  OOaaaOO   ",
  "    OOOaaOOO",
];

const EYE_R_ANGRY_BLINK: string[] = [
  "          OO",
  "        OOOO",
  "     OOOOO  ",
  "   OOOOO    ",
  "OOOOO       ",
  "OOO       OO",
  "        OOa ",
  "     OOOaaOO",
  "   OOaaaOO  ",
  "OOOaaOOO    ",
];

const EYE_L_WORRIED: string[] = [
  "          OO",
  "        OOOO",
  "O    OOOOOOO",
  "O wOOOOOOOAO",
  "OwwOOOOOAAAO",
  "OOOOOAAAAAAO",
  "OOOOOAAAAAAO",
  "OAAAAAAAAAAO",
  "OaaaaaaaaaaO",
  "OOOOOOOOOOOO",
];

const EYE_R_WORRIED: string[] = [
  "OO          ",
  "OOOO        ",
  "OOOOOOO    O",
  "OAwOOOOOO  O",
  "OwwAOOOOOOOO",
  "OAAAAAOOOOOO",
  "OAAAAAOOAOOO",
  "OAAAAAAAAAAO",
  "OaaaaaaaaaaO",
  "OOOOOOOOOOOO",
];

const EYE_L_WORRIED_BLINK: string[] = [
  "          OO",
  "        OOOO",
  "     OOOOO  ",
  "   OOOOO    ",
  "OOOOO       ",
  "OOO       OO",
  "        OOa ",
  "     OOOaaOO",
  "   OOaaaOO  ",
  "OOOaaOOO    ",
];

const EYE_R_WORRIED_BLINK: string[] = [
  "OO          ",
  "OOOO        ",
  "  OOOOO     ",
  "    OOOOO   ",
  "       OOOOO",
  "OO       OOO",
  " aOO        ",
  "OOaaOOO     ",
  "  OOaaaOO   ",
  "    OOOaaOOO",
];

const MOUTH_GRIN: string[] = [
  "                              ",
  "OO                          OO",
  "ObOOO                    OOObO",
  "ObbbbOOOO            OOOObbbOO",
  "OObOObbbbOOOOOOOOOOOObbbbbbOOO",
  "OOOOObbOObbbbbbbbbbbbbbOOOOOOO",
  "OOOOOOOOObbOObbOObbOOOOOOOOOOO",
  "OOOOOOOOOOOOOOOOOOOOOOOOOOOObO",
  "ObObbOOOOOOOOOOOOOOOOOOOOOObbO",
  "OObbbOObbOOOOOOOOOOOOOObbbbbOO",
  "  OOObbbbOObbOObbOObbbbbbOOO  ",
  "     OOOObbbbbbbbbbbbOOOO     ",
  "         OOOOOOOOOOOO         ",
  "                              ",
];

const MOUTH_WORRIED: string[] = [
  "         OOO   OOO            ",
  "     O   OOOOOOOOOOOOOOO      ",
  "   OOOOOOOOOOObOOOOObOOOO  O  ",
  "  OOOOOObOOOOOOOOOOOOOOOOOOOOO",
  "OObOOOOOOOOOOOOOOOOOOOOOOObOOO",
  "OOOOOOOOOOOOOOOOOOOOOOOOOOOOOO",
  "OOOOOOOOO   OOO   OOOOOOOOOOOO",
  "OOOOO OOO               OOOOOO",
  "OOO                      OO OO",
  "OO                            ",
  "                              ",
  "                              ",
  "                              ",
  "                              ",
];

const MOUTH_GLOAT: string[] = [
  "OO                          OO",
  "ObOOO                    OOObO",
  "ObbbbOOOO            OOOObbbOO",
  "OObOObbbbOOOOOOOOOOOObbbbbbOOO",
  "OOOOObbOObbbbbbbbbbbbbbOOOOOOO",
  "OaOOOOOOObbOObbOObbOOOOOOOOOaO",
  "OOaaaOOOOOOOOOOOOOOOOOOOOaaaOO",
  "OOOOOaaaaOOOOOOOOOOOOaaaaOOObO",
  "ObObbOOOOaaaaaaaaaaaaOOOOOObbO",
  "OObbbOObbOOOOOOOOOOOOOObbbbbOO",
  "  OOObbbbOObbOObbOObbbbbbOOO  ",
  "     OOOObbbbbbbbbbbbOOOO     ",
  "         OOOOOOOOOOOO         ",
  "                              ",
];

const FAN_0: string[] = [
  "   OOO   ",
  "  OsOsO  ",
  " OssOssO ",
  " sssOsss ",
  "OsssOsssO",
  "OsssOsssO",
  "OOOOOOOOO",
  "OsssOsssO",
  "OsssOsssO",
  " sssOsss ",
  " OssOssO ",
  "  OsOsO  ",
  "   OOO   ",
];

const FAN_1: string[] = [
  "   OOO   ",
  "  OsssO  ",
  " OsssssO ",
  " sOsssOs ",
  "OssOsOssO",
  "OssOsOssO",
  "OsssOsssO",
  "OssOsOssO",
  "OssOsOssO",
  " sOsssOs ",
  " OsssssO ",
  "  OsssO  ",
  "   OOO   ",
];

const SWEAT: string[] = ["  O  ", " OcO ", " OcrO", "OcrrO", "OrrrO", " OOO "];

type Mood = "" | "worried" | "gloat";

const eyes = (mood: Mood, blink: boolean): Patch[] => {
  const worried = mood === "worried";
  const left = worried ? (blink ? EYE_L_WORRIED_BLINK : EYE_L_WORRIED) : blink ? EYE_L_ANGRY_BLINK : EYE_L_ANGRY;
  const right = worried ? (blink ? EYE_R_WORRIED_BLINK : EYE_R_WORRIED) : blink ? EYE_R_ANGRY_BLINK : EYE_R_ANGRY;
  return [
    [8, 7, left],
    [28, 7, right],
  ];
};

const MOUTHS: Record<Mood, string[]> = { "": MOUTH_GRIN, worried: MOUTH_WORRIED, gloat: MOUTH_GLOAT };

const serverFrame = (hdd: boolean, mood: Mood, blink: boolean) =>
  frame(
    BASE,
    PALETTE,
    ...eyes(mood, blink),
    [9, 25, MOUTHS[mood]],
    [46, 17, hdd ? FAN_1 : FAN_0],
    [36, 20, [hdd ? "G" : "e"]],
    ...(mood === "worried" ? ([[48, 8, SWEAT]] as Patch[]) : []),
  );

const frames: Art["frames"] = {};
for (const mood of ["", "worried", "gloat"] as const) {
  for (const hdd of [false, true]) {
    for (const blink of [false, true]) {
      const name = `${hdd ? "hdd" : "rest"}${blink ? "-blink" : ""}`.replace("rest-blink", "blink");
      frames[mood ? `${mood}-${name}` : name] = serverFrame(hdd, mood, blink);
    }
  }
}

export const unpatchedServer: Art = { frames, anchor: [28, 50] };
