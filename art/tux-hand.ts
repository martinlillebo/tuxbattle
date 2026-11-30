/** Tux, pixelled by hand: palette-indexed grids → art/tux-hand.png + .json. Run: bun art/tux-hand.ts */
import { rgb } from "../src/framebuffer";
import { type Grid, writeSheet } from "../tools/sheet";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  K: "#20212c",
  R: "#3e4258",
  H: "#5e6680",
  W: "#f8f8f8",
  w: "#c4c8d8",
  v: "#9098b0",
  Y: "#f8d048",
  y: "#f0a020",
  L: "#fff4b0",
  o: "#c06818",
  n: "#6a3008",
  b: "#90d8ff",
  B: "#3878c8",
};

const BASE = [
  "................................................................",
  "...........................OOOOOOOOOOOOOO.......................",
  "........................OOORRRRRRRRKKKKKKOOO....................",
  "......................OORRHHHHHHRRRKKKKKKKKKOO..................",
  ".....................ORRHHHHHHHRRKKKKKKKKKKKKKO.................",
  "....................ORRHHHHHHHRRKKKKKKKKKKKKKKKO................",
  "...................ORRHHHHHHRRKKKKKKKKKKKKKKKKKKO...............",
  "..................ORRHHHHRRKKKKWWWKKKKKWWWWKKKKKKO..............",
  "..................ORRHHRKKKKKKWWWWWKKKWWWWWWKKKKKO..............",
  ".................ORRRKKKKKKKKWWWWWWWKKWWWWWWKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWWWWWKKWWWWWWKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWWWWWKKWWWWWWKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWWOOWKKWWWOOWKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWOWOOKKWWOWOOKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWOOOOKKWWOOOOKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWOOOOKKWWOOOOKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWOOOOKKWWOOOOKKKKKKO.............",
  ".................ORRKKKKKKKKKWWWWOOwKKWWWOOwKKKKKKO.............",
  ".................ORRKKKKKKKKKKWWWwwKKKKWWwwKKKKKKKO.............",
  ".................ORRKKKKKKKKKKKwwwKKKKKKwwKKKKKKKKO.............",
  ".................ORRKKKKKKKKKKKKKKKYYLLLLLYYYYKKKKO.............",
  ".................ORRKKKKKKKKKKKKYYLLLLLYYYYYYYYYyyO.............",
  ".................ORRKKKKKKKKKKYYYLLYYYYYYYYYYYyyyyyyO...........",
  ".................ORRKKKKKKKKKnYYYYYYYYYYYYYYyyyyyyyyyO..........",
  "................ORRKKKKKKKKKKonnnnyyyyyyyyyyyyyyyynnoO..........",
  "................ORRKKKKKKKKKKKyyyynnnnnnnnnnnnnnnnooO...........",
  "...............ORRKKKKKKKKWWWWWWyyyyyyyyyyyyyyyyyyoO............",
  "..............ORRKKKKKKKKWWWWWWWWWoyyyyyyyyyyyyoWWKO............",
  ".............ORRRKKKKKKKWWWWWWWWWWWWoooooooooowKOOOKO...........",
  "............ORRRKKKKKKKWWWWWWWWWWWWWWwwwwwwwwwwORKKKO...........",
  "...........ORRRKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWwORKKKKO..........",
  "..........ORRRKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKO..........",
  ".........ORRRKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKO..........",
  "........ORRRKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO.........",
  ".......ORRKKOKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO........",
  "......ORRKKKOKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO........",
  ".....ORRKKKKOKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKKO.......",
  "....ORRKKKKKOKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO.......",
  "....ORRKKKKOKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKKO......",
  "....ORRKKKKOKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKKO......",
  "....ORRKKKKOKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO......",
  "....ORRKKKKOKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO......",
  "....ORRKKKKOKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWWwORKKKKKO......",
  "....ORRKKKOKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWWwwORKKKKO......",
  ".....ORKKKOKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWWwwORKKKKO......",
  ".....ORKKKOKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwwvKORKKKO......",
  "......OKKKOKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwwvKORKKO.......",
  ".......OKKOKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwwvKKOKKO.......",
  "........OORKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWWwwvKKKOO........",
  ".........ORKKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWWwwvKKKKO........",
  ".........ORKKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWWWwwvKKKKKO........",
  "..........ORKKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWWWwwwvKKKKO.........",
  "..........ORKKKKKKKKKKKWWWWWWWWWWWWWWWWWWWWWWwwwvKKKKKO.........",
  "...........ORKKKKKKKKKKKWWWWWWWWWWWWWWWWWWwwwwwvKKKKKO..........",
  "............ORKKKKKKKKKKKWWWWWWWWWWWWwwwwwwwwvvKKKKKO...........",
  ".............OKKKnnnnnnnnnKWWWWwwwwnnnnnnnnnnnnnKKKO............",
  "..............OnYYYYYYYYYYYnKKwwwnYYYYYYYYYYYYYYYYn.............",
  "..............nYYYYYYyyyyyyynOOOnYYYYYYYYyyyyyyyyyyyn...........",
  ".............nYYyyyyyyyyyyyyyn.nYYyyyyyyyyyyyyyyyyyyyn..........",
  ".............nyyyyyyyyyyyyyyyn.nyyyyyyyyyyyyyyyyyyyyyn..........",
  "..............nooooonooonooon...noooooonooooonoooooon...........",
  "................nnnnnnnnnnn.......nnnnnnnnnnnnnnnnn.............",
  "................................................................",
  "................................................................",
];

type Patch = [x: number, y: number, rows: string[]];

const BLINK: Patch = [
  29,
  7,
  [
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "wKKKKKwKKwKKKKw",
    "KwwwwwKKKKwwwwK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKK",
  ],
];

const FLAP: Patch = [
  46,
  24,
  [
    "               OOO",
    "             OORKO",
    "           OORRKKO",
    "         OORRKKKKO",
    "wKKKKKOOORRKKKKKO.",
    "wwKKKOORRKKKKKKKO.",
    "WwKRRKKKKKKKKKKO..",
    "WwKKKKKKKKKKKKO...",
    "WwKKKKKKKKKOO.....",
    "WwwKKKKKKOO.......",
    "WwwvKOOOO.........",
    "WwwvOKKKO.........",
    ...Array(13).fill("WWwwvKKKKO........"),
  ],
];

const WORRIED: Patch[] = [
  [29, 4, ["    ww   ww    ", "  ww       ww  ", "ww           ww"]],
  [29, 23, ["Y", "yyyyyynnnnnnnnnnnnnnnnno", " ynnnnyyyyyyyyyyyyyyyoo", " n"]],
  [11, 4, ["  B  ", " BbB ", " BbB ", "BWbbB", "BWbbB", "BbbbB", " BBB "]],
];

function frame(...patches: Patch[]): Grid {
  const rows = BASE.map((row) => [...row]);
  for (const [x, y, lines] of patches) {
    lines.forEach((line, dy) => {
      [...line].forEach((ch, dx) => {
        if (ch !== " ") (rows[y + dy] as string[])[x + dx] = ch;
      });
    });
  }
  return rows.map((row) =>
    row.map((ch) => {
      if (ch === ".") return null;
      const hex = PALETTE[ch];
      if (!hex) throw new Error(`no colour for ${ch}`);
      return rgb(
        Number.parseInt(hex.slice(1, 3), 16),
        Number.parseInt(hex.slice(3, 5), 16),
        Number.parseInt(hex.slice(5, 7), 16),
      );
    }),
  );
}

const frames = {
  rest: frame(),
  blink: frame(BLINK),
  flap: frame(FLAP),
  "blink-flap": frame(BLINK, FLAP),
  "worried-rest": frame(...WORRIED),
  "worried-blink": frame(...WORRIED, BLINK),
};

await writeSheet(import.meta.dir, "tux-hand", frames, [33, 61], true);
