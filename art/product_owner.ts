/** The Product Owner, standing at his Kanban board, seen from behind over his right shoulder (ADR 0005). */

import type { Grid } from "../tools/sheet";
import { type Art, frame } from "./grid";

const PALETTE: Record<string, string> = {
  O: "#0c0c14",
  Z: "#5088c0",
  n: "#26345a",
  N: "#3a4c7e",
  d: "#161e38",
  h: "#8a6a30",
  H: "#b08a40",
  s: "#8c90a0",
  S: "#b4b8c8",
  k: "#f0c098",
  K: "#c08860",
  p: "#2a2a3a",
  P: "#40405a",
  D: "#d70751",
  F: "#3a3e50",
  W: "#f8f8f8",
  w: "#d0d4e0",
  Y: "#ffe060",
  M: "#ff80b8",
  C: "#60e0f0",
  E: "#60e070",
  R: "#e03040",
  b: "#90d8ff",
};

const W = 60;
const H = 53;
type Cells = (string | null)[][];
const blank = (): Cells => Array.from({ length: H }, () => Array<string | null>(W).fill(null));
const put = (c: Cells, x: number, y: number, v: string | null) => {
  if (x >= 0 && y >= 0 && x < W && y < H) (c[y] as (string | null)[])[x] = v;
};
const rect = (c: Cells, x0: number, y0: number, x1: number, y1: number, v: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(c, x, y, v);
};
const ellipse = (c: Cells, cx: number, cy: number, rx: number, ry: number, v: string) => {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (((x - cx) / (rx + 0.4)) ** 2 + ((y - cy) / (ry + 0.4)) ** 2 <= 1) put(c, x, y, v);
};
const line = (c: Cells, x0: number, y0: number, x1: number, y1: number, thick: number, v: string) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    rect(c, x, y, x, y + thick - 1, v);
  }
};

const NOTE = { y: "Y", m: "M", c: "C", g: "E", r: "R" } as const;
type Note = keyof typeof NOTE;

/** Board, its legs and its sticky notes; `worried` turns the loose ones red. */
function board(worried: boolean, focus: { x: number; y: number } | null): Cells {
  const c = blank();
  rect(c, 27, 6, 57, 40, "F");
  rect(c, 29, 8, 55, 38, "W");
  rect(c, 29, 36, 55, 38, "w");
  rect(c, 38, 9, 38, 38, "w");
  rect(c, 47, 9, 47, 38, "w");
  for (const x of [30, 39, 48]) rect(c, x, 10, x + 6, 11, "S");
  rect(c, 27, 6, 57, 6, "S");
  rect(c, 27, 6, 27, 40, "S");
  rect(c, 56, 6, 57, 40, "F");
  for (const x of [32, 52]) {
    rect(c, x, 41, x + 1, 49, "F");
    rect(c, x - 1, 50, x + 2, 51, "F");
    rect(c, x, 52, x + 1, 52, "O");
  }
  rect(c, 28, 41, 56, 41, "F");
  const loose: [number, number, Note][] = [
    [33, 14, "y"],
    [33, 30, "c"],
    [42, 14, "g"],
    [42, 30, "y"],
    [51, 14, "c"],
    [51, 30, "g"],
  ];
  for (const [cx, y, k] of loose) rect(c, cx - 2, y, cx + 2, y + 4, worried ? "R" : NOTE[k]);
  if (focus) rect(c, focus.x, focus.y, focus.x + 4, focus.y + 4, "M");
  if (worried) rect(c, 40, 49, 44, 51, "R");
  return c;
}

const SHADE: Record<string, [light: string, base: string, rim: string, dark: string]> = {
  B: ["N", "n", "Z", "d"],
  A: ["H", "h", "Z", "h"],
  S: ["S", "s", "s", "s"],
  T: ["P", "p", "Z", "p"],
  K: ["k", "k", "K", "K"],
  L: ["D", "D", "D", "D"],
  X: ["O", "O", "O", "O"],
  b: ["b", "b", "b", "b"],
};

/** The man: arm = "down" or the x of the hand while carrying a note; worried raises shoulders and lowers the head. */
function person(arm: number | null, worried: boolean): Cells {
  const m = blank();
  const s = worried ? 2 : 0;
  const d = worried ? 2 : 0;
  for (let y = 20 - s; y <= 38; y++) {
    const t = (y - (20 - s)) / (38 - (20 - s));
    const x0 = Math.round(6 + t * 2);
    const x1 = Math.round(22 - t * 1);
    rect(m, x0, y, x1, y, "B");
  }
  rect(m, 8, 39, 21, 40, "S");
  rect(m, 8, 41, 13, 50, "T");
  rect(m, 15, 41, 21, 50, "T");
  rect(m, 7, 51, 13, 52, "X");
  rect(m, 15, 51, 22, 52, "X");
  ellipse(m, 14, 10 + d, 6, 6.5, "A");
  rect(m, 19, 11 + d, 20, 15 + d, "K");
  rect(m, 12, 15 + d, 16, 17 + d, "K");
  rect(m, 11, 15 + d, 17, 16 + d, "A");
  ellipse(m, 14, 20 - s, 7, 3, "S");
  rect(m, 9, 22 - s, 19, 22 - s, "L");
  rect(m, 20, 21 - s, 20, 25 - s, "L");
  if (arm === null) {
    rect(m, 22, 22 - s, 25, 35, "B");
    rect(m, 22, 36, 25, 39, "K");
  } else {
    line(m, 21, 23 - s, arm - 2, 22, 3, "B");
    rect(m, arm - 2, 21, arm, 23, "K");
  }
  if (worried) {
    rect(m, 23, 12 + d, 24, 14 + d, "b");
    put(m, 23, 11 + d, "b");
  }
  return m;
}

function shade(m: Cells): Cells {
  const at = (x: number, y: number) => m[y]?.[x] ?? null;
  const out = blank();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (!v) continue;
      const [light, base, rim, dark] = SHADE[v] as [string, string, string, string];
      let ch = base;
      if (at(x + 1, y) !== v) ch = rim;
      else if (at(x, y - 1) !== v || at(x - 1, y) !== v) ch = light;
      else if (at(x, y + 1) !== v) ch = dark;
      put(out, x, y, ch);
    }
  return out;
}

function compose(worried: boolean, focus: { x: number; y: number } | null, arm: number | null): string[] {
  const c = board(worried, focus);
  const p = shade(person(arm, worried));
  const raw = person(arm, worried);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (raw[y]?.[x]) continue;
      const near = [raw[y]?.[x - 1], raw[y]?.[x + 1], raw[y - 1]?.[x], raw[y + 1]?.[x]].some(Boolean);
      if (near) put(p, x, y, "O");
    }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p[y]?.[x]) put(c, x, y, p[y]?.[x] ?? null);
  return c.map((r) => r.map((v) => v ?? ".").join(""));
}

const POSES: Record<string, [{ x: number; y: number } | null, number | null]> = {
  rest: [{ x: 31, y: 21 }, null],
  move1: [null, 36],
  rest2: [{ x: 40, y: 21 }, null],
  move2: [null, 45],
  rest3: [{ x: 49, y: 21 }, null],
};

const frames: Record<string, Grid> = {};
for (const [name, [focus, arm]] of Object.entries(POSES)) {
  for (const worried of [false, true]) {
    const rows = compose(worried, focus, arm);
    if (arm !== null) {
      const x0 = arm + 2;
      const note = "M";
      for (let y = 20; y <= 24; y++)
        for (let x = x0 - 2; x <= x0 + 2; x++)
          if (rows[y]?.[x] === "." || rows[y]?.[x] === "W" || rows[y]?.[x] === "w")
            rows[y] = `${rows[y]?.slice(0, x)}${note}${rows[y]?.slice(x + 1)}`;
    }
    frames[`${worried ? "worried-" : ""}${name}`] = frame(rows, PALETTE);
  }
}

export const productOwner: Art = { frames, anchor: [14, 53] };
