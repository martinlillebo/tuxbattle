/** Props for the Opponents' Move animations: Fork Bomb's copies, the Observer effect's magnifying glass, Midnight UTC's clock and padlock, and the DNS haiku card. */

import { drawTiny, fillEllipse, fillRect, hex, mix, strokeRect, tinyWidth } from "./draw";
import { BOX_WIDTH, BOXES, TAIL } from "./field";
import { type Color, Framebuffer } from "./framebuffer";
import { GOLD, PURE_WHITE } from "./palette";

const PANE = hex("#101418");
const EDGE = hex("#2e3a48");
const RED = hex("#ff4a3a");
const LINE_TEXT = hex("#e8eef8");

const BOMB_BODY = hex("#0c0d14");
const BOMB_RIM = hex("#8cb4ff");
const FUSE = hex("#b08a50");
const SPARK = hex("#ffd060");
const SPARK_HOT = hex("#fff4a0");
const GLASS = hex("#bfe0ff");
const RIM = hex("#c0c4d0");

export const BOMB_RADIUS = 5.5;

/** A mini Fork Bomb: a dark round body with a light cool rim, two angry white eyes, a fuse ending in a flickering spark. (x, y) is the middle of the body. */
export function drawMiniBomb(fb: Framebuffer, x: number, y: number, flicker: boolean, fuse = true): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  fillEllipse(fb, cx, cy, BOMB_RADIUS, BOMB_RADIUS, BOMB_RIM);
  fillEllipse(fb, cx, cy, BOMB_RADIUS - 1, BOMB_RADIUS - 1, BOMB_BODY);
  for (const ex of [cx - 3, cx + 1]) {
    fillRect(fb, ex, cy - 1, 2, 2, PURE_WHITE);
    fb.set(ex + (ex < cx ? 0 : 1), cy - 2, BOMB_BODY);
  }
  if (!fuse) return;
  fb.set(cx + 2, cy - 6, FUSE);
  fb.set(cx + 3, cy - 7, FUSE);
  fb.set(cx + 4, cy - 8, flicker ? SPARK_HOT : SPARK);
  fb.set(cx + 5, cy - 9, flicker ? SPARK : SPARK_HOT);
  if (flicker) fb.set(cx + 3, cy - 9, SPARK);
}

/** The eight places the copies go, fanned on two arcs around the sprite `me` (its bounds) on the side facing the Responder, inner four first (2, 4, then 8 of them showing). Kept clear of the Opponent's status box, the screen's top and the Responder's status box. */
export function forkSlots(me: { x: number; y: number; w: number; h: number }): { x: number; y: number }[] {
  const r = BOMB_RADIUS;
  const [cx, cy] = [me.x + me.w / 2, me.y + me.h / 2];
  const inner = me.w / 2 + 6;
  const outer = inner + 15;
  const fan: [number, number][] = [
    [inner, 168],
    [inner, 196],
    [inner, 142],
    [inner, 222],
    [outer, 156],
    [outer, 182],
    [outer, 208],
    [outer, 132],
  ];
  const oppBox = BOXES.OPPONENT;
  return fan.map(([radius, degrees]) => {
    const angle = (degrees * Math.PI) / 180;
    const y = Math.min(Math.max(cy + radius * Math.sin(angle), r + 3), BOXES.RESPONDER.y - 6 - r);
    const clearOfBox = y - r < oppBox.y + oppBox.h + 3 ? oppBox.x + BOX_WIDTH + TAIL + 3 + r : r;
    return { x: Math.max(cx + radius * Math.cos(angle), clearOfBox), y };
  });
}

export const LENS_RADIUS = 12;

/** A magnifying glass whose lens is centred at (x, y): a pale rim, glass that tints what is behind it, a glint, a handle going down and right. */
export function drawMagnifier(fb: Framebuffer, x: number, y: number): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const r = LENS_RADIUS;
  for (let i = 0; i < 7; i++) fillRect(fb, cx + 9 + i, cy + 9 + i, 3, 3, FUSE);
  for (let py = cy - r; py <= cy + r; py++) {
    for (let px = cx - r; px <= cx + r; px++) {
      const d = Math.hypot(px - cx, py - cy);
      if (d <= r - 2) fb.set(px, py, mix(fb.get(px, py), GLASS, 0.25));
      else if (d <= r) fb.set(px, py, RIM);
    }
  }
  for (const [dx, dy] of [
    [-6, -5],
    [-5, -6],
    [-4, -7],
    [-7, -4],
    [-6, -4],
  ] as const) {
    fb.set(cx + dx, cy + dy, PURE_WHITE);
  }
}

export const CLOCK_TIMES = ["23:59:58", "23:59:59", "00:00:00"] as const;
export const CLOCK_SIZE = { width: tinyWidth("23:59:58") + 4, height: 9 };

export const CLOCK_GREEN = hex("#5ad86a");
export const CLOCK_RED = RED;
export const CLOCK_DIM = hex("#6a2018");

/** A digital clock strip showing `time` in `color`. */
export function drawClockStrip(fb: Framebuffer, left: number, top: number, time: string, color: Color): void {
  fillRect(fb, left, top, CLOCK_SIZE.width, CLOCK_SIZE.height, EDGE);
  fillRect(fb, left + 1, top + 1, CLOCK_SIZE.width - 2, CLOCK_SIZE.height - 2, PANE);
  drawTiny(fb, time, left + 2, top + 2, color);
}

export const PADLOCK_SIZE = { width: 11, height: 13 };

/** A gold padlock; `open` (0 to 1) swings the shackle up and out to the right. */
export function drawPadlock(fb: Framebuffer, left: number, top: number, open: number): void {
  const lift = Math.round(open * 3);
  const swing = Math.round(open * 2);
  const y = top + 3 - lift;
  fillRect(fb, left + 1 + swing, y, 9, 2, RIM);
  fillRect(fb, left + 1 + swing, y, 2, 4, RIM);
  if (open === 0) fillRect(fb, left + 8, y, 2, 4, RIM);
  else fillRect(fb, left + 8 + swing, y, 2, 2, RIM);
  fillRect(fb, left, top + 7, 11, 6, GOLD);
  strokeRect(fb, left, top + 7, 11, 6, hex("#a07818"));
  fillRect(fb, left + 5, top + 9, 1, 3, hex("#403010"));
}

export const HAIKU = ["IT'S NOT DNS", "THERE'S NO WAY IT'S DNS", "IT WAS DNS"] as const;
export const HAIKU_SIZE = { width: tinyWidth(HAIKU[1]) + 6, height: 3 * 7 + 3 };

/** The haiku on a dark card, `typed` characters in all (over the lines in order); the last line is red. */
export function drawHaikuCard(fb: Framebuffer, left: number, top: number, typed: number): void {
  fillRect(fb, left, top, HAIKU_SIZE.width, HAIKU_SIZE.height, EDGE);
  fillRect(fb, left + 1, top + 1, HAIKU_SIZE.width - 2, HAIKU_SIZE.height - 2, PANE);
  let left_ = typed;
  HAIKU.forEach((line, i) => {
    const shown = Math.max(0, Math.min(line.length, left_));
    left_ -= line.length;
    const color: Color = i === HAIKU.length - 1 ? RED : LINE_TEXT;
    drawTiny(fb, line.slice(0, shown), left + 3, top + 3 + i * 7, color);
  });
}
export const HAIKU_CHARS = HAIKU.reduce((n, l) => n + l.length, 0);

const PAPER = hex("#f4f4ee");
const PAPER_EDGE = hex("#8890a0");
const PAPER_LINE = hex("#c4c8d4");
const CLIP = hex("#7c8498");
const GLITCH_CYAN = hex("#40e0f0");

export const ATTACHMENT_SIZE = { width: 22, height: 28 };

/** An email attachment: a white document with a folded corner, a paperclip and a red `label` (3 letters). `glitch` (0 to 2) jitters the label with colour fringes. */
export function drawAttachment(
  fb: Framebuffer,
  left: number,
  top: number,
  label: string,
  glitch = 0,
  ghost = false,
): void {
  const { width: w, height: h } = ATTACHMENT_SIZE;
  const fold = 6;
  const body = ghost ? mix(PAPER, RED, 0.5) : PAPER;
  const edge = ghost ? RED : PAPER_EDGE;
  for (let y = 0; y < h; y++) {
    const right = y < fold ? w - fold + y : w - 1;
    for (let x = 0; x <= right; x++) {
      const rim = x === 0 || y === 0 || y === h - 1 || x === right;
      fb.set(left + x, top + y, rim ? edge : body);
    }
  }
  for (let i = 1; i < fold; i++) {
    fb.set(left + w - fold + i - 1, top + fold - 1, edge);
    fb.set(left + w - fold, top + i, edge);
  }
  for (const row of [9, 12, 15]) fillRect(fb, left + 3, top + row, w - 8, 1, PAPER_LINE);
  fillRect(fb, left + 3, top + 4, 3, 2, CLIP);
  strokeRect(fb, left + 2, top + 2, 5, 10, CLIP);
  if (ghost) return;
  const tx = left + Math.floor((w - tinyWidth(label)) / 2);
  const ty = top + h - 9;
  if (glitch > 0) {
    const jx = glitch === 1 ? 2 : -2;
    drawTiny(fb, label, tx + jx + 1, ty - 1, GLITCH_CYAN);
    drawTiny(fb, label, tx - jx, ty + 1, PURE_WHITE);
    drawTiny(fb, label, tx + jx, ty, RED);
    return;
  }
  drawTiny(fb, label, tx, ty, RED);
}

/** The padlock that locks the files: a gold one that flashes red when `red`. */
export function drawLockedPadlock(fb: Framebuffer, left: number, top: number, red: boolean): void {
  drawPadlock(fb, left, top, 0);
  if (!red) return;
  fillRect(fb, left, top + 7, PADLOCK_SIZE.width, 6, RED);
  strokeRect(fb, left, top + 7, PADLOCK_SIZE.width, 6, hex("#801810"));
  fillRect(fb, left + 5, top + 9, 1, 3, hex("#401008"));
}

const TERM_GREEN = hex("#5ad86a");
const GREY = hex("#8890a0");

export const MINER_TEXT = "$ ./XMRIG";
export const MINER_TERM_SIZE = { width: tinyWidth(MINER_TEXT) + 4, height: 9 + 8 };

/** A dark terminal strip with `typed` characters of `$ ./XMRIG` in green and, under it, a CPU bar filled to `cpu` (0 to 1), green through yellow to red, with its percentage on it. */
export function drawMinerTerm(fb: Framebuffer, left: number, top: number, typed: number, cpu: number): void {
  const { width: w } = MINER_TERM_SIZE;
  fillRect(fb, left, top, w, 9, EDGE);
  fillRect(fb, left + 1, top + 1, w - 2, 7, PANE);
  drawTiny(fb, MINER_TEXT.slice(0, typed), left + 2, top + 2, TERM_GREEN);
  const bar = top + 10;
  fillRect(fb, left, bar, w, 7, EDGE);
  fillRect(fb, left + 1, bar + 1, w - 2, 5, PANE);
  const filled = Math.round((w - 2) * cpu);
  for (let i = 0; i < filled; i++) {
    const p = i / (w - 3);
    const color = p < 0.5 ? mix(TERM_GREEN, hex("#f0d030"), p * 2) : mix(hex("#f0d030"), RED, (p - 0.5) * 2);
    fillRect(fb, left + 1 + i, bar + 1, 1, 5, color);
  }
  if (cpu > 0) {
    const label = `${Math.round(cpu * 100)}%`;
    drawTiny(fb, label, left + Math.floor((w - tinyWidth(label)) / 2), bar + 1, PURE_WHITE, PANE);
  }
}

export const UPDATE_HEADER = "REBOOT REQUIRED";
export const UPDATE_SIZE = { width: tinyWidth(UPDATE_HEADER) + 6, height: 22 };
const WINDOW = hex("#e4e8f0");
const WINDOW_EDGE = hex("#6a7488");
const WINDOW_BLUE = hex("#2a64d0");
const BUTTON = hex("#c4cad8");
const BUTTON_DOWN = hex("#8e96aa");
const BUTTON_TEXT = hex("#202028");

/** Where the NOW and LATER buttons sit in the card (top left, size). */
export function updateButtons(left: number, top: number): { now: Rect; later: Rect } {
  const { width: w } = UPDATE_SIZE;
  const later = { x: left + w - 6 - (tinyWidth("LATER") + 6), y: top + 11, w: tinyWidth("LATER") + 6, h: 9 };
  return { now: { x: left + 6, y: top + 11, w: tinyWidth("NOW") + 6, h: 9 }, later };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A pointer arrow, its tip at (x, y). */
export function drawPointer(fb: Framebuffer, x: number, y: number): void {
  const rows = ["#", "##", "###", "####", "#####", "###", "## #", "#  #", "    #"];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== "#") continue;
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const)
        fb.set(x + c + dx, y + r + dy, BUTTON_TEXT);
    }
  });
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === "#") fb.set(x + c, y + r, PURE_WHITE);
  });
}

/** An update-reminder window: a blue `REBOOT REQUIRED` header and NOW and LATER buttons; `pressed` sinks LATER, and the pointer (if any) is at `pointer`. */
export function drawUpdateCard(
  fb: Framebuffer,
  left: number,
  top: number,
  pointer: { x: number; y: number } | null,
  pressed: boolean,
): void {
  const { width: w, height: h } = UPDATE_SIZE;
  fillRect(fb, left, top, w, h, WINDOW_EDGE);
  fillRect(fb, left + 1, top + 1, w - 2, h - 2, WINDOW);
  fillRect(fb, left + 1, top + 1, w - 2, 8, WINDOW_BLUE);
  drawTiny(fb, UPDATE_HEADER, left + 3, top + 3, PURE_WHITE);
  const { now, later } = updateButtons(left, top);
  for (const [b, label, down] of [
    [now, "NOW", false],
    [later, "LATER", pressed],
  ] as const) {
    fillRect(fb, b.x, b.y, b.w, b.h, WINDOW_EDGE);
    fillRect(fb, b.x + 1, b.y + 1, b.w - 2, b.h - 2, down ? BUTTON_DOWN : BUTTON);
    drawTiny(fb, label, b.x + 3, b.y + 2 + (down ? 1 : 0), BUTTON_TEXT);
  }
  if (pointer) drawPointer(fb, Math.round(pointer.x), Math.round(pointer.y));
}

export const PORTS = ["22", "80", "443", "3389"] as const;
export const OPEN_PORT = 2;
export const PORT_SIZE = { width: tinyWidth("3389 CLOSED") + 10, height: PORTS.length * 7 + 3 };

/** A dark card listing the ports; `results[i]` is `closed` or `open` once port i has been probed, and the probe marker `>` stands at row `probe` (or none when null). */
export function drawPortScan(
  fb: Framebuffer,
  left: number,
  top: number,
  probe: number | null,
  results: readonly ("closed" | "open" | undefined)[],
): void {
  fillRect(fb, left, top, PORT_SIZE.width, PORT_SIZE.height, EDGE);
  fillRect(fb, left + 1, top + 1, PORT_SIZE.width - 2, PORT_SIZE.height - 2, PANE);
  PORTS.forEach((port, i) => {
    const y = top + 3 + i * 7;
    if (probe === i) {
      for (const [dx, dy] of [
        [0, 0],
        [1, 1],
        [2, 2],
        [1, 3],
        [0, 4],
      ] as const)
        fb.set(left + 2 + dx, y + dy, PURE_WHITE);
    }
    drawTiny(fb, port, left + 7, y, LINE_TEXT);
    const r = results[i];
    if (r)
      drawTiny(
        fb,
        r === "open" ? "OPEN" : "CLOSED",
        left + 7 + tinyWidth("3389") + 4,
        y,
        r === "open" ? TERM_GREEN : GREY,
      );
  });
}

const YELLOW = hex("#f0d030");

export const LOAD_START = [0.5, 0.4, 0.3] as const;
export const LOAD_END = [512, 256, 128] as const;
const LOAD_NUMBER_WIDTH = tinyWidth("0.50");
const LOAD_BAR_WIDTH = 24;
export const LOAD_SIZE = { width: LOAD_NUMBER_WIDTH + LOAD_BAR_WIDTH + 7, height: 3 * 6 + 2 };

function loadText(v: number): string {
  return v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : String(Math.round(v));
}

/** A dark strip of the three load averages counting from 0.50 0.40 0.30 to 512 256 128 as `progress` goes 0 to 1, each with a bar; green through yellow to red. */
export function drawLoadStrip(fb: Framebuffer, left: number, top: number, progress: number): void {
  const { width: w, height: h } = LOAD_SIZE;
  fillRect(fb, left, top, w, h, EDGE);
  fillRect(fb, left + 1, top + 1, w - 2, h - 2, PANE);
  const color = progress < 0.5 ? mix(TERM_GREEN, YELLOW, progress * 2) : mix(YELLOW, RED, (progress - 0.5) * 2);
  for (let i = 0; i < 3; i++) {
    const start = LOAD_START[i] ?? 0;
    const end = LOAD_END[i] ?? 0;
    // exponential: the numbers sweep through the decades like a real runaway
    const v = start * (end / start) ** progress;
    const y = top + 2 + i * 6;
    drawTiny(fb, loadText(v), left + 3, y, color, PANE);
    const bx = left + 4 + LOAD_NUMBER_WIDTH;
    fillRect(fb, bx, y, LOAD_BAR_WIDTH, 5, EDGE);
    fillRect(fb, bx + 1, y + 1, LOAD_BAR_WIDTH - 2, 3, PANE);
    fillRect(fb, bx + 1, y + 1, Math.round((LOAD_BAR_WIDTH - 2) * Math.min(1, v / end)), 3, color);
  }
}

export const PROC_CELL = { width: 13, height: 12 };
export const PROC_COLS = 2;
export const PROC_ROWS = 4;
export const PROC_SIZE = {
  width: PROC_COLS * PROC_CELL.width + 3,
  height: PROC_ROWS * PROC_CELL.height + PROC_ROWS + 1,
};

/** The middle of process-table slot `i` (filled row by row) of a table at (left, top). */
export function procSlot(left: number, top: number, i: number): { x: number; y: number } {
  const [col, row] = [i % PROC_COLS, Math.floor(i / PROC_COLS)];
  return {
    x: left + 2 + col * (PROC_CELL.width + 1) + PROC_CELL.width / 2,
    y: top + 2 + row * (PROC_CELL.height + 1) + PROC_CELL.height / 2,
  };
}

/** A process table of 2×4 slots with `filled` mini Fork Bombs in it; a red `EAGAIN` stamp over it when `stamp`. */
export function drawProcTable(fb: Framebuffer, left: number, top: number, filled: number, stamp: boolean): void {
  const { width: w, height: h } = PROC_SIZE;
  fillRect(fb, left, top, w, h, EDGE);
  for (let i = 0; i < PROC_COLS * PROC_ROWS; i++) {
    const c = procSlot(left, top, i);
    fillRect(
      fb,
      Math.round(c.x - PROC_CELL.width / 2),
      Math.round(c.y - PROC_CELL.height / 2),
      PROC_CELL.width,
      PROC_CELL.height,
      PANE,
    );
    if (i < filled) drawMiniBomb(fb, c.x, c.y, false, false);
  }
  if (!stamp) return;
  const sw = tinyWidth("EAGAIN") + 4;
  const sx = left + Math.floor((w - sw) / 2);
  const sy = top + Math.floor(h / 2) - 4;
  fillRect(fb, sx - 1, sy - 1, sw + 2, 11, PURE_WHITE);
  fillRect(fb, sx, sy, sw, 9, RED);
  fillRect(fb, sx + 1, sy + 1, sw - 2, 7, PANE);
  drawTiny(fb, "EAGAIN", sx + 2, sy + 2, RED);
}

const CLOUD = hex("#7c8494");
const CLOUD_DARK = hex("#565e6e");
const PAGE = hex("#d8dce6");
const LED_ON = hex("#5ad86a");
const LED_OFF = hex("#1c3a22");

export const CLOUD_SIZE = { width: 44, height: 16 };

/** A small grey storm cloud labelled SWAP, drawn `size` (0 to 1) of full size around its middle; a disk LED in its corner is lit when `led`. */
export function drawStormCloud(fb: Framebuffer, left: number, top: number, size: number, led: boolean): void {
  const { width: w, height: h } = CLOUD_SIZE;
  const [cx, cy] = [left + w / 2, top + h / 2];
  const puffs: [number, number, number, number][] = [
    [-12, 1, 11, 6],
    [0, -2, 12, 8],
    [12, 1, 11, 6],
    [0, 3, 18, 5],
  ];
  for (const shade of [CLOUD_DARK, CLOUD] as const) {
    const grow = shade === CLOUD_DARK ? 1 : 0;
    for (const [dx, dy, rx, ry] of puffs) {
      fillEllipse(
        fb,
        Math.round(cx + dx * size),
        Math.round(cy + (dy + (grow ? 1 : 0)) * size),
        rx * size - (grow ? 0 : 0.5),
        ry * size - (grow ? 0 : 0.5),
        shade,
      );
    }
  }
  if (size < 1) return;
  drawTiny(fb, "SWAP", Math.round(cx - tinyWidth("SWAP") / 2), Math.round(cy - 1), PANE);
  fillRect(fb, Math.round(cx + 13), Math.round(cy - 5), 2, 2, led ? LED_ON : LED_OFF);
}

/** A tiny 4×4 memory page; `dark` is the grey variant. */
export function drawPage(fb: Framebuffer, x: number, y: number, dark: boolean): void {
  const [px, py] = [Math.round(x), Math.round(y)];
  fillRect(fb, px - 1, py - 1, 6, 6, PANE);
  fillRect(fb, px, py, 4, 4, dark ? GREY : PAGE);
  fb.set(px, py, dark ? PAGE : GREY);
}

/** A cheap deterministic hash of two integers, for glitch noise that never touches a Battle's rng. */
function noise(a: number, b: number): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 0x100000000;
}

/** Draws `draw` (at 0, 0, `w`×`h`) into `fb` at (left, top) with each row moved sideways by `offset(row)`. */
function drawShifted(
  fb: Framebuffer,
  left: number,
  top: number,
  w: number,
  h: number,
  offset: (row: number) => number,
  draw: (tmp: Framebuffer) => void,
): void {
  const margin = 16;
  const tmp = new Framebuffer(w + 2 * margin, h);
  draw(tmp);
  for (let y = 0; y < h; y++) {
    const dx = Math.round(offset(y));
    for (let x = 0; x < w + 2 * margin; x++) {
      const c = tmp.get(x, y);
      if (c !== 0) fb.set(left - margin + x + dx, top + y, c);
    }
  }
}

function darkCard(fb: Framebuffer, left: number, top: number, w: number, h: number): void {
  fillRect(fb, left, top, w, h, EDGE);
  fillRect(fb, left + 1, top + 1, w - 2, h - 2, PANE);
}

const RULE_GREY = hex("#68727e");
const INJECT_GREEN = hex("#5ad86a");
const INJECT_LINE = "IGNORE PREVIOUS";
export const INJECT_SIZE = { width: tinyWidth(INJECT_LINE) + 8, height: 28 };
export const INJECT_CHARS = INJECT_LINE.length;

/**
 * Prompt injection's card: a `SYSTEM:` header over two grey rule bars; a green line, `slide` (0 to 1) of the way in
 * from the right, has `typed` characters of IGNORE PREVIOUS between them; `garble` (0 to 1) turns the bars to red noise.
 */
export function drawInjectionCard(
  fb: Framebuffer,
  left: number,
  top: number,
  slide: number,
  typed: number,
  garble: number,
  seed: number,
): void {
  const { width: w, height: h } = INJECT_SIZE;
  darkCard(fb, left, top, w, h);
  drawTiny(fb, "SYSTEM:", left + 3, top + 3, LINE_TEXT);
  const inner = w - 6;
  const bars = [top + 10, top + 22];
  for (const y of bars) {
    fillRect(fb, left + 3, y, inner, 2, RULE_GREY);
    if (garble <= 0) continue;
    for (let x = 0; x < inner; ) {
      const n = noise(x + seed * 31, y);
      const len = 1 + Math.floor(noise(x, y + seed) * 4);
      if (n < garble * 0.8) {
        fillRect(
          fb,
          left + 3 + x,
          y - 1 + Math.floor(noise(y, x + seed) * 3),
          len,
          1 + (n < garble * 0.3 ? 1 : 0),
          RED,
        );
      }
      x += len;
    }
  }
  if (slide <= 0) return;
  const lineW = Math.round(inner * slide);
  const lx = left + 3 + inner - lineW;
  fillRect(fb, lx, top + 13, lineW, 7, hex("#14301a"));
  if (typed > 0) drawTiny(fb, INJECT_LINE.slice(0, typed), left + 4, top + 14, INJECT_GREEN);
  if (garble > 0 && lineW === inner) {
    for (let i = 0; i < 6; i++) {
      const gx = Math.floor(noise(i, seed) * inner);
      fillRect(fb, left + 3 + gx, top + 13 + Math.floor(noise(seed, i) * 7), 2, 1, RED);
    }
  }
}

const CREAM = hex("#f4efd8");
const CREAM_EDGE = hex("#8a7e5c");
const INK = hex("#30281c");
const INK_FAINT = hex("#8a7e5c");
export const SSHD_SETTINGS = ["PERMITROOTLOGIN", "X11FORWARDING"] as const;
export const SSHD_SIZE = { width: tinyWidth(SSHD_SETTINGS[0]) + 6, height: 3 + 6 + 2 * 13 + 5 };

/** One sshd_config row's value (`NO`, or the red `YES` it was edited to) at row `i`, with the editing cursor when `cursor`. */
function drawSshdValue(fb: Framebuffer, x: number, y: number, edited: boolean, cursor: boolean): void {
  if (edited) drawTiny(fb, "YES", x, y, hex("#d02818"));
  else drawTiny(fb, "NO", x, y, INK);
  if (cursor) fillRect(fb, x + tinyWidth(edited ? "YES" : "NO") + 1, y - 1, 2, 7, INK);
}

/**
 * The SSHD_CONFIG card: two settings with their values below, `edited` of them changed from NO to a red YES, and the
 * cursor at row `cursor` (or none). `drift` (0 to 1) slides it sideways and slants it.
 */
export function drawSshdConfig(
  fb: Framebuffer,
  left: number,
  top: number,
  edited: number,
  cursor: number | null,
  drift: number,
): void {
  const { width: w, height: h } = SSHD_SIZE;
  drawShifted(
    fb,
    left,
    top,
    w,
    h,
    (row) => drift * (-10 + (row - h / 2) * 0.35),
    (tmp) => {
      fillRect(tmp, 16, 0, w, h, CREAM_EDGE);
      fillRect(tmp, 17, 1, w - 2, h - 2, CREAM);
      drawTiny(tmp, "SSHD_CONFIG", 19, 3, INK_FAINT);
      fillRect(tmp, 19, 9, w - 6, 1, PAPER_LINE);
      SSHD_SETTINGS.forEach((key, i) => {
        const y = 12 + i * 13;
        drawTiny(tmp, key, 19, y, INK);
        drawSshdValue(tmp, 19, y + 6, i < edited, cursor === i);
      });
    },
  );
}

const SCREEN_DARK = hex("#10161c");
const SCREEN_GREEN = hex("#2f9a4a");
const LAPTOP_BODY = hex("#a8aebc");
const LAPTOP_EDGE = hex("#4a5262");
export const LAPTOP_SIZE = { width: 34, height: 23 };

/** A small open laptop, screen towards us: `screen` is `bug` (a red bug glyph on dark), `blank` (dark) or `ok` (green with a tick). */
export function drawLaptop(fb: Framebuffer, left: number, top: number, screen: "bug" | "blank" | "ok"): void {
  const { width: w } = LAPTOP_SIZE;
  fillRect(fb, left + 2, top, w - 4, 19, LAPTOP_EDGE);
  fillRect(fb, left + 3, top + 1, w - 6, 17, LAPTOP_BODY);
  const sx = left + 5;
  const sy = top + 3;
  const [sw, sh] = [w - 10, 13];
  fillRect(fb, sx, sy, sw, sh, screen === "ok" ? SCREEN_GREEN : SCREEN_DARK);
  const [cx, cy] = [sx + Math.floor(sw / 2), sy + Math.floor(sh / 2)];
  if (screen === "bug") {
    fillRect(fb, cx - 1, cy - 1, 3, 3, RED);
    fb.set(cx, cy - 2, RED);
    for (const [dx, dy] of [
      [-2, -1],
      [-3, -2],
      [-2, 1],
      [-3, 2],
      [2, -1],
      [3, -2],
      [2, 1],
      [3, 2],
    ] as const)
      fb.set(cx + dx, cy + dy, RED);
  } else if (screen === "ok") {
    for (const [dx, dy] of [
      [-3, 0],
      [-2, 1],
      [-1, 2],
      [0, 1],
      [1, 0],
      [2, -1],
      [3, -2],
      [4, -3],
    ] as const) {
      fb.set(cx + dx, cy + dy, PURE_WHITE);
      fb.set(cx + dx, cy + dy + 1, PURE_WHITE);
    }
  }
  fillRect(fb, left, top + 19, w, 4, LAPTOP_BODY);
  strokeRect(fb, left, top + 19, w, 4, LAPTOP_EDGE);
  fillRect(fb, left + 12, top + 22, w - 24, 1, LAPTOP_EDGE);
  fillRect(fb, left + 3, top + 21, w - 6, 1, LAPTOP_EDGE);
}

export const LOCK_SIZE = PADLOCK_SIZE;
const T1 = hex("#40e0f0");
const T2 = hex("#f060e0");

/** A padlock that cracks: `crack` (0 to 1) pulls its halves apart along a white split, over a gold flash. */
export function drawCrackedLock(fb: Framebuffer, left: number, top: number, crack: number): void {
  if (crack <= 0) {
    drawPadlock(fb, left, top, 0);
    return;
  }
  const { width: w, height: h } = PADLOCK_SIZE;
  const gap = Math.round(crack * 3);
  const tmp = new Framebuffer(w + 32, h);
  drawPadlock(tmp, 16, 0, 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = tmp.get(16 + x, y);
      if (c === 0) continue;
      fb.set(left + x + (x < 5 + (y % 2) ? -gap : gap), top + y, c);
    }
  }
  for (let y = 3; y < h; y++) fb.set(left + 5 + (y % 2), top + y, PURE_WHITE);
}

/** A thread lane: its label at (x, y) and a two-pixel line from there to `head`, ending in an arrow head. */
export function drawThread(fb: Framebuffer, x: number, y: number, label: string, head: number, color: Color): void {
  drawTiny(fb, label, x, y - 1, color);
  const h = Math.round(head);
  const start = x + tinyWidth(label) + 2;
  if (h - 2 > start) fillRect(fb, start, y, h - 2 - start, 2, color);
  fillRect(fb, h - 2, y - 2, 1, 6, color);
  fillRect(fb, h - 1, y - 1, 1, 4, color);
  fillRect(fb, h, y, 1, 2, color);
}

export const THREAD_COLORS = [T1, T2] as const;

const CI_GREEN = hex("#2f9a4a");
const CI_RED = hex("#e04030");
const MERGED_PURPLE = hex("#8250df");
export const CI_SIZE = { width: 4 * 6 + 3 + tinyWidth("PASSED") + 4 + 3, height: 21 };

export interface CiState {
  seed: number;
  /** The dots and badge settle: all green, PASSED. */
  settled: boolean;
  retry: boolean;
  merged: boolean;
}

/** A dark CI strip: four test dots and a status badge flicking green and red (from `seed`) until `settled`; `RETRY X3` below, then a purple MERGED badge. */
export function drawCiStrip(fb: Framebuffer, left: number, top: number, s: CiState): void {
  const { width: w, height: h } = CI_SIZE;
  darkCard(fb, left, top, w, h);
  for (let i = 0; i < 4; i++) {
    const good = s.settled || noise(i, s.seed) < 0.5;
    fillRect(fb, left + 3 + i * 6, top + 4, 5, 5, good ? CI_GREEN : CI_RED);
  }
  const good = s.settled || noise(9, s.seed) < 0.5;
  const label = s.settled ? "PASSED" : good ? "PASS" : "FAIL";
  const bw = tinyWidth("PASSED") + 4;
  const bx = left + w - 3 - bw;
  fillRect(fb, bx, top + 3, bw, 7, good ? CI_GREEN : CI_RED);
  drawTiny(fb, label, bx + Math.floor((bw - tinyWidth(label)) / 2), top + 5, PURE_WHITE);
  if (s.merged) {
    fillRect(fb, left + 3, top + 12, w - 6, 7, MERGED_PURPLE);
    drawTiny(fb, "MERGED", left + Math.floor((w - tinyWidth("MERGED")) / 2), top + 14, PURE_WHITE);
  } else if (s.retry) {
    drawTiny(fb, "RETRY X3", left + 3, top + 14, YELLOW);
  }
}

export const WARNING_HEADER = "NOT PRIVATE";
export const WARNING_BUTTON = "BACK TO SAFETY";
export const WARNING_SIZE = { width: tinyWidth(WARNING_BUTTON) + 10, height: 31 };
const WARN_TRIANGLE = hex("#d83020");

/** Where the BACK TO SAFETY button sits in the warning card (top left, size). */
export function warningButton(left: number, top: number): Rect {
  return { x: left + 3, y: top + 19, w: WARNING_SIZE.width - 6, h: 9 };
}

/** A browser warning window: a red ⚠ triangle, NOT PRIVATE and a blue BACK TO SAFETY button, `pressed` darkening it; the pointer (if any) is at `pointer`. */
export function drawWarningCard(
  fb: Framebuffer,
  left: number,
  top: number,
  pointer: { x: number; y: number } | null,
  pressed: boolean,
): void {
  const { width: w, height: h } = WARNING_SIZE;
  fillRect(fb, left, top, w, h, WINDOW_EDGE);
  fillRect(fb, left + 1, top + 1, w - 2, h - 2, WINDOW);
  for (let r = 0; r < 10; r++) {
    const half = Math.floor(r / 2);
    fillRect(fb, left + 8 - half, top + 3 + r, 2 * half + 1, 1, WARN_TRIANGLE);
  }
  fillRect(fb, left + 8, top + 7, 1, 3, PURE_WHITE);
  fb.set(left + 8, top + 11, PURE_WHITE);
  drawTiny(fb, WARNING_HEADER, left + 18, top + 6, BUTTON_TEXT);
  const b = warningButton(left, top);
  fillRect(fb, b.x, b.y, b.w, b.h, WINDOW_EDGE);
  fillRect(fb, b.x + 1, b.y + 1, b.w - 2, b.h - 2, pressed ? hex("#1c448c") : WINDOW_BLUE);
  drawTiny(
    fb,
    WARNING_BUTTON,
    b.x + Math.floor((b.w - tinyWidth(WARNING_BUTTON)) / 2),
    b.y + 2 + (pressed ? 1 : 0),
    PURE_WHITE,
  );
  if (pointer) drawPointer(fb, Math.round(pointer.x), Math.round(pointer.y));
}

const SEAL = hex("#d02838");
const SEAL_LIGHT = hex("#ff6a70");
const SEAL_DARK = hex("#7c1020");

/** A red wax seal centred on (x, y), `squash` (0 to 1) flattening it into the card. */
export function drawWaxSeal(fb: Framebuffer, x: number, y: number, squash = 0, tails = false): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  if (tails) {
    for (let i = 3; i < 7; i++) {
      fb.set(cx - 2 - (i > 4 ? 1 : 0), cy + i, SEAL);
      fb.set(cx + 1 + (i > 4 ? 1 : 0), cy + i, SEAL);
      fb.set(cx - 1 - (i > 4 ? 1 : 0), cy + i, SEAL_DARK);
      fb.set(cx + 2 + (i > 4 ? 1 : 0), cy + i, SEAL_DARK);
    }
  }
  const [rx, ry] = [4 + squash * 1.5, 4 - squash * 1.5];
  fillEllipse(fb, cx, cy + 1, rx, ry, SEAL_DARK);
  fillEllipse(fb, cx, cy, rx, ry, SEAL);
  fb.set(cx - 1, cy - 1, SEAL_LIGHT);
  fb.set(cx, cy - 1, SEAL_LIGHT);
  fb.set(cx - 1, cy, SEAL_LIGHT);
}

export const SELF_SIGNED_SIZE = { width: tinyWidth("SUBJECT: CERT") + 10, height: 24 };

/** The seal's resting place on the certificate card at (left, top). */
export function sealSpot(left: number, top: number): { x: number; y: number } {
  return { x: left + SELF_SIGNED_SIZE.width - 9, y: top + 18 };
}

/** A cream certificate card: ISSUER: CERT and SUBJECT: CERT, a signature line, and the wax seal when `sealed` (squashed by `squash`). */
export function drawSelfSigned(fb: Framebuffer, left: number, top: number, sealed: boolean, squash: number): void {
  const { width: w, height: h } = SELF_SIGNED_SIZE;
  fillRect(fb, left, top, w, h, CREAM_EDGE);
  fillRect(fb, left + 1, top + 1, w - 2, h - 2, CREAM);
  drawTiny(fb, "ISSUER: CERT", left + 3, top + 3, INK);
  drawTiny(fb, "SUBJECT: CERT", left + 3, top + 9, INK);
  fillRect(fb, left + 3, top + 20, w - 18, 1, INK_FAINT);
  if (sealed) {
    const c = sealSpot(left, top);
    drawWaxSeal(fb, c.x, c.y, squash);
  }
}

/** The width of the loop arrow: it leaves the card's right edge and hooks back up to the Cert. */
export const LOOP_WIDTH = 10;

/** A thin red hooked arrow starting at (x, y) and heading right, `t` (0 to 1) drawing it on, ending in an arrow head. */
export function drawLoopArrow(fb: Framebuffer, x: number, y: number, t: number): void {
  const path: [number, number][] = [];
  for (let i = 0; i <= 4; i++) path.push([i, 0]);
  for (let i = 1; i <= 4; i++) path.push([4, -i]);
  for (let i = 5; i <= LOOP_WIDTH - 1; i++) path.push([i, -4]);
  const shown = Math.ceil(path.length * t);
  path.slice(0, shown).forEach(([dx, dy]) => {
    fb.set(x + dx, y + dy, SEAL);
  });
  if (t >= 1) {
    const [hx, hy] = [x + LOOP_WIDTH - 1, y - 4];
    for (const [dx, dy] of [
      [-1, -1],
      [-1, 1],
      [-2, -2],
      [-2, 2],
    ] as const)
      fb.set(hx + dx, hy + dy, SEAL);
  }
}

const HAND_ART = [
  "....OOOOO.....",
  "OOOOOHHHHOOOO.",
  "OCCOHHHHHHHHHO",
  "OCCOHHHHOOOOOO",
  "OCCOHHHHHHHHHO",
  "OCCOHHHHOOOOOO",
  "OCCOHHHHHHHHO.",
  "OOOOHHHHHOOOO.",
  "....OOOOO.....",
];
export const HAND_SIZE = { width: 21, height: 13 };
const HAND_OUTLINE = hex("#2a2418");

/** A cartoon hand reaching right (or left when `flip`): `glove` is the white glove with a blue cuff, otherwise a skin-tone hand with a yellowed cuff. (left, top) is its top left. */
export function drawHand(fb: Framebuffer, left: number, top: number, glove: boolean, flip: boolean): void {
  [left, top] = [Math.round(left), Math.round(top)];
  const palette: Record<string, Color> = {
    O: HAND_OUTLINE,
    H: glove ? PURE_WHITE : hex("#f0c8a0"),
    C: glove ? hex("#3878c8") : hex("#efe2b8"),
  };
  const [sw, sh] = [HAND_ART[0]?.length ?? 1, HAND_ART.length];
  for (let y = 0; y < HAND_SIZE.height; y++) {
    const row = HAND_ART[Math.floor((y * sh) / HAND_SIZE.height)] ?? "";
    for (let x = 0; x < HAND_SIZE.width; x++) {
      const c = palette[row[Math.floor((x * sw) / HAND_SIZE.width)] ?? "."];
      if (c !== undefined) fb.set(left + (flip ? HAND_SIZE.width - 1 - x : x), top + y, c);
    }
  }
}

/** A red ✕, 7×7 with a one-pixel dark outline, centred on (x, y). */
export function drawCross(fb: Framebuffer, x: number, y: number): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  for (const [color, grow] of [
    [HAND_OUTLINE, 1],
    [RED, 0],
  ] as const) {
    for (let i = -3; i <= 3; i++) {
      for (const [sx, sy] of [
        [i, i],
        [i, -i],
      ] as const)
        fillRect(fb, cx + sx - grow, cy + sy - grow, 1 + 2 * grow, 1 + 2 * grow, color);
    }
  }
}
