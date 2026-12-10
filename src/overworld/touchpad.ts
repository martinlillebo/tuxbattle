/** The office's on-screen controls for touch: a D-pad at the bottom left and A and B at the bottom right. */

import { drawTiny, hex, mix, tinyWidth } from "../draw";
import type { Framebuffer } from "../framebuffer";
import type { Command } from "../input";
import { BLACK, PURE_WHITE } from "../palette";

export type Part = "up" | "down" | "left" | "right" | "confirm" | "back";

const SIZE = 40;
const PAD_X = 6;
const PAD_Y = 114;
const CX = PAD_X + SIZE / 2;
const CY = PAD_Y + SIZE / 2;
/** Half the width of the cross's arms. */
const ARM = 7;
const RADIUS = 9;
const BUTTONS = {
  confirm: { x: 218, y: 130, label: "A" },
  back: { x: 196, y: 142, label: "B" },
} as const;
/** Fingers are fatter than the buttons look. */
const BUTTON_REACH = 12;
const PAD_REACH = SIZE / 2 + 3;
const RED = hex("#d83848");
const GLASS = hex("#202838");

/** Which part of the controls a point is on: the D-pad's nearest arm or the nearest button, if any. */
export function partAt(x: number, y: number): Part | null {
  const dx = x - CX;
  const dy = y - CY;
  if (Math.abs(dx) <= PAD_REACH && Math.abs(dy) <= PAD_REACH) {
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
    return dy > 0 ? "down" : "up";
  }
  let best: Part | null = null;
  let bestDistance = BUTTON_REACH;
  for (const part of ["confirm", "back"] as const) {
    const b = BUTTONS[part];
    const d = Math.hypot(x - b.x, y - b.y);
    if (d <= bestDistance) {
      best = part;
      bestDistance = d;
    }
  }
  return best;
}

export const commandOf = (part: Part): Command => part;

function inCross(x: number, y: number): boolean {
  const dx = Math.abs(x - CX + 0.5);
  const dy = Math.abs(y - CY + 0.5);
  return (dx <= ARM && dy <= SIZE / 2) || (dy <= ARM && dx <= SIZE / 2);
}

function inArm(part: Part, x: number, y: number): boolean {
  const dx = x - CX + 0.5;
  const dy = y - CY + 0.5;
  if (part === "right") return dx > ARM - 1 && Math.abs(dy) <= ARM;
  if (part === "left") return dx < -(ARM - 1) && Math.abs(dy) <= ARM;
  if (part === "down") return dy > ARM - 1 && Math.abs(dx) <= ARM;
  return dy < -(ARM - 1) && Math.abs(dx) <= ARM;
}

function blend(fb: Framebuffer, x: number, y: number, color: number, t: number): void {
  if (x < 0 || y < 0 || x >= fb.width || y >= fb.height) return;
  fb.pixels[y * fb.width + x] = mix(fb.get(x, y), color, t);
}

function arrow(fb: Framebuffer, part: Part, lit: boolean): void {
  const t = lit ? 0.95 : 0.7;
  const [ux, uy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[part as "up"] ?? [0, 0];
  const tx = CX + ux * 14;
  const ty = CY + uy * 14;
  for (let i = 0; i < 4; i++) {
    for (let j = -(3 - i); j <= 3 - i; j++) {
      const x = ux !== 0 ? tx - ux * (i - 2) : tx + j;
      const y = uy !== 0 ? ty - uy * (i - 2) : ty + j;
      blend(fb, Math.floor(x - 0.5 + 0.5), Math.floor(y), PURE_WHITE, t);
    }
  }
}

function disc(fb: Framebuffer, cx: number, cy: number, pressed: boolean): void {
  for (let y = cy - RADIUS - 1; y <= cy + RADIUS; y++) {
    for (let x = cx - RADIUS - 1; x <= cx + RADIUS; x++) {
      const d = Math.hypot(x - cx + 0.5, y - cy + 0.5);
      if (d > RADIUS) continue;
      if (d > RADIUS - 1.2) blend(fb, x, y, PURE_WHITE, 0.8);
      else blend(fb, x, y, pressed ? PURE_WHITE : RED, pressed ? 0.6 : 0.62);
    }
  }
}

/** Draw the controls translucent over whatever is on screen; pressed parts are brighter and sunk one pixel. */
export function drawTouchpad(fb: Framebuffer, pressed: ReadonlySet<Part>): void {
  for (let y = PAD_Y; y < PAD_Y + SIZE; y++) {
    for (let x = PAD_X; x < PAD_X + SIZE; x++) {
      if (!inCross(x, y)) continue;
      const edge = !inCross(x - 1, y) || !inCross(x + 1, y) || !inCross(x, y - 1) || !inCross(x, y + 1);
      const lit = (["up", "down", "left", "right"] as const).some((p) => pressed.has(p) && inArm(p, x, y));
      if (edge) blend(fb, x, y, PURE_WHITE, 0.8);
      else blend(fb, x, y, lit ? PURE_WHITE : GLASS, lit ? 0.55 : 0.6);
    }
  }
  for (const p of ["up", "down", "left", "right"] as const) arrow(fb, p, pressed.has(p));
  for (const part of ["confirm", "back"] as const) {
    const b = BUTTONS[part];
    const down = pressed.has(part);
    disc(fb, b.x, b.y, down);
    const y = b.y - 3 + (down ? 1 : 0);
    drawTiny(fb, b.label, b.x - Math.floor(tinyWidth(b.label) / 2), y, down ? BLACK : PURE_WHITE);
  }
}
