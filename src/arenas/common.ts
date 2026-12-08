/** What every Arena shares: the interface, the field's size, and drawing helpers for backdrops and platforms. */
import { mix } from "../draw";
import { type Color, type Framebuffer, rgb, WIDTH } from "../framebuffer";
import type { Side } from "../model";

export const FIELD_WIDTH = WIDTH;
export const FIELD_HEIGHT = 112;

/** What an Arena's moving details react to at one moment. */
export interface Moment {
  /** Seconds of idle time; it stops during a hit-stop. */
  t: number;
  /** The Arena is red: prod is lost or at risk. */
  alarm: boolean;
  /** The Responder's HP bar is red, also after the Outcome banner has stopped the alarm. */
  low: boolean;
  /** 1 the moment a hit lands, fading to 0. */
  spike: number;
  /** The player has switched Weather on. */
  weather: boolean;
}

export interface Arena {
  readonly name: string;
  /** What Weather brings to this Arena ("packet loss"), or "" for none. */
  readonly weather: string;
  /** The backdrop and whatever moves on it, behind the Combatants. */
  draw(fb: Framebuffer, moment: Moment): void;
  /** What a Combatant stands on: an ellipse around (cx, cy). */
  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number, side: Side): void;
  /** Weather in front of the Combatants, under the status boxes and icons. */
  front?(fb: Framebuffer, moment: Moment): void;
  /** A sound cued by something that happened after `from` and at or before `to` (thunder as a bolt strikes). */
  cue?(from: Moment, to: Moment): string | undefined;
}

/** The Gen 3 low-HP pulse and the Fled alarm: the whole field washed red. */
export const ALARM_TINT = rgb(255, 32, 32);
/** Seconds per alarm pulse: red for the first half. */
export const ALARM_PERIOD = 0.5;

/** Pixels inside an ellipse, with their normalised squared distance from the centre (0 to 1). */
export function* ellipse(cx: number, cy: number, rx: number, ry: number): Generator<[number, number, number]> {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d <= 1) yield [x, y, d];
    }
  }
}

/** A field-sized pixel buffer, for building a backdrop once. */
export function fieldPixels(): Uint32Array<ArrayBuffer> {
  return new Uint32Array(FIELD_WIDTH * FIELD_HEIGHT);
}

/**
 * A wall above the horizon and a floor in perspective below it: tiles whose seams converge on a vanishing point,
 * or (with `tiles` false) planks without cross seams.
 */
export function tiledRoom(
  pixels: Uint32Array,
  horizon: number,
  wall: [Color, Color],
  floor: [Color, Color],
  tiles = true,
): void {
  const w = FIELD_WIDTH;
  const h = FIELD_HEIGHT;
  const vanishY = horizon - h * 0.8;
  const seamRows = new Set(Array.from({ length: 20 }, (_, k) => horizon + Math.round(k * k * 1.6)));
  for (let y = 0; y < h; y++) {
    if (y < horizon) {
      pixels.fill(mix(wall[0], wall[1], y / horizon), y * w, (y + 1) * w);
      continue;
    }
    const base = mix(floor[0], floor[1], (y - horizon) / (h - horizon));
    const seam = mix(base, wall[0], 0.3);
    if (tiles && y > horizon && seamRows.has(y)) {
      pixels.fill(seam, y * w, (y + 1) * w);
      continue;
    }
    pixels.fill(base, y * w, (y + 1) * w);
    const spread = (y - vanishY) / (h - vanishY);
    for (let k = -40; k <= 40; k++) {
      const x = Math.round(w / 2 + k * 32 * spread);
      if (x >= 0 && x < w) pixels[y * w + x] = seam;
    }
  }
}

const puffs = new Map<string, [number, number, boolean][]>();

/** A heap of four overlapping blobs, shaded underneath: a cloud, or a crumpled duvet. Centred on whole pixels. */
export function puff(
  fb: Framebuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  light: Color,
  shade: Color,
): void {
  const size = `${rx},${ry}`;
  let shape = puffs.get(size);
  if (!shape) {
    const blobs = [
      [0, 0, 1, 1],
      [-0.55, -0.6, 0.5, 0.9],
      [0.5, -0.5, 0.55, 1.0],
      [0, -0.9, 0.45, 1.1],
    ] as const;
    const out = new Map<string, [number, number, boolean]>();
    blobs.forEach(([ox, oy, sx, sy], k) => {
      for (const [x, y, d] of ellipse(ox * rx, oy * ry, rx * sx, ry * sy)) {
        const shaded = d > 0.55 && y + 0.5 > oy * ry;
        const key = `${x},${y}`;
        if (k === 0 || !out.has(key) || !shaded) out.set(key, [x, y, shaded]);
      }
    });
    shape = [...out.values()];
    puffs.set(size, shape);
  }
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (const [x, y, shaded] of shape) fb.set(x0 + x, y0 + y, shaded ? shade : light);
}
