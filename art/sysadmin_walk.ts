/** The SysAdmin as an overworld walking sprite, pixelled by hand (ADR 0005). Facing right is the `left-*` frames mirrored at runtime. */
import { type Art, frame } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  K: "#22232c",
  R: "#33364a",
  r: "#5c7cb0",
  h: "#4a3426",
  g: "#2c1e16",
  j: "#6e4e38",
  S: "#f0c098",
  s: "#c08860",
  D: "#d70751",
  N: "#4a6090",
  k: "#14141c",
};

const BLANK = "................";

const DOWN = [
  ".....OOOOOO.....",
  "...OhhjjhhhhO...",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhSSSSSSSShO..",
  "..OSSOSSSSOSSO..",
  "..OSSOSSSSOSSO..",
  "..OSSSSSSSSSsO..",
  "...OsSSSSSSsO...",
  "....OOSSSSOO....",
  "..OOKKKKKKKKOO..",
  ".OKKRKKKKKKRKrO.",
  ".OKKRKKKKKKRKrO.",
  ".OKKRKKKKKKRKrO.",
  ".OSSRKKKKKKRSsO.",
  "..OOKKKKKKKKOO..",
  "...ONNNOONNNO...",
];

const UP = [
  ".....OOOOOO.....",
  "...OhhjjhhhhO...",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OShhhhhhhhSO..",
  "..OShhhhhhhhSO..",
  "..OhhhhhhhhhhO..",
  "...OhhggggggO...",
  "....OOSSSSOO....",
  "..OOKKKKKKKKOO..",
  ".OKKRKKKKKKRKrO.",
  ".OKKRKKDDKKRKrO.",
  ".OKKRKDKKDKRKrO.",
  ".OSSRKDKDKKRSsO.",
  "..OOKKKKKKKKOO..",
  "...ONNNOONNNO...",
];

const LEFT = [
  "....OOOOOOO.....",
  "...OhjjhhhhhO...",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhhSSShhhhhO..",
  ".OSSOSShhhhhhO..",
  ".OSSOSShhhhhhO..",
  "OSSSSSShhhhhhO..",
  ".OSSsssSShhhhO..",
  "....OOSSSSOO....",
  "..OOKKKKKKKKOO..",
  ".OKKKKKKKKKKKrO.",
  ".OKKKKRKKKKKKrO.",
  ".OKKKKRKKKKKKrO.",
  ".OKKKKSsKKKKKrO.",
  "..OOKKKKKKKKOO..",
  "....ONNNNNNO....",
];

const FRONT_STAND = ["..ONNNNO.ONNNNO.", "..OkkkkO.OkkkkO.", "..OOOOOO.OOOOOO."];
const FRONT_STEP1 = ["..ONNNNO.ONNNNO.", "..OkkkkO.OOOOOO.", "..OOOOOO........"];
const FRONT_STEP2 = ["..ONNNNO.ONNNNO.", "..OOOOOO.OkkkkO.", ".........OOOOOO."];
const SIDE_STAND = ["...ONNNNNNO.....", "..OkkkkkkkkO....", "..OOOOOOOOOO...."];
const SIDE_STEP1 = [".ONNNNNNO.ONNO..", ".OkkkkkkO.OOOO..", ".OOOOOOOO......."];
const SIDE_STEP2 = ["....ONNO..ONNNNO", "....OOOO..OkkkkO", "..........OOOOOO"];

const pose = (body: string[], feet: string[], bob: boolean) =>
  frame(bob ? [BLANK, BLANK, ...body.filter((_, i) => i !== 11), ...feet] : [BLANK, ...body, ...feet], PALETTE);

export const sysadminWalk: Art = {
  frames: {
    down: pose(DOWN, FRONT_STAND, false),
    "down-step1": pose(DOWN, FRONT_STEP1, true),
    "down-step2": pose(DOWN, FRONT_STEP2, true),
    up: pose(UP, FRONT_STAND, false),
    "up-step1": pose(UP, FRONT_STEP1, true),
    "up-step2": pose(UP, FRONT_STEP2, true),
    left: pose(LEFT, SIDE_STAND, false),
    "left-step1": pose(LEFT, SIDE_STEP1, true),
    "left-step2": pose(LEFT, SIDE_STEP2, true),
  },
  anchor: [8, 22],
};
