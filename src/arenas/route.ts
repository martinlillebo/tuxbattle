/** Route 404: a grass route; its Weather is packet-loss rain. */
import { fillEllipse, fillRect, hex } from "../draw";
import type { Framebuffer } from "../framebuffer";
import { type Arena, FIELD_HEIGHT, FIELD_WIDTH } from "./common";

export class Route implements Arena {
  readonly name = "Route 404";
  readonly weather = "packet loss";

  draw(fb: Framebuffer): void {
    fillRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, hex("#58b050"));
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    fillEllipse(fb, cx, cy, rx, ry, hex("#808080"));
  }
}
