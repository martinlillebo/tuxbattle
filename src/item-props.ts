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
