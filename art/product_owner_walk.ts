/** The Product Owner as an overworld walking sprite, pixelled by hand (ADR 0005). Facing right is the `left-*` frames mirrored at runtime. */
import { type Art, frame } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  h: "#6a4a2a",
  H: "#9c7240",
  S: "#f0c098",
  s: "#c08860",
  k: "#20212c",
  n: "#26345a",
  N: "#3a4c7e",
  u: "#8c90a0",
  U: "#b4b8c8",
  D: "#d70751",
  W: "#f8f8f8",
  p: "#3c3e4c",
  P: "#555868",
  K: "#14141c",
};

const BLANK = "................";

const DOWN = [
  "....OOOOOOOO....",
  "...OHHHHhhhhO...",
  "..OHHHhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OSSSSSSSSSSO..",
  "..OSSkSSSSkSSO..",
  "..OSSkSSSSkSSO..",
  "..OSSSSssSSSSO..",
  "...OOSSSSSSOO...",
  "..OnnDuuuuDnnO..",
  ".OnNnnDuuDnnnnO.",
  ".OnNnnuDDunnnnO.",
  ".OnNnnuWWunnnnO.",
  ".OnNnnnWWnnnnnO.",
  ".OSSOnnnnnnOSSO.",
  "..OppppppppppO..",
  "...OPpppppppO...",
];

const UP = [
  "....OOOOOOOO....",
  "...OHhhhhhhhO...",
  "..OHHHhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "..OhhhhhhhhhhO..",
  "...OOhhhhhhOO...",
  "..OnnuUUUUunnO..",
  ".OnNnnuuuuunnnO.",
  ".OnNnnnnnnnnnnO.",
  ".OnNnnnnnnnnnnO.",
  ".OnNnnnnnnnnnnO.",
  ".OSSOnnnnnnOSSO.",
  "..OppppppppppO..",
  "...OPpppppppO...",
];

const LEFT = [
  ".....OOOOOOO....",
  "...OOHHhhhhhO...",
  "..OHHHhhhhhhhO..",
  "..OHHhhhhhhhhO..",
  ".OSSShhhhhhhhhO.",
  ".OSkSShhhhhhhhO.",
  "OSSSSSshhhhhhhO.",
  ".OSSSsshhhhhhO..",
  "..OOSSSuuhhOO...",
  "..OnnnuuUnnnnO..",
  ".OnnnDuuuunnnnO.",
  ".OnnnDuunnnnnnO.",
  ".OnnnWWnnSnnnnO.",
  ".OnnnWWnnSnnnnO.",
  ".OnnnnnnnnSnnnO.",
  "..OppppppppppO..",
  "...OPpppppppO...",
];

const FRONT_STAND = ["...OpppOOpppO...", "...OKKKOOKKKO...", "...OOOOO.OOOOO.."];
const FRONT_STEP1 = ["...OpppOOKKKO...", "...OKKKOOOOOO...", "...OOOOO........"];
const FRONT_STEP2 = ["...OKKKOOpppO...", "...OOOOOOKKKO...", ".........OOOOO.."];
const SIDE_STAND = ["...OppppppppO...", "...OKKKKKKKKO...", "...OOOOOOOOOO..."];
const SIDE_STEP1 = ["..OpppOOppppO...", "..OKKKKOOKKKO...", "..OOOOOO.OOOO..."];
const SIDE_STEP2 = ["...OpppOOpppO...", "...OKKKOOOKKKO..", "...OOOOO.OOOOO.."];

const pose = (body: string[], feet: string[], bob: boolean) =>
  frame(bob ? [BLANK, BLANK, ...body.filter((_, i) => i !== 12), ...feet] : [BLANK, ...body, ...feet], PALETTE);

export const productOwnerWalk: Art = {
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
