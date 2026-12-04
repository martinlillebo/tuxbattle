/** The Cloud: a sea of clouds; its Weather is outage storms. */

import { blit, hex, mix, type Picture } from "../draw";
import type { Color, Framebuffer } from "../framebuffer";
import { BLACK, PURE_WHITE, TEXT } from "../palette";
import { SeededRandom } from "../rng";
import { type Arena, ellipse, FIELD_HEIGHT, FIELD_WIDTH, fieldPixels, type Moment, puff } from "./common";

const HIGH_SKY = hex("#1c4fb0");
const LOW_SKY = hex("#8cc4ff");
const SEA_TOP = hex("#f4f8ff");
const SEA_SHADE = hex("#b8cce8");
const SEA_DEEP = hex("#9ab4dc");
const PUFF = PURE_WHITE;
const PUFF_SHADE = hex("#c4d4ec");
const PLANE = TEXT;
const PLANE_RED = hex("#ff4040");
const BOLT = hex("#fff3a0");
const BLINK_HZ = 6;

export const STRIKE_PERIOD = 11;
export const STRIKE_JITTER = 4;
export const FLASH_SECONDS = 0.2;
export const BOLT_SECONDS = 0.3;
export const OUTAGE_SECONDS = 1.6;

type Tone = "overcast" | "lit" | "outage";
const TONES: Record<Tone, [Color, number]> = {
  overcast: [hex("#2c3444"), 0.35],
  lit: [hex("#f4f6ff"), 0.55],
  outage: [BLACK, 0.55],
};

/** When strike `n` falls: somewhere in its own period, the same every time. */
export function strikeTime(n: number): number {
  return n * STRIKE_PERIOD + new SeededRandom(n * 104729).uniform(0, STRIKE_JITTER);
}

/** The latest strike at or before `t`: its number and time. Strikes are 7–15 s apart. */
export function lastStrike(t: number): { n: number; at: number } {
  const n = Math.floor(t / STRIKE_PERIOD);
  for (const m of [n, n - 1]) {
    const at = strikeTime(m);
    if (at <= t) return { n: m, at };
  }
  return { n: n - 2, at: strikeTime(n - 2) };
}

/** Where a bolt may start, and how far it and its fork may wander: open sky clear of the Opponent's box and the Opponent. */
const BOLT_BANDS = [
  { start: [130, 140], main: [130, 140], fork: [128, 146] },
  { start: [212, 230], main: [206, 238], fork: [206, 238] },
] as const;
const HALO = hex("#c8d8ff");

/** A jagged bolt from the top of the sky to the sea of clouds, as one path and a forked path. */
function bolt(strike: number, horizon: number): [number, number][][] {
  const rng = new SeededRandom(strike * 7907);
  const band = rng.choice(BOLT_BANDS);
  const clampTo = ([lo, hi]: readonly [number, number], x: number) => Math.min(hi, Math.max(lo, x));
  let x = Math.round(rng.uniform(band.start[0], band.start[1])) & ~1;
  const main: [number, number][] = [];
  const fork: [number, number][] = [];
  const forkAt = horizon * rng.uniform(0.35, 0.55);
  const forkDir = band === BOLT_BANDS[0] ? 1 : rng.choice([-1, 1]);
  for (let y = 0; y < horizon; y += 2) {
    x = clampTo(band.main, x + 2 * rng.choice([-1, 0, 0, 1]) + (rng.random() < 0.15 ? 4 * rng.choice([-1, 1]) : 0));
    main.push([x, y]);
    if (fork.length === 0 && y >= forkAt) {
      let fx = x;
      let fy = y;
      fork.push([fx, fy]);
      for (let i = 0; i < Math.max(4, Math.floor(horizon / 7)); i++) {
        fx = clampTo(band.fork, fx + forkDir * 2);
        fy += 2;
        fork.push([fx, fy]);
      }
    }
  }
  return [main, fork];
}

/** A bolt's pixels: its paths as connected 2 px lines, and a 1 px halo around them, clipped to the field. */
function boltPixels(paths: [number, number][][]): { core: [number, number][]; halo: [number, number][] } {
  // keys padded by 2 pixels on every side, so neighbours of edge pixels never wrap onto another row
  const stride = FIELD_WIDTH + 4;
  const key = (x: number, y: number) => (y + 2) * stride + x + 2;
  const unkey = (k: number): [number, number] => [(k % stride) - 2, Math.floor(k / stride) - 2];
  const core = new Set<number>();
  for (const path of paths) {
    path.forEach(([x, y], i) => {
      const prev = path[i - 1];
      const from = prev ? prev[0] : x;
      for (let cx = Math.min(from, x); cx <= Math.max(from, x) + 1; cx++) {
        for (let dy = 0; dy < 2; dy++) core.add(key(cx, y + dy));
      }
      if (prev) for (let cx = x; cx < x + 2; cx++) core.add(key(cx, y - 1));
    });
  }
  const halo = new Set<number>();
  for (const k of core) {
    const [x, y] = unkey(k);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) halo.add(key(x + dx, y + dy));
  }
  const inside = ([x, y]: [number, number]) => x >= 0 && x < FIELD_WIDTH && y >= 0 && y < FIELD_HEIGHT;
  return {
    core: [...core].map(unkey).filter(inside),
    halo: [...halo]
      .filter((k) => !core.has(k))
      .map(unkey)
      .filter(inside),
  };
}

export class Cloud implements Arena {
  readonly name = "The Cloud";
  readonly weather = "outage storms";
  readonly horizon = 50;
  private backdrop: Picture | undefined;
  private readonly toned = new Map<Tone, Picture>();
  private lastBolt: { n: number; pixels: ReturnType<typeof boltPixels> } | undefined;

  private build(): Picture {
    const pixels = fieldPixels();
    const w = FIELD_WIDTH;
    const h = this.horizon;
    for (let y = 0; y < FIELD_HEIGHT; y++) pixels.fill(mix(HIGH_SKY, LOW_SKY, y / h), y * w, (y + 1) * w);
    const rng = new SeededRandom(9);
    for (let n = 0; n < Math.max(3, Math.floor(w / 60)); n++) {
      const cx = rng.int(0, w - 1);
      const cy = rng.int(8, h - 5);
      const size = rng.uniform(3, 7) * 2;
      for (let k = 0; k < 3; k++) {
        for (const [x, y, d] of ellipse(cx + (k - 1) * size, cy - (k === 1 ? size * 0.4 : 0), size * 1.2, size * 0.5)) {
          if (x >= 0 && x < w && y >= 0 && y < FIELD_HEIGHT) {
            pixels[y * w + x] = mix(pixels[y * w + x] as Color, PUFF, d < 0.6 ? 0.75 : 0.45);
          }
        }
      }
    }
    for (let x = 0; x < w; x++) {
      const top = h - Math.round(2 * (2 + 2 * Math.sin(x / 10) + Math.sin(x / 4.6 + 2)));
      for (let y = Math.max(0, top); y < FIELD_HEIGHT; y++) {
        const depth = (y - top) / (FIELD_HEIGHT - top);
        pixels[y * w + x] = y - top < 2 || depth <= 0.15 ? SEA_TOP : mix(SEA_SHADE, SEA_DEEP, depth);
      }
    }
    return { width: w, height: FIELD_HEIGHT, pixels };
  }

  private picture(tone: Tone | ""): Picture {
    this.backdrop ??= this.build();
    if (tone === "") return this.backdrop;
    let pic = this.toned.get(tone);
    if (!pic) {
      const [color, amount] = TONES[tone];
      pic = { ...this.backdrop, pixels: this.backdrop.pixels.map((c) => mix(c, color, amount)) };
      this.toned.set(tone, pic);
    }
    return pic;
  }

  /** The wash over the sky: dark in a storm, a flash on each strike, then the cloud is down for a moment. */
  private tone(moment: Moment): Tone | "" {
    if (!moment.weather) return "";
    const since = moment.t - lastStrike(moment.t).at;
    if (since < FLASH_SECONDS) return "lit";
    return since < OUTAGE_SECONDS ? "outage" : "overcast";
  }

  draw(fb: Framebuffer, moment: Moment): void {
    const tone = this.tone(moment);
    blit(fb, this.picture(tone), 0, 0);
    const t = moment.t;
    const y = Math.max(6, Math.floor(this.horizon / 4));
    const x = Math.round((t * 16) % (FIELD_WIDTH + 40)) - 20;
    const block = (px: number, py: number, color: Color) => {
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) fb.set(px + dx, py + dy, color);
    };
    for (let i = 0; i < 6; i++) block(x + i * 2, y, PLANE);
    block(x + 4, y - 2, PLANE);
    block(x + 6, y + 2, PLANE);
    block(x + 12, y, Math.floor(t * BLINK_HZ) % 3 === 0 && tone !== "outage" ? PLANE_RED : PLANE);
    if (moment.weather) {
      const strike = lastStrike(t);
      if (t - strike.at < BOLT_SECONDS) {
        if (this.lastBolt?.n !== strike.n) {
          this.lastBolt = { n: strike.n, pixels: boltPixels(bolt(strike.n, this.horizon)) };
        }
        for (const [bx, by] of this.lastBolt.pixels.halo) fb.set(bx, by, HALO);
        for (const [bx, by] of this.lastBolt.pixels.core) fb.set(bx, by, BOLT);
      }
    }
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    puff(fb, cx, cy, rx, ry, PUFF, PUFF_SHADE);
  }

  cue(from: Moment, to: Moment): string | undefined {
    if (!to.weather) return undefined;
    const { at } = lastStrike(to.t);
    return at > from.t && at <= to.t ? "thunder" : undefined;
  }
}
