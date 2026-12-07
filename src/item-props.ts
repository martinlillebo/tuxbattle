/** Item props: what an Item's animation draws on the field for a moment: a rewind strip, a PLAY RECAP card, an etckeeper commit row. */

import { drawTiny, fillRect, hex, mix, tinyWidth } from "./draw";
import type { Color, Framebuffer } from "./framebuffer";
import { GOLD, PURE_WHITE, TEXT } from "./palette";
import { COMMIT_BAD, COMMIT_GOOD, commitRow, DOT, drawCommits } from "./props";

const PANE = hex("#101418");
const EDGE = hex("#2e3a48");
const TERM_GREEN = hex("#5ad86a");
const REWIND = hex("#6ab4ff");
const REWIND_DIM = hex("#3a5a88");
const FAILED_GREY = hex("#a0a0a8");
const DRIFT_YELLOW = hex("#c8a030");

function pane(fb: Framebuffer, left: number, top: number, width: number, height: number): void {
  fillRect(fb, left, top, width, height, EDGE);
  fillRect(fb, left + 1, top + 1, width - 2, height - 2, PANE);
}

const VIEWFINDER_ARM = 5;

/** A camera viewfinder: four white corner brackets, one pixel thick, around the box at (x, y) of size w × h. */
export function drawViewfinder(fb: Framebuffer, x: number, y: number, w: number, h: number): void {
  const arm = VIEWFINDER_ARM;
  for (const [cx, sx] of [
    [x, 1],
    [x + w - 1, -1],
  ] as const) {
    for (const [cy, sy] of [
      [y, 1],
      [y + h - 1, -1],
    ] as const) {
      for (let i = 0; i < arm; i++) {
        fb.set(cx + i * sx, cy, PURE_WHITE);
        fb.set(cx, cy + i * sy, PURE_WHITE);
      }
    }
  }
}

const TRIANGLE = 3;
export const REWIND_LABEL = "03:00";
export const REWIND_SIZE = { width: 3 + 2 * (TRIANGLE + 1) + 3 + tinyWidth(REWIND_LABEL) + 2, height: 11 };

/** A solid ◀ three pixels wide and five tall, its top left at (x, y). */
function drawBack(fb: Framebuffer, x: number, y: number, color: Color): void {
  for (let r = 0; r < 5; r++) fillRect(fb, x + Math.abs(r - 2), y + r, TRIANGLE - Math.abs(r - 2), 1, color);
}

/** A dark VCR strip with ◀◀ and `03:00`; `phase` (0 or 1) says which of the two arrows is lit. */
export function drawRewindStrip(fb: Framebuffer, left: number, top: number, phase: number): void {
  pane(fb, left, top, REWIND_SIZE.width, REWIND_SIZE.height);
  drawBack(fb, left + 3, top + 3, phase % 2 === 0 ? REWIND : REWIND_DIM);
  drawBack(fb, left + 3 + TRIANGLE + 1, top + 3, phase % 2 === 0 ? REWIND_DIM : REWIND);
  drawTiny(fb, REWIND_LABEL, left + 3 + 2 * (TRIANGLE + 1) + 3, top + 3, TEXT);
}

export const RECAP_ROWS = [
  { text: "OK=12", color: TERM_GREEN },
  { text: "CHANGED=3", color: GOLD },
  { text: "FAILED=0", color: FAILED_GREY },
] as const;
const RECAP_TITLE = "PLAY RECAP";
export const RECAP_SIZE = { width: tinyWidth(RECAP_TITLE) + 6, height: 4 * 6 + 3 };

/** Tiny text with `=`, which the 3×5 font lacks. */
function equalsText(fb: Framebuffer, text: string, x: number, y: number, color: Color): void {
  [...text].forEach((ch, i) => {
    if (ch !== "=") {
      drawTiny(fb, ch, x + i * 4, y, color);
      return;
    }
    fillRect(fb, x + i * 4, y + 1, 3, 1, color);
    fillRect(fb, x + i * 4, y + 3, 3, 1, color);
  });
}

/** Ansible's `PLAY RECAP` on a dark card: `shown` (0..3) result rows, green ok, yellow changed, a dimmed failed. */
export function drawRecap(fb: Framebuffer, left: number, top: number, shown: number): void {
  pane(fb, left, top, RECAP_SIZE.width, RECAP_SIZE.height);
  drawTiny(fb, RECAP_TITLE, left + 3, top + 3, TEXT);
  RECAP_ROWS.forEach((row, i) => {
    if (i < Math.floor(shown)) equalsText(fb, row.text, left + 3, top + 9 + i * 6, row.color);
  });
}

export const REVERT_COMMITS = 5;
/** The commit HEAD steps back to; the ones after it are the drift. */
export const REVERT_TARGET = 2;
export const REVERT_SIZE = { width: 36, height: 21 };
const HEAD = "HEAD";

/**
 * etckeeper's `git log`: five commits, the last two drifted (yellow, red). A HEAD marker sits at commit `head`
 * (fractions between commits allowed) and the drift fades by `fade` (0..1), gone at 1.
 */
export function drawRevert(fb: Framebuffer, left: number, top: number, head: number, fade: number): void {
  const { width, height } = REVERT_SIZE;
  pane(fb, left, top, width, height);
  const xs = commitRow(left + 3, left + width - 3, REVERT_COMMITS);
  const y = top + 8;
  const kept = fade >= 1 ? REVERT_TARGET + 1 : REVERT_COMMITS;
  const drift = [DRIFT_YELLOW, COMMIT_BAD];
  const colors = xs.map((_, i) => {
    if (i <= REVERT_TARGET) return i === REVERT_TARGET && head <= REVERT_TARGET ? TERM_GREEN : COMMIT_GOOD;
    return mix(drift[i - REVERT_TARGET - 1] ?? COMMIT_BAD, PANE, Math.max(0, fade));
  });
  drawCommits(fb, xs.slice(0, kept), y, colors);
  const x0 = xs[0] ?? left;
  const x1 = xs[REVERT_COMMITS - 1] ?? left;
  const hx = Math.round(x0 + ((x1 - x0) * head) / (REVERT_COMMITS - 1));
  for (let r = 0; r < 3; r++) fillRect(fb, hx + r, top + 3 + r, 5 - 2 * r, 1, GOLD);
  const labelX = Math.min(
    Math.max(hx + 2 - Math.floor(tinyWidth(HEAD) / 2), left + 2),
    left + width - 2 - tinyWidth(HEAD),
  );
  drawTiny(fb, HEAD, labelX, y + DOT + 2, GOLD);
}

const BOX_OUTLINE = hex("#5a3a1a");
const BOX_CARD = hex("#c8914f");
const BOX_RIM = hex("#9a6a38");
const BOX_FLOOR = hex("#ecd4a0");
const BOX_LID_UNDER = hex("#e4c488");
const BOX_LOGO = hex("#d83a2a");
const CRUST = hex("#d89a40");
const SAUCE = hex("#d84a2a");
const CHEESE = hex("#f4cc50");
const CUT = hex("#c8962c");
const PEPPERONI = hex("#a82818");
const STEAM = hex("#ffffff");
const LOGO_TEXT = "PIZZA";

export const PIZZA_SLICES = 8;
/** Slices eaten when the Team is done: there is always one left over. */
export const PIZZA_EATEN = PIZZA_SLICES - 1;
export const PIZZA_SIZE = { width: 38, height: 22 };
const LID_H = 8;
const PIZZA_RX = 12;
const PIZZA_RY = 5.4;
const PIZZA_PEPPERONI = [
  [-7, 0],
  [-3, -3],
  [2, -3],
  [6, 0],
  [-3, 2],
  [2, 2],
  [0, 0],
] as const;

/** Slice index (0 at twelve o'clock, clockwise) of the point (dx, dy) from the ellipse's centre, and how far into it (0..1). */
function sliceAt(dx: number, dy: number): { slice: number; frac: number } {
  const turn = (Math.atan2(dx / PIZZA_RX, -dy / PIZZA_RY) / (2 * Math.PI) + 1) % 1;
  const scaled = turn * PIZZA_SLICES;
  return { slice: Math.floor(scaled), frac: scaled - Math.floor(scaled) };
}

function boxed(fb: Framebuffer, x: number, y: number, w: number, h: number, edge: Color, face: Color): void {
  fillRect(fb, x, y, w, h, edge);
  fillRect(fb, x + 1, y + 1, w - 2, h - 2, face);
}

/**
 * A pizza box seen from slightly above: `lid` 0 closed (its top face and logo), 1 half open, 2 open (the lid standing
 * behind, the base in front with an elliptical pizza cut into eight slices, the first `eaten` gone). `steam` (0 or 1)
 * animates the wisps over a full pizza.
 */
export function drawPizzaBox(
  fb: Framebuffer,
  left: number,
  top: number,
  lid: number,
  eaten: number,
  steam: number,
): void {
  const { width, height } = PIZZA_SIZE;
  const textX = left + Math.floor((width - tinyWidth(LOGO_TEXT)) / 2);
  if (lid <= 0) {
    boxed(fb, left, top, width, height, BOX_OUTLINE, BOX_CARD);
    drawTiny(fb, LOGO_TEXT, textX, top + 8, BOX_LOGO);
    fillRect(fb, left + 6, top + 15, width - 12, 1, BOX_LOGO);
    return;
  }
  const baseTop = top + LID_H;
  boxed(fb, left, baseTop, width, height - LID_H, BOX_OUTLINE, BOX_RIM);
  fillRect(fb, left + 2, baseTop + 1, width - 4, height - LID_H - 3, BOX_FLOOR);
  if (lid < 2) {
    boxed(fb, left + 1, top + 4, width - 2, 4, BOX_OUTLINE, BOX_LID_UNDER);
    return;
  }
  boxed(fb, left + 1, top, width - 2, LID_H, BOX_OUTLINE, BOX_LID_UNDER);
  drawTiny(fb, LOGO_TEXT, textX, top + 1, BOX_LOGO);
  const cx = left + Math.floor(width / 2);
  const cy = baseTop + 6;
  for (let y = -5; y <= 5; y++) {
    for (let x = -PIZZA_RX; x <= PIZZA_RX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const n = Math.hypot(px / PIZZA_RX, py / PIZZA_RY);
      if (n > 1) continue;
      const { slice, frac } = sliceAt(px, py);
      if (slice < eaten) continue;
      let color = n > 0.78 ? CRUST : n > 0.66 ? SAUCE : CHEESE;
      if (n > 0.3 && (frac < 0.04 || frac > 0.96) && color === CHEESE) color = CUT;
      fb.set(cx + x, cy + y, color);
    }
  }
  for (const [x, y] of PIZZA_PEPPERONI) {
    if (sliceAt(x, y).slice < eaten) continue;
    fillRect(fb, cx + x, cy + y, 2, 2, PEPPERONI);
  }
  for (let k = 0; k < eaten; k++) {
    const angle = ((k + 0.5) / PIZZA_SLICES) * 2 * Math.PI;
    fb.set(
      cx + Math.round(Math.sin(angle) * PIZZA_RX * 0.6),
      cy + Math.round(-Math.cos(angle) * PIZZA_RY * 0.6),
      CRUST,
    );
  }
  if (eaten === 0) {
    for (const wx of [-5, 4]) {
      for (let i = 0; i < 3; i++) fb.set(cx + wx + ((i + steam) % 2), cy - 1 - i, STEAM);
    }
  }
}

const BOARD = hex("#e8e8e2");
const BOARD_FRAME = hex("#3a4250");
const HEAD_GREEN = hex("#2e9a48");
const HEAD_RED = hex("#c83a3a");
const HEAD_BLUE = hex("#3a6ac8");
const NOTE_GREEN = hex("#7ae08a");
const NOTE_PINK = hex("#f4909c");
const NOTE_INK = hex("#4a5a50");
const NONE_GREY = hex("#6a6a74");

export const RETRO_COLUMNS = [
  { title: "WELL", head: HEAD_GREEN, note: NOTE_GREEN },
  { title: "BAD", head: HEAD_RED, note: NOTE_PINK },
  { title: "TODO", head: HEAD_BLUE, note: NONE_GREY },
] as const;
/** Notes in the order they pop in: the column they land in. */
export const RETRO_NOTES = [0, 1, 0, 1, 0] as const;
const COLUMN_W = 17;
export const RETRO_SIZE = { width: 3 * (COLUMN_W + 1) + 2, height: 22 };

/**
 * A whiteboard retro: WELL, BAD and TODO as coloured header strips. The first `notes` of RETRO_NOTES have popped in as
 * sticky notes; `none` writes NONE in the TODO column.
 */
export function drawRetro(fb: Framebuffer, left: number, top: number, notes: number, none: boolean): void {
  const { width, height } = RETRO_SIZE;
  fillRect(fb, left, top, width, height, BOARD_FRAME);
  fillRect(fb, left + 1, top + 1, width - 2, height - 2, BOARD);
  RETRO_COLUMNS.forEach((col, c) => {
    const x = left + 1 + c * (COLUMN_W + 1);
    fillRect(fb, x, top + 1, COLUMN_W, 7, col.head);
    drawTiny(fb, col.title, x + Math.floor((COLUMN_W - tinyWidth(col.title)) / 2), top + 2, PURE_WHITE);
  });
  const filled = [0, 0, 0];
  RETRO_NOTES.slice(0, notes).forEach((c) => {
    const row = filled[c] ?? 0;
    filled[c] = row + 1;
    const x = left + 1 + c * (COLUMN_W + 1) + 1;
    const y = top + 9 + row * 4;
    fillRect(fb, x, y, COLUMN_W - 2, 3, RETRO_COLUMNS[c]?.note ?? NOTE_GREEN);
    fillRect(fb, x + 2, y + 1, COLUMN_W - 6, 1, NOTE_INK);
  });
  if (none) drawTiny(fb, "NONE", left + 1 + 2 * (COLUMN_W + 1) + 0, top + 11, NONE_GREY);
}
