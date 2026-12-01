/** The NOC: a wall of monitors graphing prod; every hit spikes the graphs red. */
import { fillEllipse, fillRect, hex } from "../draw";
import type { Framebuffer } from "../framebuffer";
import { type Arena, FIELD_HEIGHT, FIELD_WIDTH } from "./common";

export class Noc implements Arena {
  readonly name = "NOC";
  readonly weather = "";

  draw(fb: Framebuffer): void {
    fillRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, hex("#121a28"));
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    fillEllipse(fb, cx, cy, rx, ry, hex("#808080"));
  }
}
