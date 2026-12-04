/** Route 404: a grass route; its Weather is packet-loss rain. */

import { blit, hex, mix, type Picture } from "../draw";
import type { Color, Framebuffer } from "../framebuffer";
import { PURE_WHITE } from "../palette";
import { SeededRandom } from "../rng";
import { type Arena, ellipse, FIELD_HEIGHT, FIELD_WIDTH, fieldPixels, type Moment } from "./common";

const SKY_TOP = hex("#68b8f0");
const SKY_LOW = hex("#c8ecff");
const CLOUD = PURE_WHITE;
const CLOUD_SHADE = hex("#d8eefc");
const TREES = hex("#2c7a3c");
const TREES_LIGHT = hex("#3c9a4a");
const GRASS_FAR = hex("#58b050");
const GRASS_NEAR = hex("#80d060");
const GRASS_STRIPE = hex("#6cc458");
const TUFT = hex("#3c8c3c");
const PAD = hex("#d8f0a0");
const PAD_RIM = hex("#98c870");
const PAD_SHADOW = hex("#78a858");
const RAIN = [hex("#b8d0f0"), hex("#8ca8d0")] as const;
const OVERCAST = hex("#2c3444");
const OVERCAST_AMOUNT = 0.35;
const SWAY_HZ = 2;
const PACKET_LOSS = 4;
const RAIN_LENGTH = 8;
const WIND = 0.25;

interface Drop {
  x: number;
  speed: number;
  phase: number;
  color: Color;
}

/** A cheap deterministic hash into [0, 1), so a drop's fate each lap needs no generator. */
function unit(a: number, b: number): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

export class Route implements Arena {
  readonly name = "Route 404";
  readonly weather = "packet loss";
  readonly horizon = 45;
  private backdrop: Picture | undefined;
  private overcast: Picture | undefined;
  private readonly span = FIELD_HEIGHT + RAIN_LENGTH;
  private readonly drops: Drop[] = (() => {
    const rng = new SeededRandom(1404);
    return Array.from({ length: Math.floor((FIELD_WIDTH * FIELD_HEIGHT) / 360) }, (_, i) => ({
      x: rng.int(0, FIELD_WIDTH + FIELD_HEIGHT / 4 - 1),
      speed: rng.uniform(1.1, 1.5) * FIELD_HEIGHT,
      phase: rng.uniform(0, this.span),
      color: RAIN[i % RAIN.length] as Color,
    }));
  })();
  private readonly tufts: [number, number][] = (() => {
    const rng = new SeededRandom(404);
    return Array.from({ length: Math.floor((FIELD_WIDTH * FIELD_HEIGHT) / 880) }, () => [
      rng.int(0, FIELD_WIDTH - 1),
      rng.int(this.horizon + 6, FIELD_HEIGHT - 1),
    ]);
  })();

  private build(): Picture {
    const pixels = fieldPixels();
    const w = FIELD_WIDTH;
    const h = this.horizon;
    for (let y = 0; y < FIELD_HEIGHT; y++) {
      pixels.fill(
        y < h ? mix(SKY_TOP, SKY_LOW, y / h) : mix(GRASS_FAR, GRASS_NEAR, (y - h) / (FIELD_HEIGHT - h)),
        y * w,
        (y + 1) * w,
      );
    }
    const rng = new SeededRandom(7);
    for (let n = 0; n < Math.max(2, Math.floor(w / 80)); n++) {
      const cx = rng.int(0, w - 1);
      const cy = rng.int(6, Math.max(8, Math.floor(h / 2)));
      for (let k = 0; k < 3; k++) {
        for (const [x, y, d] of ellipse(cx + (k - 1) * 10, cy - (k === 1 ? 4 : 0), 10, 5)) {
          if (x >= 0 && x < w && y >= 0 && y < h) pixels[y * w + x] = d > 0.6 && y > cy ? CLOUD_SHADE : CLOUD;
        }
      }
    }
    for (let x = 0; x < w; x++) {
      const top = h - Math.round(2 * (5 + 2.5 * Math.sin(x / 8) + 1.5 * Math.sin(x / 3.4 + 1)));
      for (let y = Math.max(0, top); y < h; y++) pixels[y * w + x] = y - top < 2 ? TREES_LIGHT : TREES;
    }
    for (let k = 1; ; k++) {
      const y0 = h + Math.round(k * k * 2.4);
      if (y0 >= FIELD_HEIGHT) break;
      const y1 = Math.min(FIELD_HEIGHT, h + Math.round((k + 0.5) ** 2 * 2.4));
      for (let i = y0 * w; i < y1 * w; i++) pixels[i] = mix(GRASS_STRIPE, pixels[i] as Color, 0.5);
    }
    return { width: w, height: FIELD_HEIGHT, pixels };
  }

  draw(fb: Framebuffer, moment: Moment): void {
    this.backdrop ??= this.build();
    if (moment.weather) {
      if (!this.overcast) {
        const pixels = this.backdrop.pixels.map((c) => mix(c, OVERCAST, OVERCAST_AMOUNT));
        this.overcast = { ...this.backdrop, pixels };
      }
      blit(fb, this.overcast, 0, 0);
    } else {
      blit(fb, this.backdrop, 0, 0);
    }
    const lean = Math.floor(moment.t * SWAY_HZ) % 2 ? 2 : -2;
    for (const [x, y] of this.tufts) {
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          fb.set(x + dx, y + dy, TUFT);
          fb.set(x + lean + dx, y - 2 + dy, TUFT);
        }
      }
    }
  }

  front(fb: Framebuffer, moment: Moment): void {
    if (!moment.weather) return;
    for (const [i, drop] of this.drops.entries()) {
      const fallen = drop.phase + moment.t * drop.speed;
      const lap = Math.floor(fallen / this.span);
      const travel = fallen - lap * this.span;
      const lost = unit(i, lap) < 1 / PACKET_LOSS;
      const cut = lost ? FIELD_HEIGHT * (0.25 + 0.55 * unit(lap, i + 99)) : FIELD_HEIGHT;
      const top = Math.round(travel) - RAIN_LENGTH;
      for (let dy = 0; dy < RAIN_LENGTH; dy++) {
        const y = top + dy;
        if (y < 0 || y >= cut) continue;
        const x = drop.x - Math.round((travel - RAIN_LENGTH + dy) * WIND);
        if (x >= 0 && x < FIELD_WIDTH) fb.set(x, y, drop.color);
      }
    }
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    for (const [x, y, d] of ellipse(cx, cy, rx, ry)) {
      fb.set(x, y, d > 0.72 ? (y + 0.5 > cy ? PAD_SHADOW : PAD_RIM) : PAD);
    }
  }
}
