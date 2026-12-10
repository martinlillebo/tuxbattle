/** Tux as an overworld walking sprite, pixelled by hand (ADR 0005). Facing right is the `left-*` frames mirrored at runtime. */
import { type Art, frame } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  K: "#20212c",
  R: "#3e4258",
  H: "#5e6680",
  r: "#5c6c90",
  c: "#4a4e68",
  W: "#f8f8f8",
  w: "#c4c8d8",
  Y: "#f8d048",
  y: "#f0a020",
};

const BLANK = "................";

const DOWN = [
  "....OOOOOOOO....",
  "..OORRKKKKKKOO..",
  ".OKRRKKKKKKKKrO.",
  ".OKKWWKKKKWWKrO.",
  ".OKKWOKKKKOWKrO.",
  ".OKKKKYYYYKKKrO.",
  ".OKKKyyyyyyKKrO.",
  "..OKKWWWWWWKKrO.",
  ".OKKWWWWWWWWKrO.",
  ".OKKWWWWWWWWKrO.",
  ".OKKWWWWWWWWKrO.",
  ".OKKWWWWWWWWKrO.",
  ".OKKwWWWWWWwKrO.",
  ".OKKwWWWWWWwKrO.",
  "..OKKwWWWWwKKrO.",
  "..OOKKwwwwKKrOO.",
  "...OOKKKKKKOO...",
];

const UP = [
  "....OOOOOOOO....",
  "..OORRKKKKKKOO..",
  ".OKRRKKKKKKKKrO.",
  ".OKKKKKKKKKKKrO.",
  ".OKKKKKKKKKKKrO.",
  ".OKKKKKKKKKKKrO.",
  ".OKKKKKKKKKKKrO.",
  "..OKKKKKKKKKKrO.",
  ".OKcKKKKKKKKcrO.",
  ".OKcKKKKKKKKcrO.",
  ".OKcKKKKKKKKcrO.",
  ".OKcKKKKKKKKcrO.",
  ".OKcKKKKKKKKcrO.",
  ".OKcKKKKKKKKcrO.",
  "..OKKKKKKKKKKrO.",
  "..OOKKKKKKKKrOO.",
  "...OOKKKKKKOO...",
];

const LEFT = [
  ".....OOOOOOO....",
  "...OORRKKKKKOO..",
  "..ORRHKKKKKKKrO.",
  ".OKWWKKKKKKKKrO.",
  ".OKOWKKKKKKKKrO.",
  "YYYYYKKKKKKKKrO.",
  "yyyyyKKKKKKKKrO.",
  "..OWWKKKKKKKKrO.",
  ".OWWWKKKKKKKKrO.",
  ".OWWWWKKKKKKKrO.",
  ".OWWWWccKKKKKrO.",
  ".OWWWWcKKKKKKrO.",
  ".OWWWwcKKKKKKrO.",
  ".OWWWwKKKKKKKrO.",
  "..OWWwKKKKKKKrO.",
  "..OOwwKKKKKKrOO.",
  "...OOKKKKKKOO...",
];

const FRONT_STAND = ["..OYYYYO.OYYYYO.", "..OyyyyO.OyyyyO.", "..OOOOOO.OOOOOO."];
const FRONT_STEP1 = ["..OYYYYO.OYYYYO.", "..OyyyyO.OOOOOO.", "..OOOOOO........"];
const FRONT_STEP2 = ["..OYYYYO.OYYYYO.", "..OOOOOO.OyyyyO.", ".........OOOOOO."];
const SIDE_STAND = ["..OYYYYYYYYO....", "..OyyyyyyyyO....", "..OOOOOOOOOO...."];
const SIDE_STEP1 = [".OYYYYYYO.OYYO..", ".OyyyyyyO.OOOO..", ".OOOOOOOO......."];
const SIDE_STEP2 = ["....OYYO..OYYYYO", "....OOOO..OyyyyO", "..........OOOOOO"];

const pose = (body: string[], feet: string[], bob: boolean) =>
  frame(bob ? [BLANK, BLANK, ...body.filter((_, i) => i !== 11), ...feet] : [BLANK, ...body, ...feet], PALETTE);

export const tuxWalk: Art = {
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
