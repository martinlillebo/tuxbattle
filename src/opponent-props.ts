/** Props for the Opponents' Move animations: Fork Bomb's copies, the Observer effect's magnifying glass, Midnight UTC's clock and padlock, and the DNS haiku card. */

import { drawTiny, fillEllipse, fillRect, hex, mix, strokeRect, tinyWidth } from "./draw";
import { BOX_WIDTH, BOXES, TAIL } from "./field";
import type { Color, Framebuffer } from "./framebuffer";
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
export function drawMiniBomb(fb: Framebuffer, x: number, y: number, flicker: boolean): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  fillEllipse(fb, cx, cy, BOMB_RADIUS, BOMB_RADIUS, BOMB_RIM);
  fillEllipse(fb, cx, cy, BOMB_RADIUS - 1, BOMB_RADIUS - 1, BOMB_BODY);
  for (const ex of [cx - 3, cx + 1]) {
    fillRect(fb, ex, cy - 1, 2, 2, PURE_WHITE);
    fb.set(ex + (ex < cx ? 0 : 1), cy - 2, BOMB_BODY);
  }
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
