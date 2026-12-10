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
function pose(
  sprite: readonly string[],
  patches: Patch[] = [],
  shift = 0,
  ghostDx?: number,
  lift = 0,
): ReturnType<typeof frame> {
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
  const y = HEIGHT - rows.length - lift;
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

const BUG_UP = [...BUG.slice(0, 7), "..OODDDDDDOO..", "..ODDDDDDDDO..", "..OODDDDDDOO..", "...OOOOOOOO..."];
const BUG_LEFT = [
  "....OOOOOO....",
  "..OOGGGgggOO..",
  ".OGGggggggggO.",
  ".OGgggDDggggO.",
  "OOGgggDDggDDO.",
  "OWOgggDDgggDO.",
  "OWWDgggDDggDDO",
  ".OODDDDDDDDOO.",
  "..OWODDDDDDO..",
  "..OOOODDDDOO..",
  "....OOOOOOO...",
];
const BUG_LEFT_FIX = BUG_LEFT.map((r) => r.padEnd(14, ".").slice(0, 14));

const HEIS_UP = [
  "...OOOOO...",
  ".OOVVVVVOO.",
  ".OVvvVVVVO.",
  "OVvVVVVVVVO",
  "OVVVdVVVdVO",
  "OVVVVdVdVVO",
  "OdVVVVVVVdO",
  ".OddVVVddO.",
  "..OWOdOWO..",
  "...OOOOO...",
];
const HEIS_LEFT = [
  "...OOOOO...",
  ".OOVVVVVOO.",
  ".OVVVVVVVO.",
  "OVWVVVVVVVO",
  "OWVWVVVVVVO",
  "OVVVWVVVVVO",
  "OdVVVVVVVdO",
  ".OddVVVddO.",
  "..OWOdOWO..",
  "...OOOOO...",
];

const BOMB_UP = [
  ...BOMB.slice(0, 7),
  ...Array.from({ length: 6 }, (_, i) => (i === 2 ? "OKKKKKKKkKKKKO" : "OKKKKKKKKKKKKO")),
  ...BOMB.slice(13),
];
BOMB_UP[6] = "OKkKKKKKKKKKKO";
BOMB_UP[10] = "OKKKKKkkkkKKKO";
BOMB_UP[11] = "OKKKKKKKKKKKKO";
const BOMB_LEFT = [
  ...BOMB.slice(0, 7),
  "OKKKKKKKKKKKKO",
  "OKWRKKKKKKKKKO",
  "OKRRKKKKKKKKKO",
  "OKKKKKKKKKKKKO",
  "OKOOOOOOKKKKKO",
  "OKOWOWWOKKKKKO",
  ...BOMB.slice(13),
];

const CERT_UP = [
  ...CERT.slice(0, 4),
  ...Array.from({ length: 4 }, () => "OWPPPPPPPPPO"),
  "OWPPPPqqPPPO",
  "OWPPPqRRqPPO",
  "OWPPPRqqRPPO",
  "OWPPPRPPRPPO",
  "OWPPPPPPPPPO",
  ...CERT.slice(13),
];
const CERT_LEFT = [
  "OOOOOOOOO...",
  "OWWWWWWWsO..",
  "OWPPPPPPssO.",
  "OWPPPPPPPPPO",
  "OWssssPPPPPO",
  "OWOOPPPPPPPO",
  "OWWOPPPPPPPO",
  "ORRRRPPPPPPO",
  "OWPPPPPPPPPO",
  "OWPPqRqPPPPO",
  "OWPqRRRqPPPO",
  "OWPPqRqPPPPO",
  "OWPPPPPPPPPO",
  "OOOOOOOOOOOO",
  "............",
  "............",
];

const serverBase = (): string[] => [
  "OOOOOOOOOOOOOO",
  ...Array.from({ length: 21 }, () => "OPPPPPPPPPPPsO"),
  "OssssssssssssO",
  ".OOOO....OOOO.",
];
const SERVER_UP = serverBase();
SERVER_UP[3] = "OPPOOOOOOOOPsO";
for (let i = 0; i < 5; i++) SERVER_UP[4 + i] = i % 2 === 0 ? "OPPOkkkkkkOPsO" : "OPPOOOOOOOOPsO";
SERVER_UP[9] = "OPPOOOOOOOOPsO";
SERVER_UP[1] = "OPPPPPPPPPPPsO";
for (let y = 11; y <= 20; y++) {
  SERVER_UP[y] = y < 17 ? "OPPPOPPPPPOPsO" : "OPPPOPPPPPPPsO";
}
SERVER_UP[21] = "OPPPOPPPPPPPsO";
SERVER_UP[17] = "OPPPOPPPPPPPsO";
SERVER_UP[11] = "OPPPOPPPPPOPsO";
SERVER_UP[16] = "OPPOOOPPPPOPsO";
SERVER_UP[17] = "OPPOAOPPPPPPsO";
SERVER_UP[18] = "OPPOOOPPPPPPsO";
SERVER_UP[19] = "OPPPPPPPPPPPsO";
SERVER_UP[20] = "OPPPPPPPPPPPsO";
const SERVER_LEFT = [
  "OOOOOOOOOOOO",
  ...Array.from({ length: 21 }, (_, y) => {
    const strip = y === 4 || y === 5 ? "OAAO" : y === 11 || y === 13 ? "OOOO" : "OPPO";
    const vent = y % 2 === 0 && y >= 2 && y <= 18 ? "OOOOOOs" : "PPPPPPs";
    return `${strip}${vent.slice(0, 7)}O`.slice(0, 12);
  }),
  "OssssssssssO",
  ".OOO....OOO.",
].map((r) => r.padEnd(12, ".").slice(0, 12));
const SNOTE_UP: Patch = [8, 18, ["YY"]];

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
    "bug-up": pose(BUG_UP, bugLegs([2, 4, 6])),
    "bug-up-2": pose(BUG_UP, bugLegs([3, 5, 7])),
    "bug-left": pose(BUG_LEFT_FIX, bugLegs([2, 4, 6])),
    "bug-left-2": pose(BUG_LEFT_FIX, bugLegs([3, 5, 7])),
    "bug-down-step": pose(BUG, bugLegs([1, 3, 5]), 0, undefined, 1),
    "bug-up-step": pose(BUG_UP, bugLegs([1, 3, 5]), 0, undefined, 1),
    "bug-left-step": pose(BUG_LEFT_FIX, bugLegs([1, 3, 5]), 0, undefined, 1),
    "heisenbug-up": pose(HEIS_UP),
    "heisenbug-up-2": pose(HEIS_UP, [], 1, -3),
    "heisenbug-left": pose(HEIS_LEFT),
    "heisenbug-left-2": pose(HEIS_LEFT, [], 0, 3),
    "heisenbug-down-step": pose(HEIS, [], 0, undefined, 1),
    "heisenbug-up-step": pose(HEIS_UP, [], 0, undefined, 1),
    "heisenbug-left-step": pose(HEIS_LEFT, [], -1, undefined, 1),
    "fork_bomb-up": pose(BOMB_UP, [[7, 0, ["AYA"]]]),
    "fork_bomb-up-2": pose(BOMB_UP, [[8, 0, ["YA"]]]),
    "fork_bomb-left": pose(BOMB_LEFT, [[7, 0, ["AYA"]]]),
    "fork_bomb-left-2": pose(BOMB_LEFT, [[8, 0, ["YA"]]]),
    "fork_bomb-down-step": pose(BOMB, [[7, 0, ["AYA"]]], 0, undefined, 1),
    "fork_bomb-up-step": pose(BOMB_UP, [[8, 0, ["YA"]]], 0, undefined, 1),
    "fork_bomb-left-step": pose(BOMB_LEFT, [[8, 0, ["YA"]]], -1, undefined, 1),
    "expired_cert-up": pose(CERT_UP, [
      [3, 14, ["RR..RR"]],
      [3, 15, ["qq..qq"]],
    ]),
    "expired_cert-up-2": pose(CERT_UP, [
      [4, 14, ["RR.RR"]],
      [4, 15, ["qq.qq"]],
    ]),
    "expired_cert-left": pose(CERT_LEFT, [
      [3, 14, ["RR..RR"]],
      [3, 15, ["qq..qq"]],
    ]),
    "expired_cert-left-2": pose(CERT_LEFT, [
      [4, 14, ["RR.RR"]],
      [4, 15, ["qq.qq"]],
    ]),
    "expired_cert-down-step": pose(
      CERT,
      [
        [2, 14, ["RR...RR"]],
        [2, 15, ["qq...qq"]],
      ],
      0,
      undefined,
      1,
    ),
    "expired_cert-up-step": pose(
      CERT_UP,
      [
        [2, 14, ["RR...RR"]],
        [2, 15, ["qq...qq"]],
      ],
      0,
      undefined,
      1,
    ),
    "expired_cert-left-step": pose(
      CERT_LEFT,
      [
        [4, 14, ["RR.RR"]],
        [4, 15, ["qq.qq"]],
      ],
      0,
      undefined,
      1,
    ),
    "unpatched_server-up": pose(SERVER_UP, [SNOTE_UP, [3, 17, ["A"]]]),
    "unpatched_server-up-2": pose(SERVER_UP, [SNOTE_UP]),
    "unpatched_server-left": pose(SERVER_LEFT, [[3, 19, ["A"]]]),
    "unpatched_server-left-2": pose(SERVER_LEFT),
  },
  anchor: [8, 25],
};
