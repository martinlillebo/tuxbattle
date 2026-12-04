/** The NOC: a wall of monitors graphing prod; every hit spikes the graphs red. */

import { blit, drawTiny, fillRect, hex, type Picture, tinyWidth } from "../draw";
import type { Color, Framebuffer } from "../framebuffer";
import { LED_GREEN } from "../palette";
import { type Arena, ellipse, FIELD_HEIGHT, FIELD_WIDTH, fieldPixels, type Moment, tiledRoom } from "./common";

const WALL: [Color, Color] = [hex("#080c14"), hex("#121a28")];
const FLOOR: [Color, Color] = [hex("#1e2533"), hex("#323c50")];
const BEZEL = hex("#2c3344");
const SCREEN = hex("#04100c");
const DESK = hex("#161b26");
const DESK_EDGE = hex("#38404f");
const GRAPH_COLORS = [LED_GREEN, hex("#ffb000"), hex("#4ad8ff")];
const GRAPH_SPIKE = hex("#ff3a3a");
const SLA_OK = "99.9%";
const SLA_BREACHED = "97.3%";
const TILE = hex("#3e485c");
const TILE_RIM = hex("#5c6a84");
const TILE_VENT = hex("#2a3242");
const GRAPH_HZ = 5;
const K = 2;

type Rect = [x: number, y: number, w: number, h: number];

export class Noc implements Arena {
  readonly name = "NOC";
  readonly weather = "";
  readonly horizon = 49;
  private readonly top = 4;
  private readonly height = 36;
  /** Graph monitors clear of the status box (x < 124) and the Opponent (x > 146) are mostly hidden; the SLA panel sits between. */
  private readonly monitors: Rect[] = [14, 50, 86, 152, 188].map((x) => [x, this.top, 32, this.height]);
  private readonly panel: Rect = [124, this.top, 22, this.height];
  private backdrop: Picture | undefined;

  private build(): Picture {
    const pixels = fieldPixels();
    tiledRoom(pixels, this.horizon, WALL, FLOOR);
    for (const [x0, y0, w, h] of [...this.monitors, this.panel]) {
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const edge = x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1;
          pixels[y * FIELD_WIDTH + x] = edge ? BEZEL : SCREEN;
        }
      }
    }
    for (let y = this.horizon - 3 * K; y < this.horizon; y++) {
      pixels.fill(y === this.horizon - 3 * K ? DESK_EDGE : DESK, y * FIELD_WIDTH, (y + 1) * FIELD_WIDTH);
    }
    return { width: FIELD_WIDTH, height: FIELD_HEIGHT, pixels };
  }

  draw(fb: Framebuffer, moment: Moment): void {
    this.backdrop ??= this.build();
    blit(fb, this.backdrop, 0, 0);
    const tick = Math.floor(moment.t * GRAPH_HZ);
    const spiking = moment.spike > 0.05;
    this.monitors.forEach(([x, y, w, h], i) => {
      const left = x + K;
      const top = y + 2 * K;
      const right = x + w - K;
      const bottom = y + h - 2 * K;
      const color = GRAPH_COLORS[i % GRAPH_COLORS.length] ?? (GRAPH_COLORS[0] as Color);
      let previous = -1;
      for (let px = left; px < right; px++) {
        let level = 0.45 + 0.3 * Math.sin((px + tick * K) / (3.1 * K) + i * 1.7);
        level += 0.15 * Math.sin((px + tick * K) / (1.3 * K) + i);
        const late = (px - left) / Math.max(1, right - left - 1);
        if (spiking && late > 0.6) level += moment.spike * (late - 0.6) * 2.2;
        level = Math.min(1, Math.max(0, level));
        const py = bottom - 1 - Math.round(level * (bottom - top - 1));
        const ink = spiking && late > 0.6 ? GRAPH_SPIKE : color;
        const from = previous < 0 ? py : Math.min(py, previous);
        const to = previous < 0 ? py : Math.max(py, previous);
        for (let sy = from; sy <= to; sy++) fb.set(px, sy, ink);
        previous = py;
      }
    });
    const [x, y, w, h] = this.panel;
    const text = spiking ? SLA_BREACHED : SLA_OK;
    const ink = spiking ? GRAPH_SPIKE : (GRAPH_COLORS[0] as Color);
    drawTiny(fb, "SLA", x + Math.floor((w - tinyWidth("SLA")) / 2), y + 5, BEZEL);
    drawTiny(fb, text, x + Math.floor((w - tinyWidth(text)) / 2), y + Math.floor((h - 5) / 2), ink);
    fillRect(fb, x + 3, y + h - 7, w - 6, 1, spiking ? GRAPH_SPIKE : BEZEL);
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    for (const [x, y, d] of ellipse(cx, cy, rx, ry)) {
      if (d > 0.62 && y + 0.5 < cy) fb.set(x, y, TILE_RIM);
      else if (d < 0.55 && (x >> 1) % 3 === 0 && (y >> 1) % 2 === 0) fb.set(x, y, TILE_VENT);
      else fb.set(x, y, TILE);
    }
  }
}
