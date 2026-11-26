/** Arenas: the backdrop behind the Battle, with platforms and moving details. Purely cosmetic. */
import { blit, hex, mix, type Picture } from "./draw";
import type { Framebuffer } from "./framebuffer";
import { type Color, rgb } from "./framebuffer";

export const FIELD_WIDTH = 240;
export const FIELD_HEIGHT = 112;

/** What an Arena's moving details react to at one moment. */
export interface Moment {
  t: number;
  /** The Arena is red: prod is lost or at risk. */
  alarm: boolean;
}

export interface Arena {
  readonly name: string;
  /** Where the wall meets the floor. */
  readonly horizon: number;
  /** The static backdrop, then whatever moves. */
  draw(fb: Framebuffer, moment: Moment): void;
  /** The platform a Combatant stands on: an ellipse around (cx, cy). */
  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void;
}

/** Pixels inside an ellipse, with their normalised squared distance from the centre (0 to 1). */
function* ellipse(cx: number, cy: number, rx: number, ry: number): Generator<[number, number, number]> {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d <= 1) yield [x, y, d];
    }
  }
}

/** A wall above the horizon, and a tiled floor in perspective below it. */
function tiledRoom(pixels: Uint32Array, horizon: number, wall: [Color, Color], floor: [Color, Color]): void {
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
    if (y > horizon && seamRows.has(y)) {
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

// ---- the Server room ----

const WALL: [Color, Color] = [hex("#0c121c"), hex("#1a2638")];
const FLOOR: [Color, Color] = [hex("#2d405a"), hex("#526d8d")];
const RACK = hex("#0d131d");
const RACK_FRAME = hex("#26354b");
const RACK_UNIT = hex("#162131");
const LED_COLORS = [hex("#3cff6a"), hex("#3cff6a"), hex("#ffb000"), hex("#4aa8ff")];
const LED_OFF = hex("#22303f");
const LED_ALARM = hex("#ff2a2a");
const PAD_RIM = hex("#7593b4");
const PAD = hex("#3a5674");
const LED_HZ = 4;

class ServerRoom implements Arena {
  readonly name = "Server room";
  readonly horizon = 40;
  private readonly rackWidth = 18;
  private readonly rackTop = this.horizon - 27;
  private readonly lefts = Array.from({ length: 11 }, (_, i) => 2 + i * 22).filter((x) => x + 18 <= FIELD_WIDTH);
  private backdrop: Picture | undefined;

  private build(): Picture {
    const pixels = new Uint32Array(FIELD_WIDTH * FIELD_HEIGHT);
    tiledRoom(pixels, this.horizon, WALL, FLOOR);
    for (const left of this.lefts) {
      for (let y = this.rackTop; y < this.horizon; y++) {
        for (let x = left; x < left + this.rackWidth; x++) {
          const edge = x - left < 2 || left + this.rackWidth - 1 - x < 2 || y - this.rackTop < 2;
          pixels[y * FIELD_WIDTH + x] = edge ? RACK_FRAME : ((y - this.rackTop) >> 1) % 2 ? RACK_UNIT : RACK;
        }
      }
    }
    return { width: FIELD_WIDTH, height: FIELD_HEIGHT, pixels };
  }

  draw(fb: Framebuffer, moment: Moment): void {
    this.backdrop ??= this.build();
    blit(fb, this.backdrop, 0, 0);
    const tick = Math.floor(moment.t * LED_HZ);
    this.lefts.forEach((left, i) => {
      for (let j = 0, y = this.rackTop + 4; y < this.horizon - 2; j++, y += 4) {
        const seed = (i * 7919 + j * 104729) % 9973;
        const on = (seed + tick * (1 + (seed % 3))) % 5 !== 0;
        const spots: [number, Color][] = [
          [left + this.rackWidth - 6, on ? (LED_COLORS[seed % 4] ?? LED_OFF) : LED_OFF],
        ];
        if (seed % 3 === 0) {
          spots.push([left + 4, (seed + tick) % 7 ? (LED_COLORS[Math.floor(seed / 3) % 2] ?? LED_OFF) : LED_OFF]);
        }
        for (const [x, color] of spots) {
          const c = moment.alarm ? (tick % 2 ? LED_ALARM : LED_OFF) : color;
          fb.set(x, y, c);
          fb.set(x + 1, y, c);
          fb.set(x, y + 1, c);
          fb.set(x + 1, y + 1, c);
        }
      }
    });
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    for (const [x, y, d] of ellipse(cx, cy, rx, ry)) fb.set(x, y, d > 0.62 && y + 0.5 < cy ? PAD_RIM : PAD);
  }
}

export const ARENAS: readonly Arena[] = [new ServerRoom()];

/** The Gen 3 low-HP pulse and the Fled alarm: the whole field washed red. */
export const ALARM_TINT = rgb(255, 32, 32);
