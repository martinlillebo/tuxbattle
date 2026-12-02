/** Props: what a Move animation draws on the field for a moment: git bisect's commits, a calendar page, an arrow. */

import { drawTiny, fillRect, hex, mix, tinyWidth } from "./draw";
import type { Color, Framebuffer } from "./framebuffer";

/** Something drawn over the Combatants and under the effects. */
export type Prop = (fb: Framebuffer) => void;

export const COMMIT = hex("#e8eef8");
export const COMMIT_GOOD = hex("#5ad86a");
export const COMMIT_BAD = hex("#9a3a44");
export const FIRST_BAD = hex("#ff3030");
export const PROBE = hex("#ffe060");
const GRAPH_LINE = hex("#8898b0");
const PANE = hex("#101418");

const BINDING = hex("#3a3a44");
export const PAGE_HEADER = hex("#d82828");
const PAGE_HEADER_TEXT = hex("#fff8f0");
const PAGE = hex("#f8f6ec");
const PAGE_TEXT = hex("#202028");
export const PUSH_EDGE = hex("#ff5a1a");
const PUSH_CORE = hex("#ffe060");
const PUSH_GHOST = hex("#a03010");

export const DAY = "FRI";
export const TIME = "16:55";
export const DOT = 5;

/** Where `count` commits go between `left` and `right`: evenly spread and centred. Returns each one's left edge. */
export function commitRow(left: number, right: number, count: number): number[] {
  const room = Math.floor((right - left - DOT) / Math.max(1, count - 1));
  const spacing = Math.max(DOT + 1, Math.min(12, room));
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
