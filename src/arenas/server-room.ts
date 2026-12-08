/** The Server room: racks with blinking LEDs, which flash red in unison in an alarm or while the Responder is low on HP. */

import { blit, hex, type Picture } from "../draw";
import type { Color, Framebuffer } from "../framebuffer";
import { LED_GREEN } from "../palette";
import {
  ALARM_PERIOD,
  type Arena,
  ellipse,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  fieldPixels,
  type Moment,
  tiledRoom,
} from "./common";

const WALL: [Color, Color] = [hex("#0c121c"), hex("#1a2638")];
const FLOOR: [Color, Color] = [hex("#2d405a"), hex("#526d8d")];
const RACK = hex("#0d131d");
const RACK_FRAME = hex("#26354b");
const RACK_UNIT = hex("#162131");
const LED_COLORS = [LED_GREEN, LED_GREEN, hex("#ffb000"), hex("#4aa8ff")];
const LED_OFF = hex("#22303f");
/** The red of the SysAdmin's worried screen. */
const LED_ALARM = hex("#d70751");
const PAD_RIM = hex("#7593b4");
const PAD = hex("#3a5674");
const LED_HZ = 4;

export class ServerRoom implements Arena {
  readonly name = "Server room";
  readonly weather = "";
  readonly horizon = 40;
  private readonly rackWidth = 18;
  private readonly rackTop = this.horizon - 27;
  private readonly lefts = Array.from({ length: 11 }, (_, i) => 2 + i * 22).filter((x) => x + 18 <= FIELD_WIDTH);
  private backdrop: Picture | undefined;

  private build(): Picture {
    const pixels = fieldPixels();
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
    const red = moment.alarm || moment.low ? moment.t % ALARM_PERIOD < ALARM_PERIOD / 2 : undefined;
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
          const c = red === undefined ? color : red ? LED_ALARM : LED_OFF;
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
