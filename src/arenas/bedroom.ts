/** 3 AM: the on-call engineer's dark bedroom, where the phone pages at 03:14. */
import { blit, drawTiny, fillRect, hex, mix, type Picture, tinyWidth } from "../draw";
import type { Color, Framebuffer } from "../framebuffer";
import type { Side } from "../model";
import { SeededRandom } from "../rng";
import { type Arena, ellipse, FIELD_HEIGHT, FIELD_WIDTH, fieldPixels, type Moment, puff, tiledRoom } from "./common";

const WALL: [Color, Color] = [hex("#0a1028"), hex("#18204a")];
const FLOOR: [Color, Color] = [hex("#1e1628"), hex("#382a46")];
const WINDOW_FRAME = hex("#3a4478");
const WINDOW_SILL = hex("#4c5690");
const NIGHT_SKY = hex("#122050");
const STAR = hex("#c8d0ff");
const MOON = hex("#f0f0d0");
const MOONLIGHT = hex("#6a7ab8");
const HEADBOARD = hex("#2a2240");
const HEADBOARD_RIM = hex("#4a3e70");
const MATTRESS = hex("#3a4a90");
const MATTRESS_EDGE = hex("#5262aa");
const MATTRESS_SIDE = hex("#26306a");
const PILLOW = hex("#98a6dc");
const LAPTOP_BEZEL = hex("#1a1c24");
const LAPTOP_SCREEN = hex("#0c1a24");
const LAPTOP_BASE = hex("#3a3e4a");
const LAPTOP_GLOW = hex("#4a6aa0");
const TERMINAL_TEXT = hex("#8adca0");
const PHONE = hex("#0c0c12");
const PHONE_DARK = hex("#1c1c26");
const PHONE_PAGE = hex("#2c8a5a");
const PHONE_TEXT = hex("#e8fff0");
const RUG = hex("#5a2a3a");
const RUG_BORDER = hex("#8a4a5a");
const DUVET = hex("#4a5aa0");
const DUVET_SHADE = hex("#2e3c78");
const PAGE_EVERY = 6;
const PAGE_SECONDS = 1.6;
const CLOCK = "03:14";
const TERMINAL_HZ = 4;
const K = 2;
const HORIZON = 58;

type Rect = [x: number, y: number, w: number, h: number];

/** Cheap deterministic hash in [0, 1), so the terminal can scroll without allocating a generator per line. */
function noise(n: number): number {
  let z = Math.imul(n + 0x9e3779b9, 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return ((z ^ (z >>> 16)) >>> 0) / 2 ** 32;
}

export class Bedroom implements Arena {
  readonly name = "3 AM";
  readonly weather = "";
  /** Between the Opponent's status box (to x 124) and the Opponent (from x 146). */
  private readonly window: Rect = [122, 4, 28, 36];
  private readonly bed: Rect = [152, 48, 88, 16];
  private readonly screen: Rect = [100, 62, 24, 12];
  private readonly phone: Rect = [124, 28, 24, 14];
  private backdrop: Picture | undefined;

  private build(): Picture {
    const pixels = fieldPixels();
    tiledRoom(pixels, HORIZON, WALL, FLOOR, false);
    const fill = (x0: number, y0: number, w: number, h: number, color: Color) => {
      for (let y = Math.max(0, y0); y < Math.min(FIELD_HEIGHT, y0 + h); y++) {
        pixels.fill(color, y * FIELD_WIDTH + Math.max(0, x0), y * FIELD_WIDTH + Math.min(FIELD_WIDTH, x0 + w));
      }
    };
    const [wx, wy, ww, wh] = this.window;
    const xm = wx + Math.floor(ww / 2 / K) * K;
    const ym = wy + Math.floor(wh / 2 / (2 * K)) * 2 * K;
    fill(wx, wy, ww, wh, WINDOW_FRAME);
    for (const [px0, px1] of [
      [wx + K, xm],
      [xm + K, wx + ww - K],
    ] as const) {
      for (const [py0, py1] of [
        [wy + 2 * K, ym],
        [ym + 2 * K, wy + wh - 2 * K],
      ] as const) {
        fill(px0, py0, px1 - px0, py1 - py0, NIGHT_SKY);
        const rng = new SeededRandom(px0 * 31 + py0);
        for (let n = Math.max(1, Math.floor(((px1 - px0) * (py1 - py0)) / 160)); n > 0; n--) {
          const sx = Math.floor(rng.int(px0, Math.max(px0, px1 - K - 1)) / K) * K;
          const sy = Math.floor(rng.int(py0, Math.max(py0, py1 - K - 1)) / K) * K;
          fill(sx, sy, K, K, STAR);
        }
      }
    }
    for (const [mx, my] of ellipse(wx + ww - 5 * K, wy + 6 * K, 2.5 * K, 2.5 * K)) {
      if (pixels[my * FIELD_WIDTH + mx] === NIGHT_SKY) pixels[my * FIELD_WIDTH + mx] = MOON;
    }
    fill(wx - 2 * K, wy + wh, ww + 4 * K, 2 * K, WINDOW_SILL);
    for (let y = HORIZON; y < HORIZON + 34; y++) {
      const shift = Math.round((y - HORIZON) * 0.6);
      for (let x = Math.max(0, wx + K - shift); x < Math.min(FIELD_WIDTH, wx + ww - K - shift); x++) {
        if (x >= xm - shift && x < xm + 2 * K - shift) continue;
        const i = y * FIELD_WIDTH + x;
        pixels[i] = mix(pixels[i] as Color, MOONLIGHT, 0.22);
      }
    }
    const [bx, by, bw, bh] = this.bed;
    const headLeft = bx + Math.floor((bw * 2) / 3 / K) * K;
    const headTop = 20;
    fill(headLeft, headTop, FIELD_WIDTH - headLeft, by - headTop, HEADBOARD);
    fill(headLeft, headTop, FIELD_WIDTH - headLeft, 2 * K, HEADBOARD_RIM);
    fill(bx, by, bw, HORIZON - by, MATTRESS);
    fill(bx, by, bw, K, MATTRESS_EDGE);
    fill(bx, HORIZON, bw, by + bh - HORIZON, MATTRESS_SIDE);
    for (const [px, py] of ellipse(
      headLeft + (FIELD_WIDTH - headLeft) / 2,
      by,
      (FIELD_WIDTH - headLeft) * 0.4,
      2.5 * K,
    )) {
      pixels[py * FIELD_WIDTH + px] = PILLOW;
    }
    const [sx, sy, sw, sh] = this.screen;
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    const reach = sw * 2.2;
    for (let y = HORIZON; y < FIELD_HEIGHT; y++) {
      for (let x = Math.max(0, Math.round(cx - reach)); x < Math.min(FIELD_WIDTH, Math.round(cx + reach)); x++) {
        const d = Math.hypot((x - cx) / reach, (y - cy) / (reach * 0.5));
        if (d < 1)
          pixels[y * FIELD_WIDTH + x] = mix(
            pixels[y * FIELD_WIDTH + x] as Color,
            LAPTOP_GLOW,
            (3 - Math.floor(d * 3)) * 0.1,
          );
      }
    }
    fill(sx - K, sy - 2 * K, sw + 2 * K, sh + 4 * K, LAPTOP_BEZEL);
    fill(sx, sy, sw, sh, LAPTOP_SCREEN);
    fill(sx - 2 * K, sy + sh + 2 * K, sw + 4 * K, 2 * K, LAPTOP_BASE);
    return { width: FIELD_WIDTH, height: FIELD_HEIGHT, pixels };
  }

  draw(fb: Framebuffer, moment: Moment): void {
    this.backdrop ??= this.build();
    blit(fb, this.backdrop, 0, 0);
    const tick = Math.floor(moment.t * TERMINAL_HZ);
    const [sx, sy, sw, sh] = this.screen;
    for (let i = 0, y = sy + 1; y < sy + sh - 1; i++, y += 2) {
      let seed = (tick + i) * 131;
      let px = sx + K;
      while (px < sx + sw - K) {
        const word = (1 + Math.floor(noise(seed++) * 4)) * K;
        if (noise(seed++) < 0.8) fillRect(fb, px, y, Math.min(word, sx + sw - K - px), 1, TERMINAL_TEXT);
        px += word + K;
        if (noise(seed++) < 0.25) break;
      }
    }
    const paged = moment.t % PAGE_EVERY < PAGE_SECONDS;
    let [x, y, w, h] = this.phone;
    if (paged) x += tick % 2 ? 1 : -1;
    fillRect(fb, x, y, w, h, PHONE);
    fillRect(fb, x + K, y + 2 * K, w - 2 * K, h - 4 * K, paged ? PHONE_PAGE : PHONE_DARK);
    if (paged) drawTiny(fb, CLOCK, x + Math.floor((w - tinyWidth(CLOCK)) / 2), y + Math.floor((h - 5) / 2), PHONE_TEXT);
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number, side: Side): void {
    if (side === "OPPONENT") {
      puff(fb, cx, cy, rx, ry, DUVET, DUVET_SHADE);
      return;
    }
    for (const [x, y, d] of ellipse(cx, cy, rx, ry)) fb.set(x, y, d > 0.72 || (d > 0.4 && d < 0.5) ? RUG_BORDER : RUG);
  }
}
