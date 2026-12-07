/** Status marks: lasting signs of a Combatant's status, worked out from its snapshot and the idle clock. */

import { hex, mix, type Picture } from "./draw";
import type { Color } from "./framebuffer";
import { PURE_WHITE, SILHOUETTE } from "./palette";

export interface Dot {
  x: number;
  y: number;
  color: Color;
}

export const CONFUSED_FRONT = hex("#ffd84a");
export const CONFUSED_BACK = hex("#b08a20");
export const ORBIT_SECONDS = 1.4;
export const GLINT_CORE = PURE_WHITE;
export const GLINT_RAYS = hex("#9ccfff");
export const GLINT_EVERY = 2.5;
export const GLINT_SECONDS = 0.4;
export const SAG = hex("#8080b0");
export const SAG_STEPS = 3;
export const POWER = hex("#ff8a30");
export const POWER_EVERY = 2.5;
export const POWER_SECONDS = 0.6;
export const DULL = hex("#80808a");
export const DULL_STEP = 0.15;
export const DULL_STEPS = 3;
export const SHIMMER_EVERY = 1.6;
export const SHIMMER_SECONDS = 0.3;

export interface Orbiter {
  /** Top left of the `?`. */
  x: number;
  y: number;
  front: boolean;
  color: Color;
}

const HEAD_TOPS = new WeakMap<Picture, number>();

/** The first row of a picture with an opaque pixel (0 if it has none). */
export function headTop(pic: Picture): number {
  const known = HEAD_TOPS.get(pic);
  if (known !== undefined) return known;
  let top = 0;
  search: for (let r = 0; r < pic.height; r++) {
    for (let c = 0; c < pic.width; c++) {
      if ((pic.pixels[r * pic.width + c] ?? 0) >>> 24 !== 0) {
        top = r;
        break search;
      }
    }
  }
  HEAD_TOPS.set(pic, top);
  return top;
}

/** Two question marks circling the top of a head: where each is, and whether it passes in front. */
export function confusion(cx: number, top: number, width: number, t: number, minY = 0): Orbiter[] {
  const angle = (2 * Math.PI * t) / ORBIT_SECONDS;
  return [angle, angle + Math.PI].map((a) => {
    const front = Math.sin(a) >= 0;
    return {
      x: Math.round(cx + Math.cos(a) * width * 0.42 - 3),
      y: Math.max(minY, Math.round(top - 5 + Math.sin(a) * 2)),
      front,
      color: front ? CONFUSED_FRONT : CONFUSED_BACK,
    };
  });
}

/** A four-pointed twinkle centred on (x, y): rays grow and shrink, then nothing for a while. */
export function glint(x: number, y: number, t: number): Dot[] {
  const phase = t % GLINT_EVERY;
  if (phase >= GLINT_SECONDS) return [];
  const reach = 1 + Math.round(2 * Math.sin((Math.PI * phase) / GLINT_SECONDS));
  const cx = Math.round(x);
  const cy = Math.round(y);
  const out: Dot[] = [{ x: cx, y: cy, color: GLINT_CORE }];
  for (let step = 1; step <= reach; step++) {
    for (const [ux, uy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      out.push({ x: cx + ux * step, y: cy + uy * step, color: step === 1 ? GLINT_CORE : GLINT_RAYS });
    }
  }
  return out;
}

/** The lower half's bottom edges repeated below the sprite: the lower the Defense stage, the deeper (to -3). */
export function sag(pic: Picture, left: number, top: number, stage: number): Dot[] {
  const depth = Math.min(SAG_STEPS, -stage);
  if (depth <= 0) return [];
  const solid = (c: number, r: number) => r < pic.height && (pic.pixels[r * pic.width + c] ?? 0) >>> 24 !== 0;
  const out: Dot[] = [];
  for (let c = 0; c < pic.width; c++) {
    for (let r = Math.floor(pic.height / 2); r < pic.height; r++) {
      if (!solid(c, r) || solid(c, r + 1)) continue;
      for (let d = 1; d <= depth && !solid(c, r + d); d++) out.push({ x: left + c, y: top + r + d, color: SAG });
    }
  }
  return out;
}

/** Two stacked `^` chevrons centred on x, rising from y by `height` and then gone, every few seconds. */
export function chevrons(x: number, y: number, height: number, t: number): Dot[] {
  const phase = (t + POWER_EVERY / 2) % POWER_EVERY;
  if (phase >= POWER_SECONDS) return [];
  const rise = Math.round((phase / POWER_SECONDS) * height);
  const out: Dot[] = [];
  for (const lag of [0, 5]) {
    for (let r = 0; r < 3; r++) {
      for (const side of new Set([-r, r])) {
        for (let thick = 0; thick < 2; thick++) {
          out.push({ x: Math.round(x) + side, y: Math.round(y) - rise + lag + r + thick, color: POWER });
        }
      }
    }
  }
  return out;
}

/** How far a lowered Attack stage fades colours towards grey (0 to 0.45). */
export function dullAmount(stage: number): number {
  return stage < 0 ? DULL_STEP * Math.min(DULL_STEPS, -stage) : 0;
}

export function dull(color: Color, stage: number): Color {
  return stage < 0 ? mix(color, DULL, dullAmount(stage)) : color;
}

/** Whether an evasive Combatant is half there right now. */
export function shimmering(t: number): boolean {
  return t % SHIMMER_EVERY < SHIMMER_SECONDS;
}

export const GEAR = hex("#5ef0e0");
/** How often the Automation's gear ticks round by half a tooth. */
export const GEAR_TICK = 0.5;
const GEAR_FRAMES = [
  ["...#...", ".#####.", ".#...#.", "##...##", ".#...#.", ".#####.", "...#..."],
  ["#.....#", ".#####.", ".#...#.", ".#...#.", ".#...#.", ".#####.", "#.....#"],
];

/** The Automation's mark: a gear centred on (x, y) that ticks round, with a dark outline, each pixel `scale` pixels across. */
export function gear(x: number, y: number, t: number, scale = 1): Dot[] {
  const rows = GEAR_FRAMES[Math.floor(t / GEAR_TICK) % 2] ?? [];
  const left = Math.round(x) - Math.floor((7 * scale) / 2);
  const top = Math.round(y) - Math.floor((7 * scale) / 2);
  const body = new Set<string>();
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === "#") body.add(`${c},${r}`);
  });
  const edge = new Set<string>();
  for (const key of body) {
    const [c = 0, r = 0] = key.split(",").map(Number);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const k = `${c + dx},${r + dy}`;
      const inHole = c + dx >= 2 && c + dx <= 4 && r + dy >= 2 && r + dy <= 4;
      if (!body.has(k) && !inHole) edge.add(k);
    }
  }
  const at = (key: string, color: Color): Dot[] => {
    const [c = 0, r = 0] = key.split(",").map(Number);
    const block: Dot[] = [];
    for (let j = 0; j < scale; j++) {
      for (let i = 0; i < scale; i++) block.push({ x: left + c * scale + i, y: top + r * scale + j, color });
    }
    return block;
  };
  return [...[...edge].flatMap((k) => at(k, OUTLINE)), ...[...body].flatMap((k) => at(k, GEAR))];
}

export const COIN = hex("#ffd030");
export const COIN_SHADE = hex("#b88a10");
/** How long the Cryptominer's coin holds each of its four widths (full, narrow, edge, narrow). */
export const COIN_STEP = 0.15;
const COIN_WIDTHS = [9, 5, 2, 5];

/** The Cryptominer's mark: a gold coin centred on (x, y), 9 pixels tall, spinning about its upright axis, with a dark outline; `size` (0 to 1) pops it in. */
export function coin(x: number, y: number, t: number, size = 1): Dot[] {
  const step = Math.floor(t / COIN_STEP) % COIN_WIDTHS.length;
  const rx = ((COIN_WIDTHS[step] ?? 9) / 2) * size;
  const ry = 4.5 * size;
  const out: Dot[] = [];
  const [cx, cy] = [Math.round(x), Math.round(y)];
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const d = (dx / (rx + 0.5)) ** 2 + (dy / (ry + 0.5)) ** 2;
      if (d > 1.35) continue;
      const inside = (dx / rx) ** 2 + (dy / ry) ** 2 <= 1;
      if (!inside) {
        if (d <= 1.35 && rx > 0.4) out.push({ x: cx + dx, y: cy + dy, color: OUTLINE });
        continue;
      }
      const rim = (dx / (rx - 1)) ** 2 + (dy / (ry - 1)) ** 2 > 1 && rx >= 3;
      const mark = step === 0 && size === 1 && dx === 0 && dy >= -2 && dy <= 2;
      out.push({ x: cx + dx, y: cy + dy, color: rim || mark ? COIN_SHADE : COIN });
    }
  }
  return out;
}

/** A tiny gold coin, 3 pixels across, its top left at (x, y). */
export function miniCoin(x: number, y: number): Dot[] {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const out: Dot[] = [];
  for (let dy = -1; dy <= 3; dy++) {
    for (let dx = -1; dx <= 3; dx++) {
      const inside = dx >= 0 && dx <= 2 && dy >= 0 && dy <= 2;
      const edge = !inside && (dx === 1 || dy === 1) && dx >= -1 && dy >= -1 && dx <= 3 && dy <= 3;
      if (inside) out.push({ x: cx + dx, y: cy + dy, color: dx === 1 && dy === 1 ? COIN_SHADE : COIN });
      else if (edge) out.push({ x: cx + dx, y: cy + dy, color: OUTLINE });
    }
  }
  return out;
}

const QUESTION = ["##.", "..#", ".#.", "...", ".#."];
const OUTLINE = SILHOUETTE;

export const NOTE = hex("#ffe060");
export const NOTE_SHADE = hex("#d8b030");
export const NOTE_CROSS = hex("#e03030");
/** How often the Out of scope note lifts in a draught, and for how long. */
export const NOTE_EVERY = 2.2;
export const NOTE_SECONDS = 0.25;
const NOTE_ROWS = ["######.", "#x###x#", "##x#x##", "###x###", "##x#x##", "#x###x#", "#######"];

/** Out of scope's mark: a sticky note with a red cross centred on (x, y), lifting a pixel now and then, with a dark outline. */
export function scopeNote(x: number, y: number, t: number): Dot[] {
  const lift = t % NOTE_EVERY < NOTE_SECONDS ? 1 : 0;
  const left = Math.round(x) - 3;
  const top = Math.round(y) - 3 - lift;
  const out: Dot[] = [];
  for (let r = -1; r <= NOTE_ROWS.length; r++) {
    for (let c = -1; c <= 7; c++) {
      const ch = NOTE_ROWS[r]?.[c];
      const inside = ch !== undefined && ch !== ".";
      if (inside) {
        const color = ch === "x" ? NOTE_CROSS : r === NOTE_ROWS.length - 1 ? NOTE_SHADE : NOTE;
        out.push({ x: left + c, y: top + r, color });
        continue;
      }
      const near = [-1, 0, 1].some((dr) =>
        [-1, 0, 1].some((dc) => {
          const n = NOTE_ROWS[r + dr]?.[c + dc];
          return n !== undefined && n !== "." && Math.abs(dr) + Math.abs(dc) === 1;
        }),
      );
      if (near) out.push({ x: left + c, y: top + r, color: OUTLINE });
    }
  }
  return out;
}

interface Offset {
  dx: number;
  dy: number;
}

const QUESTION_BODY: Offset[] = [];
const QUESTION_EDGE: Offset[] = [];
{
  QUESTION.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== "#") continue;
      for (let d = 0; d < 4; d++) QUESTION_BODY.push({ dx: c * 2 + (d % 2), dy: r * 2 + (d >> 1) });
    }
  });
  const taken = new Set(QUESTION_BODY.map((o) => `${o.dx},${o.dy}`));
  for (const o of QUESTION_BODY) {
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const key = `${o.dx + ox},${o.dy + oy}`;
      if (taken.has(key)) continue;
      taken.add(key);
      QUESTION_EDGE.push({ dx: o.dx + ox, dy: o.dy + oy });
    }
  }
}

/** A `?` at twice the 3×5 font's size, with a dark outline, its top left at (x, y). */
export function question(x: number, y: number, color: Color): Dot[] {
  return [
    ...QUESTION_EDGE.map((o) => ({ x: x + o.dx, y: y + o.dy, color: OUTLINE })),
    ...QUESTION_BODY.map((o) => ({ x: x + o.dx, y: y + o.dy, color })),
  ];
}
