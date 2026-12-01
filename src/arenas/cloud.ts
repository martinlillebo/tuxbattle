/** The Cloud: a sea of clouds; its Weather is outage storms. */
import { fillEllipse, fillRect, hex } from "../draw";
import type { Framebuffer } from "../framebuffer";
import { type Arena, FIELD_HEIGHT, FIELD_WIDTH } from "./common";

export class Cloud implements Arena {
  readonly name = "The Cloud";
  readonly weather = "outage storms";

  draw(fb: Framebuffer): void {
    fillRect(fb, 0, 0, FIELD_WIDTH, FIELD_HEIGHT, hex("#8cc4ff"));
  }

  platform(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number): void {
    fillEllipse(fb, cx, cy, rx, ry, hex("#808080"));
  }
}
