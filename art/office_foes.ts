/** The five Opponents as small overworld sprites, shrunk from their battle art (ADR 0005); one canvas, two idle frames each. */
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#101018",
  W: "#f8f8f8",
  Y: "#ffe040",
  A: "#ffa020",
  R: "#e03838",
  q: "#7c1020",
  g: "#35b043",
  G: "#8cea6a",
  D: "#1f7f36",
  V: "#8f6cff",
  d: "#5638c0",
  v: "#c9b8ff",
  K: "#2a2d40",
  k: "#5a5e78",
  P: "#efe2b8",
  s: "#b0a064",
};

const WIDTH = 16;
const HEIGHT = 24;

function put(canvas: string[][], rows: readonly string[], x: number, y: number, ghost = false): void {
  rows.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch === ".") return;
      if (ghost && (dx + dy) % 2 !== 0) return;
      (canvas[y + dy] as string[])[x + dx] = ghost ? "v" : ch;
    });
  });
}

/** `sprite` with `patches` drawn over it, bottom-aligned and centred on the shared canvas (`shift`: extra pixels right). */
function pose(sprite: readonly string[], patches: Patch[] = [], shift = 0, ghostDx?: number): ReturnType<typeof frame> {
  const w = sprite[0]?.length ?? 0;
  const local = sprite.map((row) => [...row]);
  for (const [px, py, lines] of patches) {
    lines.forEach((line, dy) => {
      [...line].forEach((ch, dx) => {
        if (ch !== " ") (local[py + dy] as string[])[px + dx] = ch;
      });
    });
  }
  const rows = local.map((row) => row.join(""));
  const canvas = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => "."));
  const x = ((WIDTH - w) >> 1) + shift;
  const y = HEIGHT - rows.length;
  if (ghostDx !== undefined) put(canvas, rows, x + ghostDx, y, true);
  put(canvas, rows, x, y);
  return frame(
    canvas.map((row) => row.join("")),
    PALETTE,
  );
}

const BUG = [
  "....OOOOOO....",
  "..OOGGGgggOO..",
  ".OGGggggggggO.",
  ".OGgggDDggggO.",
  ".OGgggDDggDDO.",
  ".ODgggDDgggDO.",
  ".ODDggDDggDDO.",
  "..OODDDDDDOO..",
  "..OWODDDDOWO..",
  "..OOWDDDDWOO..",
  "...OOOOOOOO...",
];
const bugLegs = (rows: number[]): Patch[] =>
  rows.flatMap((r): Patch[] => [
    [0, r, ["O"]],
    [13, r, ["O"]],
  ]);

const HEIS = [
  "...OOOOO...",
  ".OOVVVVVOO.",
  ".OVVVVVVVO.",
  "OVWVVVWVVVO",
  "OWVWVWVWVWO",
  "OVVVWVVVWVO",
  "OdVVVVVVVdO",
  ".OddVVVddO.",
  "..OWOdOWO..",
  "...OOOOO...",
];

const BOMB = [
  "..............",
  "........s.....",
  ".......ss.....",
  "....OOOOOO....",
  "..OOKKKKKKOO..",
  ".OKkkKKKKKKKO.",
  "OKkKKKKKKKKKKO",
  "OKKOOKKKKOOKKO",
  "OKKKWRKKRWKKKO",
  "OKKKRRKKRRKKKO",
  "OKKKKKKKKKKKKO",
  "OKOOOOOOOOOOKO",
  "OKOWWOWWOWWOKO",
  ".OKOOOOOOOOKO.",
  "..OOKKKKKKOO..",
  "....OOOOOO....",
];

const CERT = [
  "OOOOOOOOO...",
  "OWWWWWWWsO..",
  "OWPPPPPPssO.",
  "OWPPPPPPPPPO",
  "OWPssssssPPO",
  "OWPOOPPOOPPO",
  "OWPWOPPWOPPO",
  "OWPRRRRRRRPO",
  "OWPPPPPPPPPO",
  "OWPPqRRqPPPO",
  "OWPqRRRRqPPO",
  "OWPPqRRqPPPO",
  "OWPPPPPPPPPO",
  "OOOOOOOOOOOO",
  "............",
  "............",
];

const SERVER = [
  "OOOOOOOOOOOOOO",
  "OPPPPPPPPPPPsO",
  "OPOOOOOOOOOOsO",
  "OPPPPPPPPPPPsO",
  "OPPPPPPPPPPPsO",
  "OPOOPPPPPPOOsO",
  "OPPPOPPPPOPPsO",
  "OPOOOOPPOOOOsO",
  "OPOAAOPPOAAOsO",
  "OPOAAOPPOAAOsO",
  "OPOOOOPPOOOOsO",
  "OPPPPPPPPPPPsO",
  "OPOOPPPPPPOOsO",
  "OPPOOOOOOOOPsO",
  "OPPOPOPOPOPPsO",
  "OPPOOOOOOOOPsO",
  "OPPPPPPPPPPPsO",
  "OPPPOOOOOOPPsO",
  "OPPPPPPPPPPPsO",
  "OPPPPPPPPPPPsO",
  "OPPPPPPPPPPPsO",
  "OPPPPPPPPPPPsO",
  "OssssssssssssO",
  ".OOOO....OOOO.",
];
const NOTE: Patch = [8, 18, ["YYYY", "YssY", "YYYY"]];

export const officeFoes: Art = {
  frames: {
    bug: pose(BUG, bugLegs([2, 4, 6])),
    "bug-2": pose(BUG, bugLegs([3, 5, 7])),
    heisenbug: pose(HEIS),
    "heisenbug-2": pose(HEIS, [], 1, -3),
    fork_bomb: pose(BOMB, [[7, 0, ["AYA"]]]),
    "fork_bomb-2": pose(BOMB, [[8, 0, ["YA"]]]),
    expired_cert: pose(CERT, [
      [3, 14, ["RR..RR"]],
      [3, 15, ["qq..qq"]],
    ]),
    "expired_cert-2": pose(CERT, [
      [4, 14, ["RR.RR"]],
      [4, 15, ["qq.qq"]],
    ]),
    unpatched_server: pose(SERVER, [NOTE, [3, 19, ["A"]]]),
    "unpatched_server-2": pose(SERVER, [NOTE]),
  },
  anchor: [8, 25],
};
