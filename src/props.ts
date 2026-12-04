/** Props: what a Move animation draws on the field for a moment: git bisect's commits, a calendar page, an arrow. */

import { drawTiny, fillRect, hex, mix, tinyWidth } from "./draw";
import type { Color, Framebuffer } from "./framebuffer";
import { GOLD, TEXT } from "./palette";

/** Something drawn over the Combatants and under the effects. */
export type Prop = (fb: Framebuffer) => void;

export const COMMIT = TEXT;
export const COMMIT_GOOD = hex("#5ad86a");
export const COMMIT_BAD = hex("#9a3a44");
export const FIRST_BAD = hex("#ff3030");
export const PROBE = GOLD;
const GRAPH_LINE = hex("#8898b0");
const PANE = hex("#101418");

const BINDING = hex("#3a3a44");
export const PAGE_HEADER = hex("#d82828");
const PAGE_HEADER_TEXT = hex("#fff8f0");
const PAGE = hex("#f8f6ec");
const PAGE_TEXT = hex("#202028");
export const PUSH_EDGE = hex("#ff5a1a");
const PUSH_CORE = GOLD;
const PUSH_GHOST = hex("#a03010");

export const DAY = "FRI";
export const TIME = "16:55";
export const DOT = 4;

/** Where `count` commits go between `left` and `right`: evenly spread and centred. Returns each one's left edge. */
export function commitRow(left: number, right: number, count: number): number[] {
  const room = Math.floor((right - left - DOT) / Math.max(1, count - 1));
  const spacing = Math.max(DOT + 1, Math.min(8, room));
  const width = spacing * (count - 1) + DOT;
  const start = Math.round((left + right - width) / 2);
  return Array.from({ length: count }, (_, i) => start + i * spacing);
}

/** A round commit, DOT pixels across, its top left at (x, y). */
export function drawCommit(fb: Framebuffer, x: number, y: number, color: Color): void {
  for (let dy = 0; dy < DOT; dy++) {
    for (let dx = 0; dx < DOT; dx++) {
      if ((dx === 0 || dx === DOT - 1) && (dy === 0 || dy === DOT - 1)) continue;
      fb.set(x + dx, y + dy, color);
    }
  }
}

/** A `git log --graph` row on a dark terminal strip: commits joined by a line, the dots' top at `y`. */
export function drawCommits(fb: Framebuffer, xs: number[], y: number, colors: Color[]): void {
  const first = xs[0];
  const last = xs[xs.length - 1];
  if (first === undefined || last === undefined) return;
  fillRect(fb, first - 3, y - 1, last + DOT - first + 6, DOT + 2, PANE);
  fillRect(fb, first + DOT, y + Math.floor(DOT / 2), last - first - DOT, 1, GRAPH_LINE);
  xs.forEach((x, i) => {
    drawCommit(fb, x, y, colors[i] ?? COMMIT);
  });
}

export const PAGE_SIZE = { width: tinyWidth(TIME) + 2, binding: 2, header: 10, body: 12 };
export const PAGE_HEIGHT = PAGE_SIZE.binding + PAGE_SIZE.header + PAGE_SIZE.body;

/** A tear-off desk calendar page: a binding strip, a red FRI header, and 16:55 on white, its colon ticking. */
export function drawCalendarPage(fb: Framebuffer, left: number, top: number, colon: boolean): void {
  const { width, binding, header, body } = PAGE_SIZE;
  fillRect(fb, left, top, width, binding, BINDING);
  fillRect(fb, left, top + binding, width, header, PAGE_HEADER);
  fillRect(fb, left, top + binding + header, width, body, PAGE);
  const centre = (text: string) => left + Math.floor((width - tinyWidth(text)) / 2);
  drawTiny(fb, DAY, centre(DAY), top + binding + Math.floor((header - 5) / 2), PAGE_HEADER_TEXT);
  drawTiny(
    fb,
    colon ? TIME : TIME.replace(":", " "),
    centre(TIME),
    top + binding + header + Math.floor((body - 5) / 2),
    PAGE_TEXT,
  );
}

/** `git push --force` as a fat flaming arrow pointing along `angle` (radians), its tip at (tipX, tipY). */
export function drawPushArrow(fb: Framebuffer, tipX: number, tipY: number, angle: number, ghost = false): void {
  const [length, head, shaft, spread] = [20, 9, 2, 6];
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const inside = (px: number, py: number): boolean => {
    const u = (px - tipX) * ux + (py - tipY) * uy;
    const v = Math.abs(-(px - tipX) * uy + (py - tipY) * ux);
    if (u >= -head && u <= 0) return v <= (spread * -u) / head;
    return u >= -length && u < -head && v <= shaft;
  };
  const reach = length + spread;
  for (let py = Math.floor(tipY - reach); py <= Math.ceil(tipY + reach); py++) {
    for (let px = Math.floor(tipX - reach); px <= Math.ceil(tipX + reach); px++) {
      const [cx, cy] = [px + 0.5, py + 0.5];
      if (!inside(cx, cy)) continue;
      const edge = ![
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].every(([dx, dy]) => inside(cx + (dx ?? 0), cy + (dy ?? 0)));
      const color = edge ? PUSH_EDGE : PUSH_CORE;
      fb.set(px, py, ghost ? mix(color, PUSH_GHOST, 0.6) : color);
    }
  }
}

const HUNK_HEADER = hex("#6ab4ff");
const HUNK_DEL = hex("#e85a5a");
const HUNK_ADD = hex("#5ad86a");

/** Each diff row's code as bar lengths in pixels: `@@`, two removed lines, two added. */
const HUNK_ROWS: { marker: "@" | "-" | "+"; bars: number[] }[] = [
  { marker: "@", bars: [10, 5] },
  { marker: "-", bars: [6, 8, 4] },
  { marker: "-", bars: [10, 5] },
  { marker: "+", bars: [6, 8, 5] },
  { marker: "+", bars: [8, 5, 3] },
];
export const HUNK_SIZE = { width: 32, row: 6, pad: 2 };
export const HUNK_HEIGHT = HUNK_ROWS.length * HUNK_SIZE.row + HUNK_SIZE.pad * 2;

/**
 * A diff hunk on a dark pane: a light-blue `@@` header, two red `-` rows, two green `+` rows, each code line a few bars.
 * `shown` rows are drawn (fractions don't count); `wiped` (0..1) blanks the red rows left to right; `fold` (0..1) shrinks the pane towards its centre, hiding the rows once past 0.4.
 */
export function drawDiffHunk(fb: Framebuffer, left: number, top: number, shown: number, wiped = 0, fold = 0): void {
  const { width, row, pad } = HUNK_SIZE;
  if (fold > 0.4) {
    const squash = (fold - 0.4) / 0.6;
    const w = Math.max(0, Math.round(width * (1 - squash)));
    const h = Math.max(0, Math.round(HUNK_HEIGHT * (1 - squash)));
    fillRect(fb, left + (width - w) / 2, top + (HUNK_HEIGHT - h) / 2, w, h, PANE);
    return;
  }
  fillRect(fb, left, top, width, HUNK_HEIGHT, PANE);
  const rows = Math.min(HUNK_ROWS.length, Math.floor(shown));
  for (let i = 0; i < rows; i++) {
    const { marker, bars } = HUNK_ROWS[i] ?? { marker: "@" as const, bars: [] };
    const y = top + pad + i * row;
    const color = marker === "@" ? HUNK_HEADER : marker === "-" ? HUNK_DEL : HUNK_ADD;
    if (marker !== "@") fillRect(fb, left + 2, y + 2, 3, 1, color);
    if (marker === "+") fillRect(fb, left + 3, y + 1, 1, 3, color);
    if (marker === "@") fillRect(fb, left + 2, y + 2, 2, 1, color);
    let x = left + 7;
    const wipeTo = left + 7 + Math.round((width - 9) * wiped);
    for (const bar of bars) {
      fillRect(fb, x, y + 1, bar, 3, color);
      x += bar + 2;
    }
    if (marker === "-" && wiped > 0) {
      fillRect(fb, left + 7, y + 1, wipeTo - left - 7, 3, PANE);
      fillRect(fb, left + 2, y + 2, wipeTo - left - 2, 1, HUNK_DEL);
    }
  }
}

const CARD = hex("#f8f6ec");
const CARD_HEADER = hex("#2a4a7a");
const CARD_HEADER_TEXT = hex("#f8f6ec");
const CARD_TEXT = hex("#202028");
const BOX_EDGE = hex("#6a7488");
export const TICK = hex("#1fae3a");

export const CONTROLS = ["1.1.1", "5.2.4", "6.1.10"];
export const CARD_SIZE = { width: tinyWidth("6.1.10") + 13, header: 8, row: 8, pad: 2, box: 5 };
export const CARD_HEIGHT = CARD_SIZE.header + CONTROLS.length * CARD_SIZE.row + CARD_SIZE.pad;

/** A CIS benchmark checklist card: a `CIS L2` header and three controls, each with a box that is ticked once `ticks` (0..3) reaches it. */
export function drawChecklist(fb: Framebuffer, left: number, top: number, ticks: number): void {
  const { width, header, row, pad, box } = CARD_SIZE;
  fillRect(fb, left, top, width, CARD_HEIGHT, CARD);
  fillRect(fb, left, top, width, header, CARD_HEADER);
  drawTiny(fb, "CIS L2", left + Math.floor((width - tinyWidth("CIS L2")) / 2), top + 1, CARD_HEADER_TEXT);
  CONTROLS.forEach((id, i) => {
    const y = top + header + pad + i * row - 1;
    const x = left + 3;
    fillRect(fb, x, y, box, box, BOX_EDGE);
    fillRect(fb, x + 1, y + 1, box - 2, box - 2, CARD);
    if (ticks >= i + 1) {
      for (const [dx, dy] of [
        [0, 2],
        [1, 3],
        [2, 2],
        [3, 1],
        [4, 0],
      ] as const) {
        fb.set(x + dx, y + dy, TICK);
        fb.set(x + dx, y + dy + 1, TICK);
      }
    }
    drawTiny(fb, id, x + box + 3, y, CARD_TEXT);
  });
}
