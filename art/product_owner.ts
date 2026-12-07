/** The Product Owner, pixelled by hand: standing at his Kanban board, seen from behind over his right shoulder (ADR 0005). */

import type { Grid } from "../tools/sheet";
import { type Art, frame, type Patch } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  h: "#6a4a2a",
  H: "#9c7240",
  g: "#3a2818",
  S: "#f0c098",
  s: "#c08860",
  n: "#26345a",
  N: "#3a4c7e",
  p: "#20202c",
  B: "#4a86c8",
  u: "#8c90a0",
  U: "#b4b8c8",
  v: "#5c6074",
  D: "#d70751",
  W: "#f8f8f8",
  G: "#40b868",
  e: "#2c8848",
  Y: "#ffe060",
  y: "#c09820",
  M: "#ff80b8",
  m: "#b83060",
  b: "#90d8ff",
};

const WIDTH = 60;

/** The board, rows y = 8..53, each starting at x = 29. */
const BOARD = [
  "OOOOOOOOOOOOOOO",
  "OUUUUUUUUUUUUUUOOOOOOOOOOOOOO",
  "OuuuuuuuuuuuuuuUUUUUUUUUUUUUO",
  "OUuWWWWWWWWWWWWuuuuuuuuuuuuvO",
  "OUuuuuuuuUBBBBBBBUGGGGGGGuvO",
  "OUuuWWuWWuUBWWBWBBUGWWGWWGuvO",
  "OUuuuuuuuUBBBBBBBUGGGGGGGuvO",
  ...Array.from({ length: 22 }, () => "OUuWWWWWWWUWWWWWWWUWWWWWWWuvO"),
  "OUUUUUUUUUUUUUUUUUUUUUUUUUuvO",
  "Ouuuuuuuuuuuuuuuuuuuuuuuuuuuv",
  "   OvDDvBBvWvvvvvvvvvvvvvO",
  "   OOOOOOOOOOOOOOOOOOOOOOO",
  "     OUuO           OUuO",
  "     OUuO           OUuO",
  "     OUuO           OUuO",
  "     OUuO           OUuO",
  "     OUuOOOOOOOOOOOOOOUuO",
  "     OUuOuuuuuuuuuuuuOUuO",
  "     OUuOOOOOOOOOOOOOOUuO",
  "     OUuO           OUuO",
  "     OUuO           OUuO",
  "     OUuO           OUuO",
  "     OvvO           OvvO",
  "    OvUUvO         OvUUvO",
  "     OOOO           OOOO",
];

/** The man, rows y = 0..53, each starting at the x in its first column (leading spaces). */
const MAN = [
  "           OOO  OOO",
  "         OhhhhOOhhhhO",
  "       OhHHhgHhhhHhhhhO",
  "      OhHHhhgHHhhhhhHhO",
  "      OhHhhhhgHhhhhhhhO",
  "      OhhhhhhhgHhhhhhhO",
  "      OhhhhhhhhghhhhhhO",
  "      OghhhhhhhOOOhhhhO",
  "      OghhhhhhOSSshSSSO",
  "      OgghhhhhOSssSSSSSO",
  "      OgghhhhhOSSsSSSsO",
  "      OggghhhhgOsSSSsO",
  "       OgggggggSSSSSsO",
  "         OgSSSSSsO",
  "         OSSSSSssO",
  "        OUUUUUUUUUDDO",
  "      OUUUUUUuuuuuuDDO",
  "       OUUUUUUuuuuuuDNNNO",
  "     ONNNUUUUUuuuuuuDNNnBO",
  "    ONNNNUUUUUuuuuuuDNNNnBO",
  "   ONNnpNNNvvvvvvnnnpNNnnBO",
  "   ONNnpNNNnnnnnnnnnpNNnnBO",
  "   ONNnpNNNnnnnnnnnnpNNnnBO",
  "   ONNnpNNNnnnnnnnnnpNNnnBO",
  "   ONNnpNNNnnnnnnnnnpNNnnBO",
  "   ONNnpNNNnnnnnnnnnpNNnnBO",
  "   ONNnpNNNnnnnnnnnnpNNnnBO",
  "   ONNnppNNNnnnnnnnppNNnnBO",
  "   ONNnppNNNnnpnnnnppNNnnBO",
  "   ONNnppNNNnnpnnnnppNNnnBO",
  "   ONNnppNNNnnpnnnnpppNNnnBO",
  "   OUUuppNNNnnpnnnnpppUUuvBO",
  "   OSSsppNNNnnpnnnnpppOSSSsO",
  "   OSSsppNNNnnpnnnnpppOSSssO",
  "   OOOOppNNNnnpnnnnpppOOOOOO",
  "       ONNNnnnpnnnnnO",
  "      ONNNNnnnpnnnnnnO",
  "      OppppppppppppppO",
  "       OvvpppppppppBO",
  "       OvvpppppppppBO",
  "       OvvpppppppppBO",
  "       OvvpppppppppBO",
  "       OvvpppppppppBO",
  "       OvvpppOOppppBO",
  "       OvvpppOOppppBO",
  "       OvvpppOOppppBO",
  "       OvvpppOOppppBO",
  "       OvvpppOOppppBO",
  "       OvvpppOOppppBO",
  "       OvvpppOOppppBO",
  "       OhhgggOOhhgggO",
  "      OhhgggOOhhgggggO",
  "      OggggggOOgggggggO",
  "      OOOOOOOOOOOOOOOOO",
];

const overlay = (rows: string[][], x: number, y: number, lines: string[]) => {
  lines.forEach((line, dy) => {
    [...line].forEach((ch, dx) => {
      if (ch !== " ") (rows[y + dy] as string[])[x + dx] = ch;
    });
  });
};

const BASE: string[] = (() => {
  const rows = Array.from({ length: 56 }, () => Array<string>(WIDTH).fill("."));
  overlay(rows, 29, 8, BOARD);
  overlay(rows, 0, 0, MAN);
  return rows.map((row) => row.join(""));
})();

const COLUMNS = [33, 41, 49];
const SLOTS = [17, 23, 29];

const note = (x: number, y: number, body: string, curl: string): Patch => [
  x,
  y,
  [body.repeat(5), body.repeat(5), body.repeat(5), body.repeat(5), curl.repeat(5)],
];
const CURL: Record<string, string> = { Y: "y", G: "e", b: "b", M: "m", D: "m" };
const paint = (kind: string) => (x: number, y: number) =>
  note(x, y, kind, CURL[kind] === "b" ? "B" : (CURL[kind] as string));
const yellow = paint("Y");
const pink = paint("M");
const red = paint("D");

/** The loose stickies (yellow, green, cyan); the pink one's slot (the middle row) is empty. */
const LOOSE: [number, number, string][] = [
  [COLUMNS[0] as number, SLOTS[0] as number, "Y"],
  [COLUMNS[0] as number, SLOTS[2] as number, "G"],
  [COLUMNS[1] as number, SLOTS[0] as number, "b"],
  [COLUMNS[1] as number, SLOTS[2] as number, "Y"],
  [COLUMNS[2] as number, SLOTS[0] as number, "G"],
  [COLUMNS[2] as number, SLOTS[2] as number, "b"],
];
const FRESH: [number, number] = [COLUMNS[0] as number, SLOTS[1] as number];

const WORRIED_HEAD = (): Patch[] => [
  [5, 0, Array.from({ length: 15 }, () => ".".repeat(20))],
  [5, 16, ["ONNN", "ONNN"]],
  [21, 15, ["NNO", "NNNO"]],
  [1, 2, MAN.slice(0, 15)],
  [25, 5, [" b ", "bbb", "bbb", " b "]],
];

const CLEAR_ARM: Patch = [21, 21, Array.from({ length: 14 }, () => ".......")];
const FALLEN: Patch = [40, 52, ["DDDDD", "mmmmm"]];
const GONE: Patch = [49, 29, Array.from({ length: 5 }, () => "WWWWW")];

/** The right arm reaching to the board, the pink sticky pinched in the hand; `reach` is the sleeve's length. */
const arm = (reach: number): Patch[] => {
  const sleeve = (ch: string) => ch.repeat(reach);
  const hx = 22 + reach + 1;
  return [
    CLEAR_ARM,
    [22, 20, ["O".repeat(reach + 1)]],
    [22, 21, [sleeve("N")]],
    [22, 22, [sleeve("N")]],
    [22, 23, [sleeve("n")]],
    [22, 24, [sleeve("n")]],
    [22, 25, ["O".repeat(reach + 1)]],
    [22 + reach, 21, ["U", "U", "u", "v"]],
    [hx, 20, ["OOOO", "SSSS", "SSSS", "SSsS", "ssss", "OOOO"]],
    pink(hx + 3, 20),
    [hx + 3, 21, ["S", "S", "S"]],
  ];
};

const POSES: [name: string, fresh: boolean, patches: Patch[]][] = [
  ["rest", false, [pink(COLUMNS[0] as number, SLOTS[1] as number)]],
  ["move1", false, arm(12)],
  ["rest2", true, [pink(COLUMNS[1] as number, SLOTS[1] as number)]],
  ["move2", true, arm(20)],
  ["rest3", true, [pink(COLUMNS[2] as number, SLOTS[1] as number)]],
];

const looseNotes = (kind?: string): Patch[] => LOOSE.map(([x, y, k]) => paint(kind ?? k)(x, y));

const frames: Record<string, Grid> = {};
for (const [name, fresh, patches] of POSES) {
  frames[name] = frame(BASE, PALETTE, ...looseNotes(), ...(fresh ? [yellow(...FRESH)] : []), ...patches);
  frames[`worried-${name}`] = frame(
    BASE,
    PALETTE,
    ...looseNotes("D"),
    ...(fresh ? [red(...FRESH)] : []),
    GONE,
    FALLEN,
    ...patches,
    ...WORRIED_HEAD(),
  );
}

export const productOwner: Art = { frames, anchor: [14, 54] };
